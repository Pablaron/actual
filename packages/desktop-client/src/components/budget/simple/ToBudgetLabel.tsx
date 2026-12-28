import { Trans } from 'react-i18next';

import type { CSSProperties } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';

import { useEnvelopeSheetValue } from '#components/budget/envelope/EnvelopeBudgetComponents';
import { envelopeBudget } from '#spreadsheet/bindings';

export function ToBudgetLabel({ style }: { style?: CSSProperties }) {
  const toBudget = useEnvelopeSheetValue(envelopeBudget.toBudget) ?? 0;

  return (
    <Text style={{ fontSize: 12, color: theme.pageTextLight, ...style }}>
      {toBudget < 0 ? (
        <Trans>Overbudgeted</Trans>
      ) : (
        <Trans>To be budgeted</Trans>
      )}
    </Text>
  );
}
