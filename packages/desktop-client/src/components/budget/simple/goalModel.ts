import * as monthUtils from '@actual-app/core/shared/months';
import { isTemplateExpired } from '@actual-app/core/shared/templates';
import { amountToInteger, integerToAmount } from '@actual-app/core/shared/util';
import type { IntegerAmount } from '@actual-app/core/shared/util';
import type { CategoryEntity } from '@actual-app/core/types/models';
import type {
  ByTemplate,
  Template,
} from '@actual-app/core/types/models/templates';

import { DEFAULT_PRIORITY } from '#components/budget/goals/reducer';

/** How often a goal repeats, in months. `0` is a goal that is met once. */
export const GOAL_CADENCES = [0, 1, 2, 3, 6, 12, 24] as const;
export type GoalCadence = (typeof GOAL_CADENCES)[number];

export type Goal = {
  amount: IntegerAmount;
  cadence: GoalCadence;
  /** The month the money is needed by. Unused by monthly goals. */
  dueMonth: string;
};

export type CategoryGoal =
  | { type: 'none' }
  | { type: 'goal'; goal: Goal }
  /** Set up with options that the goal panel doesn't offer */
  | { type: 'advanced' };

function isGoalCadence(value: number): value is GoalCadence {
  return GOAL_CADENCES.some(cadence => cadence === value);
}

function getRepeatMonths(template: ByTemplate): number {
  if (template.annual) {
    return (template.repeat || 1) * 12;
  }
  return template.repeat || 0;
}

function parseTemplates(goalDef: string | null | undefined): Template[] {
  if (!goalDef) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(goalDef);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function templatesToGoal(templates: Template[]): CategoryGoal {
  if (templates.length === 0) {
    return { type: 'none' };
  }
  if (templates.length > 1) {
    return { type: 'advanced' };
  }

  const [template] = templates;
  if (
    template.type === 'periodic' &&
    template.period.period === 'month' &&
    template.period.amount === 1 &&
    !template.limit
  ) {
    return {
      type: 'goal',
      goal: {
        amount: amountToInteger(template.amount),
        cadence: 1,
        dueMonth: monthUtils.monthFromDate(template.starting),
      },
    };
  }

  if (template.type === 'by') {
    const cadence = getRepeatMonths(template);
    // Repeating monthly by a date is not the same as setting aside the amount
    // every month, so leave it to the advanced editor
    if (cadence !== 1 && isGoalCadence(cadence)) {
      return {
        type: 'goal',
        goal: {
          amount: amountToInteger(template.amount),
          cadence,
          dueMonth: template.month,
        },
      };
    }
  }

  return { type: 'advanced' };
}

export function getCategoryGoal(category: CategoryEntity): CategoryGoal {
  const parsed = templatesToGoal(parseTemplates(category.goal_def));
  // Goals written as notes are rewritten from the note whenever goals are
  // applied, so the panel can't edit them
  if (
    parsed.type === 'goal' &&
    category.template_settings?.source === 'notes'
  ) {
    return { type: 'advanced' };
  }
  return parsed;
}

export function getCategoryTemplates(category: CategoryEntity): Template[] {
  return parseTemplates(category.goal_def).filter(
    template => template.type !== 'error',
  );
}

export function goalToTemplate(goal: Goal, month: string): Template {
  const amount = integerToAmount(goal.amount);

  if (goal.cadence === 1) {
    return {
      type: 'periodic',
      directive: 'template',
      priority: DEFAULT_PRIORITY,
      amount,
      period: { period: 'month', amount: 1 },
      starting: monthUtils.firstDayOfMonth(month),
    };
  }

  return {
    type: 'by',
    directive: 'template',
    priority: DEFAULT_PRIORITY,
    amount,
    month: goal.dueMonth,
    ...(goal.cadence === 0
      ? {}
      : goal.cadence % 12 === 0
        ? { annual: true, repeat: goal.cadence / 12 }
        : { annual: false, repeat: goal.cadence }),
  };
}

/** The next month the goal is due, seen from `month`. */
export function getNextDueMonth(goal: Goal, month: string): string {
  if (goal.cadence < 2) {
    return goal.dueMonth;
  }
  let dueMonth = goal.dueMonth;
  while (dueMonth < month) {
    dueMonth = monthUtils.addMonths(dueMonth, goal.cadence);
  }
  return dueMonth;
}

/** Whether a one-off goal's month has already gone by. */
export function isGoalOver(goal: Goal, month: string): boolean {
  return isTemplateExpired(goalToTemplate(goal, month), month);
}

/** What the engine asks for in a month. */
export type MonthTarget = {
  target: IntegerAmount;
  /** The target is for the balance rather than for this month's budget */
  isBalanceTarget: boolean;
};

export type GoalStatusResult =
  | { type: 'full' }
  | { type: 'on-track' }
  | { type: 'to-fund'; amount: IntegerAmount };

export function getGoalStatus({
  goal,
  target,
  budgeted,
  balance,
}: {
  goal: Goal | null;
  target: MonthTarget;
  budgeted: IntegerAmount;
  balance: IntegerAmount;
}): GoalStatusResult {
  const missing = target.target - (target.isBalanceTarget ? balance : budgeted);
  if (missing > 0) {
    return { type: 'to-fund', amount: missing };
  }
  const isFull = goal == null || goal.cadence === 1 || balance >= goal.amount;
  return { type: isFull ? 'full' : 'on-track' };
}

export type FundingNeed = {
  categoryId: CategoryEntity['id'];
  amount: IntegerAmount;
};

/** Hands out what is available in list order until it runs out. */
export function allocateFunds(
  needs: FundingNeed[],
  available: IntegerAmount,
): FundingNeed[] {
  const allocations: FundingNeed[] = [];
  let remaining = available;
  for (const { categoryId, amount } of needs) {
    const allocated = Math.min(amount, remaining);
    if (allocated <= 0) {
      continue;
    }
    allocations.push({ categoryId, amount: allocated });
    remaining -= allocated;
  }
  return allocations;
}

export function sumAmounts(needs: FundingNeed[]): IntegerAmount {
  return needs.reduce((sum, { amount }) => sum + amount, 0);
}
