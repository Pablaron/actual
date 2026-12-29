import type { ReactNode } from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { css } from '@emotion/css';

import type {
  BudgetComponents,
  CategoryGroupMonthProps,
  CategoryMonthProps,
} from '#components/budget';
import {
  BudgetSummary,
  EnvelopeCellValue,
  ExpenseCategoryMonth,
  IncomeCategoryMonth,
  useEnvelopeSheetValue,
} from '#components/budget/envelope/EnvelopeBudgetComponents';
import { CellValueText } from '#components/spreadsheet/CellValue';
import { useLocalPref } from '#hooks/useLocalPref';
import { envelopeBudget } from '#spreadsheet/bindings';

import { FundCategoryButton } from './FundCategoryButton';
import { getCategoryGoal } from './goalModel';
import { GoalStatusText } from './GoalStatusText';
import { GoalText } from './GoalText';
import { SIMPLE_CELL_PADDING, SIMPLE_GOAL_FLEX } from './layout';
import { useSimpleBudget } from './SimpleBudgetContext';
import { useCategoryFunding } from './useCategoryFunding';

const AMOUNT_COLUMNS = 3;

// "Set goal" stays out of the way until the row is pointed at or the button has
// keyboard focus. Touch screens can't hover, so it always shows there.
const quietButtonClassName = css({
  opacity: 0,
  '[data-testid="row"]:hover &, &[data-focus-visible]': { opacity: 1 },
  '@media (hover: none)': { opacity: 1 },
});

