import { Trans } from 'react-i18next';

import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import * as monthUtils from '@actual-app/core/shared/months';
import type { IntegerAmount } from '@actual-app/core/shared/util';
import type { TransObjectLiteral } from '@actual-app/core/types/util';

import { FinancialText } from '#components/FinancialText';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';

import { getGoalStatus, getUpcomingStartMonth } from './goalModel';
import type { CategoryGoal, MonthTarget } from './goalModel';

type GoalStatusTextProps = {
  categoryGoal: CategoryGoal;
  month: string;
  target: MonthTarget | undefined;
  budgeted: IntegerAmount;
  balance: IntegerAmount;
};

export function GoalStatusText({
  categoryGoal,
  month,
  target,
  budgeted,
  balance,
}: GoalStatusTextProps) {
  const format = useFormat();
  const locale = useLocale();

  if (!target) {
    return null;
  }

  const startMonth = getUpcomingStartMonth(categoryGoal, month);
  if (startMonth) {
    return (
      <Text data-testid="goal-status" style={{ color: theme.pageTextLight }}>
        <Trans>
          Starts{' '}
          {
            {
              month: monthUtils.format(startMonth, 'MMM yyyy', locale),
            } as TransObjectLiteral
          }
        </Trans>
      </Text>
    );
  }

  const status = getGoalStatus({
    goal: categoryGoal.type === 'goal' ? categoryGoal.goal : null,
    target,
    budgeted,
    balance,
  });

  if (status.type === 'to-fund') {
    return (
      <Text
        data-testid="goal-status"
        style={{ color: theme.templateNumberUnderFunded, fontWeight: 600 }}
      >
        <Trans>
          <FinancialText>
            {
              {
                amount: format(status.amount, 'financial'),
              } as TransObjectLiteral
            }
          </FinancialText>{' '}
          to fund
        </Trans>
      </Text>
    );
  }

  // Its goal may be met, but an overspent category isn't full or on track
  if (balance < 0) {
    return null;
  }

  return (
    <Text
      data-testid="goal-status"
      style={{ color: theme.templateNumberFunded, fontWeight: 600 }}
    >
      {status.type === 'full' ? <Trans>Full</Trans> : <Trans>On track</Trans>}
    </Text>
  );
}
