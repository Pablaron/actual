import { useTranslation } from 'react-i18next';

import * as monthUtils from '@actual-app/core/shared/months';
import { amountToInteger } from '@actual-app/core/shared/util';

import { FinancialText } from '#components/FinancialText';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';

import { getNextDueMonth } from './goalModel';
import type { CategoryGoal } from './goalModel';

type GoalTextProps = {
  categoryGoal: CategoryGoal;
  month: string;
};

/** A goal in a few words, such as "400 a month" or "780 by Jun 2027". */
export function GoalText({ categoryGoal, month }: GoalTextProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const locale = useLocale();

  if (categoryGoal.type === 'none') {
    return t('Set goal');
  }
  if (categoryGoal.type === 'advanced') {
    return t('Custom goal');
  }
  if (categoryGoal.type === 'rule') {
    return <GoalRuleText {...categoryGoal} />;
  }

  const { goal } = categoryGoal;
  const amount = format(goal.amount, 'financial');
  return (
    <PrivacyFilter>
      <FinancialText>
        {goal.cadence === 1
          ? t('{{amount}} a month', { amount })
          : t('{{amount}} by {{month}}', {
              amount,
              month: monthUtils.format(
                getNextDueMonth(goal, month),
                'MMM yyyy',
                locale,
              ),
            })}
      </FinancialText>
    </PrivacyFilter>
  );
}

function GoalRuleText({
  template,
  maxBalance = 0,
}: Extract<CategoryGoal, { type: 'rule' }>) {
  const { t } = useTranslation();
  const format = useFormat();
  const formatAmount = (amount: number) =>
    format(amountToInteger(amount), 'financial');

  switch (template.type) {
    case 'schedule':
      return template.name
        ? t('Covers {{schedule}}', { schedule: template.name })
        : t('Covers a schedule');
    case 'percentage':
      return t('{{percent}}% of income', { percent: template.percent });
    case 'average':
    case 'weeklyAverage':
      return t('Average spending');
    case 'copy':
      return t('Same as before');
    case 'remainder':
      return t('Whatever is left');
    case 'refill':
      return (
        <PrivacyFilter>
          <FinancialText>
            {t('Fill up to {{amount}}', {
              amount: format(maxBalance, 'financial'),
            })}
          </FinancialText>
        </PrivacyFilter>
      );
    case 'goal':
      return (
        <PrivacyFilter>
          <FinancialText>
            {t('{{amount}} in total', {
              amount: formatAmount(template.amount),
            })}
          </FinancialText>
        </PrivacyFilter>
      );
    default:
      return t('Custom goal');
  }
}
