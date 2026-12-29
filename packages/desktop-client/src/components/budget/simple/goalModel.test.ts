import type { CategoryEntity } from '@actual-app/core/types/models';

import {
  allocateFunds,
  getCategoryFunding,
  getCategoryGoal,
  getGoalStatus,
  getNextDueMonth,
  getUpcomingStartMonth,
  GOAL_CADENCES,
  goalToTemplate,
  isGoalOver,
  maxBalanceToTemplate,
  templatesToGoal,
} from './goalModel';

const MONTH = '2026-12';

describe('templatesToGoal', () => {
  it.each(GOAL_CADENCES)(
    'reads back a goal that repeats every %i months',
    cadence => {
      const goal = {
        amount: 78050,
        cadence,
        dueMonth: cadence === 1 ? MONTH : '2027-06',
      };
      expect(templatesToGoal([goalToTemplate(goal)])).toEqual({
        type: 'goal',
        goal,
      });
    },
  );

  it('reads a goal that stops at a balance', () => {
    const goal = { amount: 100, cadence: 1, dueMonth: MONTH } as const;
    expect(
      templatesToGoal([maxBalanceToTemplate(5000), goalToTemplate(goal)]),
    ).toEqual({ type: 'goal', goal, maxBalance: 5000 });
  });

  it('reads goals that are not a typed amount', () => {
    const refill = {
      type: 'refill',
      directive: 'template',
      priority: 1,
    } as const;
    expect(templatesToGoal([maxBalanceToTemplate(5000), refill])).toEqual({
      type: 'rule',
      kind: 'refill',
      template: refill,
      maxBalance: 5000,
    });

    const share = {
      type: 'percentage',
      directive: 'template',
      priority: 1,
      percent: 10,
      previous: false,
      category: 'all income',
    } as const;
    expect(templatesToGoal([share])).toEqual({
      type: 'rule',
      kind: 'percentage',
      template: share,
    });
  });

  it('leaves limits the panel cannot show to the advanced editor', () => {
    const goal = goalToTemplate({ amount: 100, cadence: 1, dueMonth: MONTH });
    const limit = maxBalanceToTemplate(5000);
    expect(templatesToGoal([{ ...limit, period: 'weekly' }, goal])).toEqual({
      type: 'advanced',
    });
    expect(templatesToGoal([{ ...limit, hold: false }, goal])).toEqual({
      type: 'advanced',
    });
    expect(templatesToGoal([limit])).toEqual({ type: 'advanced' });
  });

  it('leaves anything the panel cannot show to the advanced editor', () => {
    const template = goalToTemplate({
      amount: 100,
      cadence: 1,
      dueMonth: MONTH,
    });
    expect(templatesToGoal([template, template])).toEqual({ type: 'advanced' });
    expect(
      templatesToGoal([{ type: 'refill', directive: 'template', priority: 1 }]),
    ).toEqual({ type: 'advanced' });
  });
});

describe('getCategoryGoal', () => {
  const category: CategoryEntity = { id: 'a', name: 'Food', group: 'g' };
  const goalDef = JSON.stringify([
    goalToTemplate({ amount: 100, cadence: 1, dueMonth: MONTH }),
  ]);

  it('has no goal without a definition or with a broken one', () => {
    expect(getCategoryGoal(category)).toEqual({ type: 'none' });
    expect(getCategoryGoal({ ...category, goal_def: '{' })).toEqual({
      type: 'none',
    });
  });

  it('does not offer to edit goals written as notes', () => {
    expect(
      getCategoryGoal({
        ...category,
        goal_def: goalDef,
        template_settings: { source: 'notes' },
      }),
    ).toEqual({ type: 'advanced' });
    expect(
      getCategoryGoal({
        ...category,
        goal_def: goalDef,
        template_settings: { source: 'ui' },
      }).type,
    ).toBe('goal');
  });
});

describe('due months', () => {
  it('rolls a repeating goal forward', () => {
    const goal = { amount: 100, cadence: 6, dueMonth: '2026-01' } as const;
    expect(getNextDueMonth(goal, MONTH)).toBe('2027-01');
    expect(getNextDueMonth(goal, '2026-01')).toBe('2026-01');
    expect(isGoalOver(goal, MONTH)).toBe(false);
  });

  it('ends a one-off goal after its month', () => {
    const goal = { amount: 100, cadence: 0, dueMonth: '2026-11' } as const;
    expect(getNextDueMonth(goal, MONTH)).toBe('2026-11');
    expect(isGoalOver(goal, '2026-11')).toBe(false);
    expect(isGoalOver(goal, MONTH)).toBe(true);
  });
});

