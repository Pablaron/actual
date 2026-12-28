import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import {
  SvgCheveronLeft,
  SvgCheveronRight,
} from '@actual-app/components/icons/v1';
import { Input } from '@actual-app/components/input';
import { Select } from '@actual-app/components/select';
import type { CSSProperties } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { send } from '@actual-app/core/platform/client/connection';
import * as monthUtils from '@actual-app/core/shared/months';
import type { CategoryEntity } from '@actual-app/core/types/models';
import type { Template } from '@actual-app/core/types/models/templates';
import type { TransObjectLiteral } from '@actual-app/core/types/util';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useEnvelopeSheetValue } from '#components/budget/envelope/EnvelopeBudgetComponents';
import { FinancialText } from '#components/FinancialText';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';
import { envelopeBudget } from '#spreadsheet/bindings';

import {
  getCategoryGoal,
  getNextDueMonth,
  GOAL_CADENCES,
  goalToTemplate,
} from './goalModel';
import type { Goal, GoalCadence } from './goalModel';
import { useUndoNotice } from './useUndoNotice';

const DEFAULT_MONTHS_AHEAD = 6;

const controlStyle: CSSProperties = {
  width: '100%',
  minHeight: 42,
  padding: '8px 12px',
  borderRadius: 9,
  fontSize: 15,
};

const actionStyle: CSSProperties = {
  width: '100%',
  minHeight: 42,
  borderRadius: 9,
  fontWeight: 600,
};

type GoalEditorProps = {
  category: CategoryEntity;
  month: string;
  onClose: () => void;
};

