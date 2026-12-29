import * as monthUtils from '@actual-app/core/shared/months';
import { isTemplateExpired } from '@actual-app/core/shared/templates';
import { amountToInteger, integerToAmount } from '@actual-app/core/shared/util';
import type { IntegerAmount } from '@actual-app/core/shared/util';
import type { CategoryEntity } from '@actual-app/core/types/models';
import type {
  ByTemplate,
  LimitTemplate,
  Template,
} from '@actual-app/core/types/models/templates';

import {
  DEFAULT_PRIORITY,
  getInitialState,
} from '#components/budget/goals/reducer';

/** How often a goal repeats, in months. `0` is a goal that is met once. */
export const GOAL_CADENCES = [0, 1, 2, 3, 6, 12, 24] as const;
export type GoalCadence = (typeof GOAL_CADENCES)[number];

export type Goal = {
  amount: IntegerAmount;
  cadence: GoalCadence;
  /** The month the money is needed by, or a monthly goal's first month. */
  dueMonth: string;
};

/** Goals whose amount comes from something other than a typed total. */
export const GOAL_RULE_KINDS = [
  'refill',
  'schedule',
  'percentage',
  'historical',
  'remainder',
  'fixed',
  'by',
  'goal',
] as const;
export type GoalRuleKind = (typeof GOAL_RULE_KINDS)[number];
export type GoalKind = 'amount' | GoalRuleKind;

export type CategoryGoal =
  | { type: 'none' }
  | { type: 'goal'; goal: Goal; maxBalance?: IntegerAmount }
  | {
      type: 'rule';
      kind: GoalRuleKind;
      template: Template;
      maxBalance?: IntegerAmount;
    }
  /** Several goals in one, which the goal panel doesn't offer */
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

  const limits = templates.filter(template => template.type === 'limit');
  const others = templates.filter(template => template.type !== 'limit');
  if (
    limits.length > 1 ||
    others.length !== 1 ||
    limits.some(limit => limit.period !== 'monthly' || !limit.hold)
  ) {
    return { type: 'advanced' };
  }

  const [template] = others;
  const maxBalance =
    limits.length === 1 ? amountToInteger(limits[0].amount) : undefined;
  const goal = templateToGoal(template);
  if (goal) {
    return { type: 'goal', goal, maxBalance };
  }
  if (template.type === 'error' || (template.type === 'refill' && !limits[0])) {
    return { type: 'advanced' };
  }
  if ('limit' in template && template.limit) {
    return { type: 'advanced' };
  }
  const { displayType } = getInitialState(template);
  return displayType === 'limit'
    ? { type: 'advanced' }
    : { type: 'rule', kind: displayType, template, maxBalance };
}

function templateToGoal(template: Template): Goal | null {
  if (
    template.type === 'periodic' &&
    template.period.period === 'month' &&
    template.period.amount === 1 &&
    !template.limit
  ) {
    return {
      amount: amountToInteger(template.amount),
      cadence: 1,
      dueMonth: monthUtils.monthFromDate(template.starting),
    };
  }

  if (template.type === 'by') {
    const cadence = getRepeatMonths(template);
    // Repeating monthly by a date is not the same as setting aside the amount
    // every month, so leave it to the advanced editor
    if (cadence !== 1 && isGoalCadence(cadence)) {
      return {
        amount: amountToInteger(template.amount),
        cadence,
        dueMonth: template.month,
      };
    }
  }

  return null;
}

export function getCategoryGoal(category: CategoryEntity): CategoryGoal {
  const parsed = templatesToGoal(parseTemplates(category.goal_def));
  // Goals written as notes are rewritten from the note whenever goals are
  // applied, so the panel can't edit them
  if (
    (parsed.type === 'goal' || parsed.type === 'rule') &&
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

export function goalToTemplate(goal: Goal): Template {
  const amount = integerToAmount(goal.amount);

  if (goal.cadence === 1) {
    return {
      type: 'periodic',
      directive: 'template',
      priority: DEFAULT_PRIORITY,
      amount,
      period: { period: 'month', amount: 1 },
      starting: monthUtils.firstDayOfMonth(goal.dueMonth),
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

/** A limit that never takes back what is already in the category. */
export function maxBalanceToTemplate(amount: IntegerAmount): LimitTemplate {
  return {
    type: 'limit',
    directive: 'template',
    priority: null,
    amount: integerToAmount(amount),
    period: 'monthly',
    hold: true,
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
  return isTemplateExpired(goalToTemplate(goal), month);
}

/** The month a goal starts asking for money, if that is after `month`. */
export function getUpcomingStartMonth(
  categoryGoal: CategoryGoal,
  month: string,
): string | null {
  let startMonth: string | null = null;
  if (categoryGoal.type === 'goal' && categoryGoal.goal.cadence === 1) {
    startMonth = categoryGoal.goal.dueMonth;
  } else if (
    categoryGoal.type === 'rule' &&
    categoryGoal.template.type === 'periodic' &&
    categoryGoal.template.starting
  ) {
    startMonth = monthUtils.monthFromDate(categoryGoal.template.starting);
  }
  return startMonth != null && startMonth > month ? startMonth : null;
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

export type CategoryFunding = {
  /** What the goal still asks for this month */
  missing: IntegerAmount;
  /** How much of that the money left to budget can pay for */
  amount: IntegerAmount;
  budgeted: IntegerAmount;
};

/** How far the money left to budget can take a category to its goal. */
export function getCategoryFunding({
  target,
  budgeted,
  toBudget,
}: {
  target: MonthTarget | undefined;
  budgeted: IntegerAmount;
  toBudget: IntegerAmount;
}): CategoryFunding | null {
  // A balance target has no monthly amount to fund
  if (!target || target.isBalanceTarget) {
    return null;
  }
  const missing = target.target - budgeted;
  const amount = Math.min(missing, toBudget);
  return amount > 0 ? { missing, amount, budgeted } : null;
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
