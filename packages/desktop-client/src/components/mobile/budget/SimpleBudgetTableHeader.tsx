import { Button } from '@actual-app/components/button';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';

import { EnvelopeCellValue } from '#components/budget/envelope/EnvelopeBudgetComponents';
import { BudgetFundingButton } from '#components/budget/simple/BudgetFundingButton';
import { ToBudgetLabel } from '#components/budget/simple/ToBudgetLabel';
import { CellValueText } from '#components/spreadsheet/CellValue';
import { envelopeBudget } from '#spreadsheet/bindings';

type SimpleBudgetTableHeaderProps = {
  month: string;
  onShowBudgetSummary: () => void;
};

export function SimpleBudgetTableHeader({
  month,
  onShowBudgetSummary,
}: SimpleBudgetTableHeaderProps) {
  return (
    <View
      data-testid="budget-table-header"
      style={{
        flexShrink: 0,
        gap: 10,
        padding: '4px 12px 12px',
        backgroundColor: theme.mobilePageBackground,
      }}
    >
      <Button
        variant="bare"
        onPress={onShowBudgetSummary}
        style={{ justifyContent: 'space-between', padding: '4px 10px' }}
      >
        <ToBudgetLabel style={{ fontSize: 15 }} />
        <EnvelopeCellValue binding={envelopeBudget.toBudget} type="financial">
          {({ value, ...props }) => (
            <CellValueText
              {...props}
              value={value ?? 0}
              style={{
                fontSize: 22,
                fontWeight: 700,
                color:
                  (value ?? 0) < 0
                    ? theme.toBudgetNegative
                    : theme.toBudgetPositive,
              }}
            />
          )}
        </EnvelopeCellValue>
      </Button>
      {month >= monthUtils.currentMonth() && (
        <BudgetFundingButton key={month} month={month} />
      )}
    </View>
  );
}
