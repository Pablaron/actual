import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import { q } from '@actual-app/core/shared/query';

import { GoalEditor } from '#components/budget/simple/GoalEditor';
import { BudgetCell } from '#components/mobile/budget/BudgetCell';
import { SpentCell } from '#components/mobile/budget/SpentCell';
import { MobileSheet } from '#components/mobile/MobileSheet';
import { MobileSheetRow } from '#components/mobile/MobileSheetRow';
import { SchedulesProvider } from '#hooks/useCachedSchedules';
import { useCategory } from '#hooks/useCategory';
import { collapseModals } from '#modals/modalsSlice';
import type { Modal as ModalType } from '#modals/modalsSlice';
import { useDispatch } from '#redux';
import { envelopeBudget } from '#spreadsheet/bindings';

const schedulesQuery = q('schedules').select('*');

type CategoryGoalModalProps = Extract<
  ModalType,
  { name: 'category-goal' }
>['options'];

export function CategoryGoalModal({
  categoryId,
  month,
  onBudgetAction,
  onShowActivity,
  onEditCategory,
}: CategoryGoalModalProps) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { data: category } = useCategory(categoryId);

  if (!category) {
    return null;
  }

  return (
    <MobileSheet name="category-goal" title={category.name}>
      {({ close }) => (
        <>
          <View
            style={{
              gap: spacing.lg,
              padding: `${spacing.sm}px ${spacing.lg}px ${spacing.lg}px`,
            }}
          >
            {onBudgetAction && (
              <View style={{ gap: spacing.sm }}>
                <AmountRow label={t('Budgeted')}>
                  <BudgetCell
                    binding={envelopeBudget.catBudgeted(category.id)}
                    type="financial"
                    category={category}
                    month={month}
                    onBudgetAction={onBudgetAction}
                  />
                </AmountRow>
                <AmountRow label={t('Spent')}>
                  <SchedulesProvider query={schedulesQuery}>
                    <SpentCell
                      binding={envelopeBudget.catSumAmount(category.id)}
                      category={category}
                      month={month}
                      onPress={onShowActivity}
                    />
                  </SchedulesProvider>
                </AmountRow>
              </View>
            )}
            <GoalEditor category={category} month={month} onClose={close} />
          </View>
          {onEditCategory && (
            <MobileSheetRow
              label={t('Category settings')}
              onPress={() => {
                dispatch(collapseModals({ rootModalName: 'category-goal' }));
                onEditCategory(category.id);
              }}
            />
          )}
        </>
      )}
    </MobileSheet>
  );
}

function AmountRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 32,
      }}
    >
      <Text style={{ color: theme.pageTextLight }}>{label}</Text>
      <View>{children}</View>
    </View>
  );
}
