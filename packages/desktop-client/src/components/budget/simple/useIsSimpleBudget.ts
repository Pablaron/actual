import { useLocalStorage } from 'usehooks-ts';

import { useSyncedPref } from '#hooks/useSyncedPref';

/**
 * Whether this device shows several months side by side, which brings back the
 * detailed budget table.
 */
export function useSeveralMonths() {
  return useLocalStorage('budget-several-months', false);
}

export function useIsSimpleBudget(): boolean {
  const [budgetType = 'envelope'] = useSyncedPref('budgetType');
  const [showsSeveralMonths] = useSeveralMonths();
  return budgetType === 'envelope' && !showsSeveralMonths;
}
