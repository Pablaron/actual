import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import type { CSSProperties } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';
import { send } from '@actual-app/core/platform/client/connection';
import type { CategoryEntity } from '@actual-app/core/types/models';
import type { TransObjectLiteral } from '@actual-app/core/types/util';

import { FinancialText } from '#components/FinancialText';
import { useFormat } from '#hooks/useFormat';

import type { CategoryFunding } from './goalModel';
import { useUndoNotice } from './useUndoNotice';

type FundCategoryButtonProps = {
  category: CategoryEntity;
  month: string;
  funding: CategoryFunding;
  style?: CSSProperties;
};

/** Takes one category to its goal for the month, or as close as money allows. */
export function FundCategoryButton({
  category,
  month,
  funding: { missing, amount, budgeted },
  style,
}: FundCategoryButtonProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const showUndoNotice = useUndoNotice();
  const [isBusy, setIsBusy] = useState(false);

  const formattedAmount = format(amount, 'financial');
  const formattedMissing = format(missing, 'financial');

  const onFund = async () => {
    if (isBusy) {
      return;
    }
    setIsBusy(true);
    try {
      await send('budget/budget-amount', {
        month,
        category: category.id,
        amount: budgeted + amount,
      });
    } finally {
      setIsBusy(false);
    }
    showUndoNotice(
      t('{{name}} funded with {{amount}}.', {
        name: category.name,
        amount: formattedAmount,
      }),
      1,
    );
  };

  return (
    <Button
      variant="bare"
      data-testid="fund-category"
      isDisabled={isBusy}
      onPress={() => void onFund()}
      style={{
        flexShrink: 0,
        whiteSpace: 'nowrap',
        padding: '1px 9px',
        borderRadius: 7,
        fontSize: 13,
        lineHeight: '17px',
        fontWeight: 600,
        backgroundColor: theme.accentSubtle,
        // Stands out as under its goal, like the text shown without money
        color: theme.templateNumberUnderFunded,
        ...style,
      }}
    >
      <FinancialText>
        {amount < missing ? (
          <Trans>
            Fund {{ amount: formattedAmount } as TransObjectLiteral} of{' '}
            {{ missing: formattedMissing } as TransObjectLiteral}
          </Trans>
        ) : (
          <Trans>
            Fund {{ amount: formattedAmount } as TransObjectLiteral}
          </Trans>
        )}
      </FinancialText>
    </Button>
  );
}
