import { Trans } from 'react-i18next';

import type { CSSProperties } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';

import { CellValue, CellValueText } from '#components/spreadsheet/CellValue';
import type { Binding } from '#spreadsheet';

export const SIMPLE_CARD_STYLE: CSSProperties = {
  marginTop: 0,
  marginBottom: 12,
  marginLeft: 12,
  marginRight: 12,
  borderRadius: 14,
  overflow: 'hidden',
  border: `1px solid ${theme.tableBorder}`,
  boxShadow: 'none',
};

type SimpleGroupBalanceProps = {
  binding: Binding<'envelope-budget', 'group-leftover' | 'total-income'>;
  isCollapsed: boolean;
  isIncome?: boolean;
};

/** Names the amounts below, or sums them up while the group is collapsed. */
export function SimpleGroupBalance({
  binding,
  isCollapsed,
  isIncome = false,
}: SimpleGroupBalanceProps) {
  return (
    <Text
      style={{
        flexShrink: 0,
        paddingRight: 10,
        fontSize: 13,
        color: theme.tableHeaderText,
      }}
    >
      {isCollapsed ? (
        <CellValue binding={binding} type="financial">
          {props => <CellValueText {...props} />}
        </CellValue>
      ) : isIncome ? (
        <Trans>Received</Trans>
      ) : (
        <Trans>Balance</Trans>
      )}
    </Text>
  );
}
