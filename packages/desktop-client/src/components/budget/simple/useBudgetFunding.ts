import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { send } from '@actual-app/core/platform/client/connection';
import * as monthUtils from '@actual-app/core/shared/months';
import type { IntegerAmount } from '@actual-app/core/shared/util';
import type { CategoryEntity } from '@actual-app/core/types/models';

import { useEnvelopeSheetValue } from '#components/budget/envelope/EnvelopeBudgetComponents';
import { useFormat } from '#hooks/useFormat';
import { useOverspentCategories } from '#hooks/useOverspentCategories';
import { envelopeBudget } from '#spreadsheet/bindings';

import { allocateFunds, sumAmounts } from './goalModel';
import type { FundingNeed } from './goalModel';
import { useBudgetedAmounts } from './useCategoryAmounts';
import { useCategoriesWithGoals } from './useGoalTargets';
import type { GoalTargets } from './useGoalTargets';
import { useUndoNotice } from './useUndoNotice';

export function useBudgetFunding(month: string, goalTargets: GoalTargets) {
  const { t } = useTranslation();
  const format = useFormat();
  const showUndoNotice = useUndoNotice();
  const [isBusy, setIsBusy] = useState(false);

  const toBudget = useEnvelopeSheetValue(envelopeBudget.toBudget) ?? 0;
  const { amountsByCategory, totalAmount: overspentTotal } =
    useOverspentCategories({ month });

  const categoryIds = useCategoriesWithGoals().map(({ id }) => id);
  const budgetedAmounts = useBudgetedAmounts(month, categoryIds);

  const needs: FundingNeed[] = categoryIds.flatMap(categoryId => {
    const target = goalTargets[categoryId];
    const budgeted = budgetedAmounts[categoryId];
    // A balance target has no monthly amount to fund
    if (!target || target.isBalanceTarget || budgeted === undefined) {
      return [];
    }
    const amount = target.target - budgeted;
    return amount > 0 ? [{ categoryId, amount }] : [];
  });
  const allocations = allocateFunds(needs, toBudget);
  const fundableTotal = sumAmounts(allocations);

  const fundGoals = async () => {
    if (isBusy) {
      return;
    }
    setIsBusy(true);
    try {
      for (const { categoryId, amount } of allocations) {
        await send('budget/budget-amount', {
          month,
          category: categoryId,
          amount: budgetedAmounts[categoryId] + amount,
        });
      }
    } finally {
      setIsBusy(false);
    }
    showUndoNotice(
      t('Goals funded with {{amount}}.', {
        amount: format(fundableTotal, 'financial'),
      }),
      allocations.length,
    );
  };

  const coverOverspending = async (
    amount: IntegerAmount,
    from: CategoryEntity['id'] | 'to-budget',
  ) => {
    if (isBusy) {
      return;
    }
    setIsBusy(true);
    let covered: FundingNeed[] = [];
    try {
      const { value } = await send('get-cell', {
        sheetName: monthUtils.sheetForMonth(month),
        name: from === 'to-budget' ? 'to-budget' : `leftover-${from}`,
      });
      covered = allocateFunds(
        [...amountsByCategory].map(([categoryId, balance]) => ({
          categoryId,
          amount: -balance,
        })),
        Math.min(amount, Number(value ?? 0)),
      );
      for (const { categoryId, amount } of covered) {
        await send('budget/cover-overspending', {
          month,
          to: categoryId,
          from,
          amount,
          currencyCode: format.currency.code,
        });
      }
    } finally {
      setIsBusy(false);
    }
    if (covered.length > 0) {
      showUndoNotice(
        t('Covered {{amount}} of overspending.', {
          amount: format(sumAmounts(covered), 'financial'),
        }),
        covered.length,
      );
    }
  };

  return {
    isBusy,
    overspentTotal,
    fundableTotal,
    fundGoals,
    coverOverspending,
  };
}