describe('getGoalStatus', () => {
  const byGoal = { amount: 60000, cadence: 0, dueMonth: '2027-06' } as const;
  const target = { target: 10000, isBalanceTarget: false };

  it('asks for what is missing this month', () => {
    expect(
      getGoalStatus({ goal: byGoal, target, budgeted: 2500, balance: 2500 }),
    ).toEqual({ type: 'to-fund', amount: 7500 });
  });

  it('is on track until the whole amount is there', () => {
    expect(
      getGoalStatus({ goal: byGoal, target, budgeted: 10000, balance: 30000 }),
    ).toEqual({ type: 'on-track' });
    expect(
      getGoalStatus({ goal: byGoal, target, budgeted: 10000, balance: 60000 }),
    ).toEqual({ type: 'full' });
  });

  it('counts a monthly goal as full once budgeted, even after spending', () => {
    expect(
      getGoalStatus({
        goal: { amount: 10000, cadence: 1, dueMonth: MONTH },
        target,
        budgeted: 10000,
        balance: 500,
      }),
    ).toEqual({ type: 'full' });
  });

  it('measures balance targets against the balance', () => {
    expect(
      getGoalStatus({
        goal: null,
        target: { target: 10000, isBalanceTarget: true },
        budgeted: 0,
        balance: 10000,
      }),
    ).toEqual({ type: 'full' });
  });
});

describe('getUpcomingStartMonth', () => {
  const monthly = (dueMonth: string) =>
    ({
      type: 'goal',
      goal: { amount: 25000, cadence: 1, dueMonth },
    }) as const;

  it('finds the start of a monthly goal that is still to come', () => {
    expect(getUpcomingStartMonth(monthly('2027-01'), MONTH)).toBe('2027-01');
  });

  it('is null once the goal has started', () => {
    expect(getUpcomingStartMonth(monthly(MONTH), MONTH)).toBeNull();
    expect(getUpcomingStartMonth(monthly('2026-10'), MONTH)).toBeNull();
  });

  it('is null for a goal that is saved up by a month', () => {
    expect(
      getUpcomingStartMonth(
        {
          type: 'goal',
          goal: { amount: 25000, cadence: 12, dueMonth: '2027-06' },
        },
        MONTH,
      ),
    ).toBeNull();
  });

  it('covers goals by the day or week', () => {
    const categoryGoal = templatesToGoal([
      {
        type: 'periodic',
        directive: 'template',
        priority: 0,
        amount: 10,
        period: { period: 'week', amount: 1 },
        starting: '2027-01-08',
      },
    ]);
    expect(getUpcomingStartMonth(categoryGoal, MONTH)).toBe('2027-01');
    expect(getUpcomingStartMonth(categoryGoal, '2027-01')).toBeNull();
  });
});

describe('getCategoryFunding', () => {
  const target = { target: 40000, isBalanceTarget: false };

  it('funds what is missing from the month', () => {
    expect(
      getCategoryFunding({ target, budgeted: 10000, toBudget: 90000 }),
    ).toEqual({ missing: 30000, amount: 30000, budgeted: 10000 });
  });

  it('stops at the money left to budget', () => {
    expect(
      getCategoryFunding({ target, budgeted: 10000, toBudget: 5000 }),
    ).toEqual({ missing: 30000, amount: 5000, budgeted: 10000 });
  });

  it('has nothing to fund when the goal is met or no money is left', () => {
    expect(
      getCategoryFunding({ target, budgeted: 40000, toBudget: 90000 }),
    ).toBeNull();
    expect(getCategoryFunding({ target, budgeted: 0, toBudget: 0 })).toBeNull();
    expect(
      getCategoryFunding({ target, budgeted: 0, toBudget: -100 }),
    ).toBeNull();
  });

  it('leaves out categories without a monthly amount', () => {
    expect(
      getCategoryFunding({ target: undefined, budgeted: 0, toBudget: 100 }),
    ).toBeNull();
    expect(
      getCategoryFunding({
        target: { target: 40000, isBalanceTarget: true },
        budgeted: 0,
        toBudget: 90000,
      }),
    ).toBeNull();
  });
});

describe('allocateFunds', () => {
  const needs = [
    { categoryId: 'a', amount: 300 },
    { categoryId: 'b', amount: 200 },
    { categoryId: 'c', amount: 100 },
  ];

  it('funds everything when there is enough', () => {
    expect(allocateFunds(needs, 1000)).toEqual(needs);
  });

  it('funds in order and stops when the money runs out', () => {
    expect(allocateFunds(needs, 400)).toEqual([
      { categoryId: 'a', amount: 300 },
      { categoryId: 'b', amount: 100 },
    ]);
  });

  it('funds nothing without money', () => {
    expect(allocateFunds(needs, 0)).toEqual([]);
    expect(allocateFunds(needs, -500)).toEqual([]);
  });
});
