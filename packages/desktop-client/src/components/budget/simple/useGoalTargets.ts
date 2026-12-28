import { useEffect, useEffectEvent } from 'react';

import { listen, send } from '@actual-app/core/platform/client/connection';
import type { CategoryEntity } from '@actual-app/core/types/models';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useCategories } from '#hooks/useCategories';

import { getCategoryTemplates } from './goalModel';
import type { MonthTarget } from './goalModel';

export type GoalTargets = Record<CategoryEntity['id'], MonthTarget>;

const GOAL_TARGETS_KEY = 'budget-goal-targets';
const REFRESH_DELAY_MS = 150;

// What was saved up by last month decides how much a goal needs this month
const TABLES_BEHIND_TARGETS = [
  'transactions',
  'zero_budgets',
  'zero_budget_months',
  'categories',
  'category_mapping',
  'schedules',
  'schedules_next_date',
  'accounts',
];

async function loadGoalTargets(
  month: string,
  categories: CategoryEntity[],
): Promise<GoalTargets> {
  const entries = await Promise.all(
    categories.map(async category => {
      const result = await send('budget/dry-run-category-template', {
        month,
        categoryId: category.id,
        templates: getCategoryTemplates(category),
      });
      return result.goal == null
        ? null
        : ([
            category.id,
            { target: result.goal, isBalanceTarget: result.longGoal },
          ] as const);
    }),
  );
  return Object.fromEntries(entries.filter(entry => entry !== null));
}

/** Expense categories with a goal, in the order they are listed. */
export function useCategoriesWithGoals(): CategoryEntity[] {
  const { data: { grouped } = { grouped: [] } } = useCategories();
  return grouped
    .filter(group => !group.is_income && !group.hidden)
    .flatMap(group => group.categories ?? [])
    .filter(
      category => !category.hidden && getCategoryTemplates(category).length > 0,
    );
}

/** How much each goal asks for in a month, worked out by the budget engine. */
export function useGoalTargets(month: string): GoalTargets {
  const queryClient = useQueryClient();
  const categories = useCategoriesWithGoals();
  const goalDefs = categories.map(({ id, goal_def }) => [id, goal_def]);

  const { data } = useQuery({
    queryKey: [GOAL_TARGETS_KEY, month, goalDefs],
    queryFn: () => loadGoalTargets(month, categories),
    // Keep showing the goals while one of them is being changed, but never
    // those of another month
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === month ? previous : undefined,
  });

  const onRefresh = useEffectEvent(() => {
    void queryClient.invalidateQueries({ queryKey: [GOAL_TARGETS_KEY] });
  });

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const unlisten = listen('sync-event', event => {
      if (
        (event.type === 'applied' || event.type === 'success') &&
        event.tables.some(table => TABLES_BEHIND_TARGETS.includes(table))
      ) {
        clearTimeout(timeout);
        timeout = setTimeout(onRefresh, REFRESH_DELAY_MS);
      }
    });
    return () => {
      clearTimeout(timeout);
      unlisten();
    };
  }, []);

  return data ?? {};
}
