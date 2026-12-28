import { useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { Popover } from '@actual-app/components/popover';
import type { CSSProperties } from '@actual-app/components/styles';
import type { TransObjectLiteral } from '@actual-app/core/types/util';

import { CoverMenu } from '#components/budget/envelope/CoverMenu';
import { FinancialText } from '#components/FinancialText';
import { useFormat } from '#hooks/useFormat';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';

import { useSimpleBudget } from './SimpleBudgetContext';
import { useBudgetFunding } from './useBudgetFunding';

const buttonStyle: CSSProperties = {
  padding: '9px 16px',
  borderRadius: 9,
  fontWeight: 600,
};

/** The one thing to do next: cover overspending first, then fund goals. */
export function BudgetFundingButton({ month }: { month: string }) {
  const { t } = useTranslation();
  const format = useFormat();
  const dispatch = useDispatch();
  const { isNarrowWidth } = useResponsive();
  const { goalTargets } = useSimpleBudget();
  const {
    isBusy,
    overspentTotal,
    fundableTotal,
    fundGoals,
    coverOverspending,
  } = useBudgetFunding(month, goalTargets);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isCoverOpen, setIsCoverOpen] = useState(false);

  const onOpenCoverModal = () => {
    dispatch(
      pushModal({
        modal: {
          name: 'cover',
          options: {
            title: t('Cover overspending'),
            month,
            amount: overspentTotal,
            onSubmit: (amount, categoryId) =>
              void coverOverspending(amount, categoryId),
          },
        },
      }),
    );
  };

  if (overspentTotal < 0) {
    return (
      <>
        <Button
          ref={triggerRef}
          variant="primary"
          isDisabled={isBusy}
          style={buttonStyle}
          onPress={() =>
            isNarrowWidth ? onOpenCoverModal() : setIsCoverOpen(true)
          }
        >
          <Trans>
            Cover overspending,{' '}
            <FinancialText style={{ marginLeft: 4 }}>
              {
                {
                  amount: format(-overspentTotal, 'financial'),
                } as TransObjectLiteral
              }
            </FinancialText>
          </Trans>
        </Button>
        <Popover
          triggerRef={triggerRef}
          placement="bottom end"
          isOpen={isCoverOpen}
          onOpenChange={setIsCoverOpen}
          style={{ width: 240 }}
          isNonModal
        >
          <CoverMenu
            initialAmount={overspentTotal}
            onClose={() => setIsCoverOpen(false)}
            onSubmit={(amount, categoryId) =>
              void coverOverspending(amount, categoryId)
            }
          />
        </Popover>
      </>
    );
  }

  if (fundableTotal > 0) {
    return (
      <Button
        variant="primary"
        isDisabled={isBusy}
        style={buttonStyle}
        onPress={() => void fundGoals()}
      >
        <Trans>
          Fund goals,{' '}
          <FinancialText style={{ marginLeft: 4 }}>
            {
              {
                amount: format(fundableTotal, 'financial'),
              } as TransObjectLiteral
            }
          </FinancialText>
        </Trans>
      </Button>
    );
  }

  return null;
}
