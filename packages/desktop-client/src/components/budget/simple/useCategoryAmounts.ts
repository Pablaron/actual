import { useEffect, useState } from 'react';

import * as monthUtils from '@actual-app/core/shared/months';
import type { IntegerAmount } from '@actual-app/core/shared/util';
import type { CategoryEntity } from '@actual-app/core/types/models';

import { useSpreadsheet } from '#hooks/useSpreadsheet';
import { envelopeBudget } from '#spreadsheet/bindings';

type CategoryAmounts = Record<CategoryEntity['id'], IntegerAmount>;

/** What is budgeted for several categories in a month. Empty until loaded. */
export function useBudgetedAmounts(
  month: string,
  categoryIds: Array<CategoryEntity['id']>,
): CategoryAmounts {
  const spreadsheet = useSpreadsheet();
  const [state, setState] = useState<{
    month: string;
    amounts: CategoryAmounts;
  }>({ month, amounts: {} });
  const idsKey = categoryIds.join(',');

  useEffect(() => {
    const ids = idsKey === '' ? [] : idsKey.split(',');
    const unbinds = ids.map(id =>
      spreadsheet.bind(
        monthUtils.sheetForMonth(month),
        envelopeBudget.catBudgeted(id),
        ({ value }) => {
          const amount = typeof value === 'number' ? value : 0;
          setState(prev => {
            const amounts = prev.month === month ? prev.amounts : {};
            return amounts[id] === amount && prev.month === month
              ? prev
              : { month, amounts: { ...amounts, [id]: amount } };
          });
        },
      ),
    );
    return () => unbinds.forEach(unbind => unbind());
  }, [spreadsheet, month, idsKey]);

  return state.month === month ? state.amounts : {};
}