function SimpleExpenseCategoryMonth(props: CategoryMonthProps) {
  const { category } = props;
  const { month, goalTargets, goalCategoryId, onOpenGoal } = useSimpleBudget();
  const budgeted =
    useEnvelopeSheetValue(envelopeBudget.catBudgeted(category.id)) ?? 0;
  const balance =
    useEnvelopeSheetValue(envelopeBudget.catBalance(category.id)) ?? 0;
  const categoryGoal = getCategoryGoal(category);
  const target = goalTargets[category.id];
  const funding = useCategoryFunding({ month, target, budgeted });
  const isOpen = goalCategoryId === category.id;
  const hasGoal = categoryGoal.type !== 'none';

  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <View
        data-testid="goal"
        style={{
          flex: SIMPLE_GOAL_FLEX,
          minWidth: 0,
          flexDirection: 'row',
          // The button moves below the goal when they don't fit side by side.
          flexWrap: 'wrap',
          alignItems: 'center',
          alignContent: 'center',
          borderTop: `1px solid ${theme.tableBorder}`,
          borderBottom: `1px solid ${theme.tableBorder}`,
        }}
      >
        <Button
          variant="bare"
          className={hasGoal || isOpen ? undefined : quietButtonClassName}
          onPress={() => onOpenGoal(category.id)}
          style={{
            justifyContent: 'flex-start',
            // The status moves below the goal when they don't fit side by side.
            flexWrap: 'wrap',
            gap: '0 10px',
            lineHeight: '16px',
            flex: '1 1 auto',
            minWidth: 0,
            maxWidth: '100%',
            padding: funding ? '2px 6px' : '4px 6px',
            fontSize: 13,
            backgroundColor: isOpen ? theme.accentSubtle : undefined,
            color: hasGoal ? theme.tableText : theme.pageTextLight,
          }}
        >
          <Text
            style={{
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            <GoalText categoryGoal={categoryGoal} month={month} />
          </Text>
          {!funding && (
            <Text style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
              <GoalStatusText
                categoryGoal={categoryGoal}
                month={month}
                target={target}
                budgeted={budgeted}
                balance={balance}
              />
            </Text>
          )}
        </Button>
        {funding && (
          <FundCategoryButton
            category={category}
            month={month}
            funding={funding}
            style={{ marginLeft: 6 }}
          />
        )}
      </View>
      <View
        style={{
          flex: AMOUNT_COLUMNS,
          flexDirection: 'row',
          '& [data-testid="balance"]': {
            paddingRight: SIMPLE_CELL_PADDING - 5,
            fontWeight: 600,
          },
        }}
      >
        <ExpenseCategoryMonth {...props} />
      </View>
    </View>
  );
}

function HeaderCell({
  children,
  flex = 1,
  align = 'right',
  isLast = false,
}: {
  children: ReactNode;
  flex?: number;
  align?: 'left' | 'right';
  isLast?: boolean;
}) {
  return (
    <View
      style={{
        flex,
        minWidth: 0,
        color: theme.tableHeaderText,
        fontSize: 12,
        fontWeight: 500,
        textAlign: align,
        // Padded like the cells below, so that the columns line up
        ...(isLast && { paddingRight: SIMPLE_CELL_PADDING - 5 }),
      }}
    >
      <View style={{ padding: '0 5px' }}>{children}</View>
    </View>
  );
}

type GroupTotalBinding = ReturnType<
  | typeof envelopeBudget.groupBudgeted
  | typeof envelopeBudget.groupSumAmount
  | typeof envelopeBudget.groupBalance
>;

function GroupTotal({
  binding,
}: {
  binding: GroupTotalBinding | typeof envelopeBudget.groupIncomeReceived;
}) {
  return (
    <EnvelopeCellValue binding={binding} type="financial">
      {props => <CellValueText {...props} />}
    </EnvelopeCellValue>
  );
}

const headerRowStyle = {
  flex: 1,
  flexDirection: 'row',
  alignItems: 'center',
} as const;

/** Names the columns, or sums them up while the group is collapsed. */
function SimpleExpenseGroupMonth({ group }: CategoryGroupMonthProps) {
  const [collapsedGroupIds = []] = useLocalPref('budget.collapsed');
  const isCollapsed = collapsedGroupIds.includes(group.id);

  return (
    <View style={headerRowStyle}>
      <HeaderCell flex={SIMPLE_GOAL_FLEX} align="left">
        {!isCollapsed && <Trans>Goal</Trans>}
      </HeaderCell>
      <View style={{ flex: AMOUNT_COLUMNS, flexDirection: 'row' }}>
        <HeaderCell>
          {isCollapsed ? (
            <GroupTotal binding={envelopeBudget.groupBudgeted(group.id)} />
          ) : (
            <Trans>Budgeted</Trans>
          )}
        </HeaderCell>
        <HeaderCell>
          {isCollapsed ? (
            <GroupTotal binding={envelopeBudget.groupSumAmount(group.id)} />
          ) : (
            <Trans>Spent</Trans>
          )}
        </HeaderCell>
        <HeaderCell isLast>
          {isCollapsed ? (
            <GroupTotal binding={envelopeBudget.groupBalance(group.id)} />
          ) : (
            <Trans>Balance</Trans>
          )}
        </HeaderCell>
      </View>
    </View>
  );
}

function SimpleIncomeGroupMonth({ group }: CategoryGroupMonthProps) {
  const [collapsedGroupIds = []] = useLocalPref('budget.collapsed');

  return (
    <View style={headerRowStyle}>
      <HeaderCell isLast>
        {collapsedGroupIds.includes(group.id) ? (
          <GroupTotal binding={envelopeBudget.groupIncomeReceived} />
        ) : (
          <Trans>Received</Trans>
        )}
      </HeaderCell>
    </View>
  );
}

function SimpleIncomeCategoryMonth(props: CategoryMonthProps) {
  return (
    <View
      style={{
        flex: 1,
        '& [data-testid="received"]': {
          paddingRight: SIMPLE_CELL_PADDING - 10,
          fontWeight: 600,
        },
      }}
    >
      <IncomeCategoryMonth {...props} />
    </View>
  );
}

function Nothing() {
  return null;
}

export const simpleBudgetComponents: BudgetComponents = {
  SummaryComponent: BudgetSummary,
  ExpenseCategoryComponent: SimpleExpenseCategoryMonth,
  ExpenseGroupComponent: SimpleExpenseGroupMonth,
  IncomeCategoryComponent: SimpleIncomeCategoryMonth,
  IncomeGroupComponent: SimpleIncomeGroupMonth,
  BudgetTotalsComponent: Nothing,
  IncomeHeaderComponent: Nothing,
};
