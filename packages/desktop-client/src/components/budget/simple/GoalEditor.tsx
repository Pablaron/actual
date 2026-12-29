import { useId, useReducer, useState } from 'react';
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
import type {
  PeriodicTemplate,
  Template,
} from '@actual-app/core/types/models/templates';
import type { TransObjectLiteral } from '@actual-app/core/types/util';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { isEqual } from 'es-toolkit/compat';

import { useEnvelopeSheetValue } from '#components/budget/envelope/EnvelopeBudgetComponents';
import { setTemplate, setType } from '#components/budget/goals/actions';
import {
  DEFAULT_PRIORITY,
  getInitialState,
  templateReducer,
} from '#components/budget/goals/reducer';
import {
  isBlockingAutomationError,
  validateAutomation,
} from '#components/budget/goals/validateAutomation';
import { FinancialText } from '#components/FinancialText';
import { useFeatureFlag } from '#hooks/useFeatureFlag';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useSchedules } from '#hooks/useSchedules';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';
import { envelopeBudget } from '#spreadsheet/bindings';

import {
  getCategoryGoal,
  getNextDueMonth,
  getUpcomingStartMonth,
  GOAL_CADENCES,
  GOAL_RULE_KINDS,
  goalToTemplate,
  maxBalanceToTemplate,
} from './goalModel';
import type { Goal, GoalCadence, GoalKind } from './goalModel';
import { GoalRuleFields, goalSchedulesQuery } from './GoalRuleFields';
import { useUndoNotice } from './useUndoNotice';

const DEFAULT_MONTHS_AHEAD = 6;

