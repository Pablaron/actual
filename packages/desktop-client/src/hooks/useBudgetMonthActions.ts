import { useTranslation } from 'react-i18next';

import * as monthUtils from '@actual-app/core/shared/months';

import type { BudgetMonthMenuActions } from '#components/budget/envelope/budgetsummary/BudgetMonthMenu';

import { useLocale } from './useLocale';
import { useUndo } from './useUndo';

type UseBudgetMonthActionsProps = {
  month: string;
  onBudgetAction: (month: string, action: string, arg?: unknown) => void;
  onDone: () => void;
};

/** What the budget month menu does to a month of an envelope budget. */
export function useBudgetMonthActions({
  month,
  onBudgetAction,
  onDone,
}: UseBudgetMonthActionsProps): BudgetMonthMenuActions {
  const { t } = useTranslation();
  const locale = useLocale();
  const { showUndoNotification } = useUndo();
  const displayMonth = monthUtils.format(month, "MMMM ''yy", locale);

  const run = (action: string, message?: string) => {
    onBudgetAction(month, action);
    onDone();
    if (message) {
      showUndoNotification({ message });
    }
  };

  return {
    onCopyLastMonthBudget: () =>
      run(
        'copy-last',
        t(
          "{{displayMonth}} budgets have all been set to last month's budgeted amounts.",
          { displayMonth },
        ),
      ),
    onSetBudgetsToZero: () =>
      run(
        'set-zero',
        t('{{displayMonth}} budgets have all been set to zero.', {
          displayMonth,
        }),
      ),
    onSetMonthsAverage: numberOfMonths =>
      run(
        `set-${numberOfMonths}-avg`,
        numberOfMonths === 12
          ? t(`${displayMonth} budgets have all been set to yearly average.`)
          : t(
              `${displayMonth} budgets have all been set to ${numberOfMonths} month average.`,
            ),
      ),
    onCheckTemplates: () => run('check-templates'),
    onApplyBudgetTemplates: () =>
      run(
        'apply-goal-template',
        t('{{displayMonth}} budget templates have been applied.', {
          displayMonth,
        }),
      ),
    onOverwriteWithBudgetTemplates: () =>
      run(
        'overwrite-goal-template',
        t('{{displayMonth}} budget templates have been overwritten.', {
          displayMonth,
        }),
      ),
    onEndOfMonthCleanup: () =>
      run(
        'cleanup-goal-template',
        t(
          '{{displayMonth}} end-of-month cleanup templates have been applied.',
          { displayMonth },
        ),
      ),
  };
}
