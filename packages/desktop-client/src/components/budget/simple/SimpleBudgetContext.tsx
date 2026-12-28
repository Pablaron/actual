import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

import type { CategoryEntity } from '@actual-app/core/types/models';

import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';

import type { MonthTarget } from './goalModel';
import { useGoalTargets } from './useGoalTargets';
import type { GoalTargets } from './useGoalTargets';

type SimpleBudgetContextValue = {
  month: string;
  goalTargets: GoalTargets;
  /** The category whose goal is open beside the budget */
  goalCategoryId: CategoryEntity['id'] | null;
  onOpenGoal: (categoryId: CategoryEntity['id']) => void;
  onCloseGoal: () => void;
};

const SimpleBudgetContext = createContext<SimpleBudgetContextValue | null>(
  null,
);

type SimpleBudgetProviderProps = {
  month: string;
  /** Without room for a panel beside the budget, goals open in a modal */
  hasGoalPanel: boolean;
  children: ReactNode;
};

export function SimpleBudgetProvider({
  month,
  hasGoalPanel,
  children,
}: SimpleBudgetProviderProps) {
  const dispatch = useDispatch();
  const goalTargets = useGoalTargets(month);
  const [goalCategoryId, setGoalCategoryId] = useState<
    CategoryEntity['id'] | null
  >(null);

  const onOpenGoal = (categoryId: CategoryEntity['id']) => {
    if (hasGoalPanel) {
      setGoalCategoryId(categoryId);
      return;
    }
    dispatch(
      pushModal({
        modal: { name: 'category-goal', options: { categoryId, month } },
      }),
    );
  };

  return (
    <SimpleBudgetContext.Provider
      value={{
        month,
        goalTargets,
        goalCategoryId: hasGoalPanel ? goalCategoryId : null,
        onOpenGoal,
        onCloseGoal: () => setGoalCategoryId(null),
      }}
    >
      {children}
    </SimpleBudgetContext.Provider>
  );
}

/** What a goal asks for this month, if the budget around it knows. */
export function useGoalTarget(
  categoryId: CategoryEntity['id'],
): MonthTarget | undefined {
  return useContext(SimpleBudgetContext)?.goalTargets[categoryId];
}

export function useSimpleBudget(): SimpleBudgetContextValue {
  const context = useContext(SimpleBudgetContext);
  if (!context) {
    throw new Error(
      'useSimpleBudget must be used within a SimpleBudgetProvider',
    );
  }
  return context;
}