const DEFAULT_RULE: PeriodicTemplate = {
  type: 'periodic',
  directive: 'template',
  priority: DEFAULT_PRIORITY,
  amount: 0,
  period: { period: 'week', amount: 1 },
  starting: monthUtils.firstDayOfMonth(monthUtils.currentDay()),
};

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
  const { isNarrowWidth } = useResponsive();
  const dispatch = useDispatch();
  const showUndoNotice = useUndoNotice();
  const amountId = useId();
  const cadenceId = useId();
  const kindId = useId();
  const maxBalanceId = useId();

  const categoryGoal = getCategoryGoal(category);
  const savedGoal = categoryGoal.type === 'goal' ? categoryGoal.goal : null;
  const savedRule = categoryGoal.type === 'rule' ? categoryGoal : null;
  const savedMaxBalance =
    categoryGoal.type === 'goal' || categoryGoal.type === 'rule'
      ? categoryGoal.maxBalance
      : undefined;
  const [kind, setKind] = useState<GoalKind>(savedRule?.kind ?? 'amount');
  const [rule, dispatchRule] = useReducer(
    templateReducer,
    savedRule?.template ?? DEFAULT_RULE,
    getInitialState,
  );
  const [maxBalanceText, setMaxBalanceText] = useState(() =>
    savedMaxBalance == null ? '' : format.forEdit(savedMaxBalance),
  );
  const [today] = useState(() => new Date());
  const { schedules } = useSchedules({ query: goalSchedulesQuery });
  const areSchedulesEnabled = useFeatureFlag('schedules');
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
  const [startMonth, setStartMonth] = useState(
    savedGoal?.cadence === 1 ? savedGoal.dueMonth : month,
  );
  const [isSaving, setIsSaving] = useState(false);

  const amount = format.fromEdit(amountText);
  const goal: Goal | null =
    amount != null && amount > 0
      ? { amount, cadence, dueMonth: cadence === 1 ? startMonth : dueMonth }
      : null;
  // A monthly goal starts right away, so only ask when it was set for later
  const isStartShown =
    cadence === 1 && getUpcomingStartMonth(categoryGoal, month) != null;

  const maxBalance = maxBalanceText ? format.fromEdit(maxBalanceText) : null;
  // A repeating or dated amount already stops once it is reached
  const canHaveMaxBalance =
    kind === 'amount'
      ? cadence === 1 || savedMaxBalance != null
      : kind !== 'goal' && kind !== 'by';
  const limits =
    canHaveMaxBalance && maxBalance != null && maxBalance > 0
      ? [maxBalanceToTemplate(maxBalance)]
      : [];
  const mainTemplate =
    kind === 'amount'
      ? goal && goalToTemplate(goal)
      : rule.displayType === kind
        ? rule.template
        : null;
  const templates = mainTemplate ? [...limits, mainTemplate] : null;
  const isValid =
    mainTemplate != null &&
    templates != null &&
    !('amount' in mainTemplate && mainTemplate.amount <= 0) &&
    (kind === 'amount' ||
      !isBlockingAutomationError(
        validateAutomation(mainTemplate, kind, templates, schedules, today),
      ));

  const hasGoalChanged =
    goal != null &&
    (savedGoal == null ||
      savedGoal.amount !== goal.amount ||
      savedGoal.cadence !== goal.cadence ||
      getNextDueMonth(savedGoal, month) !== goal.dueMonth);
  const hasMaxBalanceChanged =
    (limits.length > 0 ? maxBalance : null) !== (savedMaxBalance ?? null);
  const hasChanged =
    isValid &&
    (hasMaxBalanceChanged ||
      (kind === 'amount'
        ? hasGoalChanged
        : !isEqual(mainTemplate, savedRule?.template)));

  const budgeted =
    useEnvelopeSheetValue(envelopeBudget.catBudgeted(category.id)) ?? 0;
  const toBudget = useEnvelopeSheetValue(envelopeBudget.toBudget) ?? 0;
  const neededThisMonth = useNeededThisMonth({
    categoryId: category.id,
    month,
    // These take what is left, or only mark a target, so nothing is due
    templates:
      isValid && kind !== 'remainder' && kind !== 'goal' ? templates : null,
  });
  const fundAmount =
    neededThisMonth == null || month < monthUtils.currentMonth()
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

  const onChangeKind = (newKind: GoalKind) => {
    setKind(newKind);
    if (newKind === 'by' && rule.displayType !== 'by') {
      // A plain goal by a date is an amount, so this one starts with the
      // option that sets it apart: spending before the date
      const lastMonth = monthUtils.addMonths(month, 12);
      dispatchRule(
        setTemplate({
          type: 'spend',
          directive: 'template',
          priority: DEFAULT_PRIORITY,
          amount: 0,
          month: lastMonth,
          from: monthUtils.subMonths(lastMonth, 3),
        }),
      );
    } else if (newKind === 'fixed' && rule.displayType !== 'fixed') {
      dispatchRule(setTemplate({ ...DEFAULT_RULE, starting: `${month}-01` }));
    } else if (newKind === 'goal' && rule.displayType !== 'goal') {
      dispatchRule(setTemplate({ type: 'goal', directive: 'goal', amount: 0 }));
    } else if (newKind !== 'amount') {
      dispatchRule(setType(newKind));
    }
  };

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

  const kindLabels: Record<GoalKind, string> = {
    amount: t('Save an amount'),
    refill: t('Fill up to a balance'),
    schedule: t('Cover a schedule'),
    percentage: t('Save a share of income'),
    historical: t('Match past spending'),
    remainder: t('Take whatever is left'),
    fixed: t('Save by the day or week'),
    by: t('Save up, spend early'),
    goal: t('Reach a total, any time'),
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
        if (isValid && (hasChanged || fundAmount > 0)) {
          void save({
            templates: hasChanged ? templates : null,
            fund: fundAmount,
            message: hasChanged
              ? t('Goal set for {{name}}.', { name: category.name })
              : t('{{name}} funded.', { name: category.name }),
          });
        }
      }}
    >
      <View style={{ gap: 14 }}>
        <Labelled label={t('Goal')} htmlFor={kindId}>
          <Select
            id={kindId}
            value={kind}
            options={(['amount', ...GOAL_RULE_KINDS] as const)
              .filter(
                value =>
                  value !== 'schedule' ||
                  areSchedulesEnabled ||
                  savedRule?.kind === 'schedule',
              )
              .map(value => [value, kindLabels[value]] as const)}
            onChange={onChangeKind}
            style={controlStyle}
          />
        </Labelled>

        {kind === 'amount' && (
          <>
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
                <MonthStepper
                  data-testid="goal-due-month"
                  value={dueMonth}
                  min={month}
                  onChange={setDueMonth}
                />
              </Labelled>
            )}

            {isStartShown && (
              <Labelled label={t('Starts')}>
                <MonthStepper
                  data-testid="goal-start-month"
                  value={startMonth}
                  min={month}
                  onChange={setStartMonth}
                />
              </Labelled>
            )}
          </>
        )}

        {kind !== 'amount' &&
          kind !== 'refill' &&
          rule.displayType === kind && (
            <GoalRuleFields
              key={kind}
              state={rule}
              dispatch={dispatchRule}
              schedules={schedules}
              month={month}
            />
          )}

        {canHaveMaxBalance && (
          <Labelled
            label={
              kind === 'refill' ? t('Fill up to') : t('Stop at a balance of')
            }
            htmlFor={maxBalanceId}
          >
            <Input
              id={maxBalanceId}
              value={maxBalanceText}
              onChangeValue={setMaxBalanceText}
              inputMode="decimal"
              autoComplete="off"
              placeholder={
                kind === 'refill' ? format(0, 'financial') : t('No limit')
              }
              style={
                kind === 'refill'
                  ? { ...controlStyle, fontSize: 20, fontWeight: 600 }
                  : controlStyle
              }
            />
          </Labelled>
        )}

        {neededThisMonth != null && (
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
          {(hasChanged || fundAmount > 0 || !isValid) && (
            <Button
              type="submit"
              variant="primary"
              isDisabled={!isValid || isSaving}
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
          {hasChanged && fundAmount > 0 && (
            <Button
              style={actionStyle}
              isDisabled={isSaving}
              onPress={() =>
                save({
                  templates,
                  message: t('Goal set for {{name}}.', { name: category.name }),
                })
              }
            >
              <Trans>Only set goal</Trans>
            </Button>
          )}
          <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
            {categoryGoal.type !== 'none' && (
              <Button variant="bare" isDisabled={isSaving} onPress={onRemove}>
                <Trans>Remove goal</Trans>
              </Button>
            )}
            <Button variant="bare" onPress={onOpenAdvanced}>
              <Trans>Combine goals</Trans>
            </Button>
          </View>
        </View>
      </View>
    </form>
  );
}

function MonthStepper({
  value,
  min,
  onChange,
  'data-testid': testId,
}: {
  value: string;
  min: string;
  onChange: (month: string) => void;
  'data-testid': string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();

  return (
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
        isDisabled={value <= min}
        onPress={() => onChange(monthUtils.prevMonth(value))}
        style={{ padding: 8 }}
      >
        <SvgCheveronLeft width={18} height={18} />
      </Button>
      <Text data-testid={testId} aria-live="polite" style={{ fontWeight: 600 }}>
        {monthUtils.format(value, 'MMMM yyyy', locale)}
      </Text>
      <Button
        variant="bare"
        aria-label={t('One month later')}
        onPress={() => onChange(monthUtils.nextMonth(value))}
        style={{ padding: 8 }}
      >
        <SvgCheveronRight width={18} height={18} />
      </Button>
    </View>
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
  templates,
}: {
  categoryId: CategoryEntity['id'];
  month: string;
  templates: Template[] | null;
}): number | null {
  const { data } = useQuery({
    queryKey: ['budget-goal-preview', categoryId, month, templates],
    queryFn: () =>
      send('budget/dry-run-category-template', {
        month,
        categoryId,
        templates: templates ?? [],
      }),
    enabled: templates != null,
    placeholderData: keepPreviousData,
    gcTime: 0,
  });

  return templates && data ? data.budgeted : null;
}
