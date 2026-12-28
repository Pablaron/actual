import * as monthUtils from '@actual-app/core/shared/months';
import type { IntegerAmount } from '@actual-app/core/shared/util';

import { useEnvelopeSheetValue } from '#components/budget/envelope/EnvelopeBudgetComponents';
import { envelopeBudget } from '#spreadsheet/bindings';

import { getCategoryFunding } from './goalModel';
import type { CategoryFunding, MonthTarget } from './goalModel';

/** What one click can add to a category for its goal, or null if nothing. */
export function useCategoryFunding({
  month,
  target,
  budgeted,
}: {
  month: string;
  target: MonthTarget | undefined;
  budgeted: IntegerAmount;
}): CategoryFunding | null {
  const toBudget = useEnvelopeSheetValue(envelopeBudget.toBudget) ?? 0;

  if (month < monthUtils.currentMonth()) {
    return null;
  }
  return getCategoryFunding({ target, budgeted, toBudget });
}