export function GoalEditor({ category, month, onClose }: GoalEditorProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const locale = useLocale();
  const { isNarrowWidth } = useResponsive();
  const dispatch = useDispatch();
  const showUndoNotice = useUndoNotice();
  const amountId = useId();
  const cadenceId = useId();

  const categoryGoal = getCategoryGoal(category);
  const savedGoal = categoryGoal.type === 'goal' ? categoryGoal.goal : null;
  const [amountText, setAmountText] = useState(() =>
    savedGoal ? format.forEdit(savedGoal.amount) : '',
  );
  const [cadence, setCadence] = useState<GoalCadence>(savedGoal?.cadence ?? 0);
  const [dueMonth, setDueMonth] = useState(() => {
    if (!savedGoal || savedGoal.cadence === 1) {
      return monthUtils.addMonths(month, DEFAULT_MONTHS_AHEAD);
    }
    const next = getNextDueMonth(savedGoal, month);
    return next < month ? month : next;
  });
  const [isSaving, setIsSaving] = useState(false);

  const amount = format.fromEdit(amountText);
  const goal: Goal | null =
    amount != null && amount > 0 ? { amount, cadence, dueMonth } : null;
  const hasChanged =
    goal != null &&
    (savedGoal == null ||
      savedGoal.amount !== goal.amount ||
      savedGoal.cadence !== goal.cadence ||
      (goal.cadence !== 1 &&
        getNextDueMonth(savedGoal, month) !== goal.dueMonth));

  const budgeted =
    useEnvelopeSheetValue(envelopeBudget.catBudgeted(category.id)) ?? 0;
  const toBudget = useEnvelopeSheetValue(envelopeBudget.toBudget) ?? 0;
  const neededThisMonth = useNeededThisMonth({
    categoryId: category.id,
    month,
    goal,
  });
  const fundAmount =
    goal == null || neededThisMonth == null || month < monthUtils.currentMonth()
      ? 0
      : Math.max(0, Math.min(neededThisMonth - budgeted, toBudget));

  const save = async ({
    templates,
    fund = 0,
    message,
  }: {
    templates: Template[] | null;
    fund?: number;
    message: string;
  }) => {
    if (isSaving) {
      return;
    }
    setIsSaving(true);
    try {
      if (templates) {
        await send('budget/set-category-automations', {
          categoriesWithTemplates: [{ id: category.id, templates }],
          source: 'ui',
          month,
        });
      }
      if (fund > 0) {
        await send('budget/budget-amount', {
          month,
          category: category.id,
          amount: budgeted + fund,
        });
      }
    } finally {
      setIsSaving(false);
    }
    showUndoNotice(message, (templates ? 1 : 0) + (fund > 0 ? 1 : 0));
    onClose();
  };

  const onOpenAdvanced = () => {
    dispatch(
      pushModal({
        modal: {
          name: 'category-automations-edit',
          options: { categoryId: category.id, month },
        },
      }),
    );
  };

  const onRemove = () =>
    save({
      templates: [],
      message: t('Goal removed from {{name}}.', { name: category.name }),
    });

  if (categoryGoal.type === 'advanced') {
    return (
      <View style={{ gap: 10 }}>
        <Button variant="primary" style={actionStyle} onPress={onOpenAdvanced}>
          <Trans>Edit custom goal</Trans>
        </Button>
        <Button variant="bare" isDisabled={isSaving} onPress={onRemove}>
          <Trans>Remove goal</Trans>
        </Button>
      </View>
    );
  }

  const cadenceLabels: Record<GoalCadence, string> = {
    0: t("Doesn't repeat"),
    1: t('Every month'),
    2: t('Every 2 months'),
    3: t('Every 3 months'),
    6: t('Every 6 months'),
    12: t('Every year'),
    24: t('Every 2 years'),
  };

  const fundText = (
    <FinancialText style={{ marginLeft: 4 }}>
      {{ amount: format(fundAmount, 'financial') } as TransObjectLiteral}
    </FinancialText>
  );

  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        if (goal && (hasChanged || fundAmount > 0)) {
          void save({
            templates: hasChanged ? [goalToTemplate(goal, month)] : null,
            fund: fundAmount,
            message: hasChanged
              ? t('Goal set for {{name}}.', { name: category.name })
              : t('{{name}} funded.', { name: category.name }),
          });
        }
      }}
    >
      <View style={{ gap: 14 }}>
        <Labelled label={t('I need')} htmlFor={amountId}>
          <Input
            id={amountId}
            value={amountText}
            onChangeValue={setAmountText}
            inputMode="decimal"
            autoComplete="off"
            autoFocus={savedGoal == null && !isNarrowWidth}
            placeholder={format(0, 'financial')}
            style={{ ...controlStyle, fontSize: 20, fontWeight: 600 }}
          />
        </Labelled>

        <Labelled label={t('Repeats')} htmlFor={cadenceId}>
          <Select
            id={cadenceId}
            value={cadence}
            options={GOAL_CADENCES.map(
              value => [value, cadenceLabels[value]] as const,
            )}
            onChange={setCadence}
            style={controlStyle}
          />
        </Labelled>

        {cadence !== 1 && (
          <Labelled label={cadence === 0 ? t('By') : t('Next due')}>
            <View
              style={{
                ...controlStyle,
                padding: '0 4px',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                border: `1px solid ${theme.formInputBorder}`,
                backgroundColor: theme.tableBackground,
              }}
            >
              <Button
                variant="bare"
                aria-label={t('One month earlier')}
                isDisabled={dueMonth <= month}
                onPress={() => setDueMonth(monthUtils.prevMonth(dueMonth))}
                style={{ padding: 8 }}
              >
                <SvgCheveronLeft width={18} height={18} />
              </Button>
              <Text
                data-testid="goal-due-month"
                aria-live="polite"
                style={{ fontWeight: 600 }}
              >
                {monthUtils.format(dueMonth, 'MMMM yyyy', locale)}
              </Text>
              <Button
                variant="bare"
                aria-label={t('One month later')}
                onPress={() => setDueMonth(monthUtils.nextMonth(dueMonth))}
                style={{ padding: 8 }}
              >
                <SvgCheveronRight width={18} height={18} />
              </Button>
            </View>
          </Labelled>
        )}

        {goal && neededThisMonth != null && (
          <View
            data-testid="goal-this-month"
            style={{
              flexDirection: 'row',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              padding: '12px 14px',
              borderRadius: 9,
              backgroundColor: theme.accentSubtle,
              color: theme.accentSubtleText,
            }}
          >
            <Text>
              <Trans>This month</Trans>
            </Text>
            <FinancialText style={{ fontSize: 20, fontWeight: 700 }}>
              {format(neededThisMonth, 'financial')}
            </FinancialText>
          </View>
        )}

        <View style={{ gap: 6 }}>
          {(hasChanged || fundAmount > 0 || !goal) && (
            <Button
              type="submit"
              variant="primary"
              isDisabled={goal == null || isSaving}
              style={actionStyle}
            >
              {fundAmount === 0 ? (
                <Trans>Set goal</Trans>
              ) : hasChanged ? (
                <Trans>Set goal and fund {fundText}</Trans>
              ) : (
                <Trans>Fund {fundText}</Trans>
              )}
            </Button>
          )}
          {goal && hasChanged && fundAmount > 0 && (
            <Button
              style={actionStyle}
              isDisabled={isSaving}
              onPress={() =>
                save({
                  templates: [goalToTemplate(goal, month)],
                  message: t('Goal set for {{name}}.', { name: category.name }),
                })
              }
            >
              <Trans>Only set goal</Trans>
            </Button>
          )}
          <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
            {savedGoal && (
              <Button variant="bare" isDisabled={isSaving} onPress={onRemove}>
                <Trans>Remove goal</Trans>
              </Button>
            )}
            <Button variant="bare" onPress={onOpenAdvanced}>
              <Trans>More options</Trans>
            </Button>
          </View>
        </View>
      </View>
    </form>
  );
}

function Labelled({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: 5 }}>
      <label
        htmlFor={htmlFor}
        style={{ fontSize: 13, color: theme.pageTextLight }}
      >
        {label}
      </label>
      {children}
    </View>
  );
}

/** What the budget engine would set aside this month for the goal. */
function useNeededThisMonth({
  categoryId,
  month,
  goal,
}: {
  categoryId: CategoryEntity['id'];
  month: string;
  goal: Goal | null;
}): number | null {
  const templates = goal ? [goalToTemplate(goal, month)] : [];
  const { data } = useQuery({
    queryKey: ['budget-goal-preview', categoryId, month, templates],
    queryFn: () =>
      send('budget/dry-run-category-template', {
        month,
        categoryId,
        templates,
      }),
    enabled: goal != null,
    placeholderData: keepPreviousData,
    gcTime: 0,
  });

  return goal && data ? data.budgeted : null;
}
