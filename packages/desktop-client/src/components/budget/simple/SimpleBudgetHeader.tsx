import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import {
  SvgCheveronLeft,
  SvgCheveronRight,
} from '@actual-app/components/icons/v1';
import { MonthPicker } from '@actual-app/components/month-picker';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';

import { ToBudget } from '#components/budget/envelope/budgetsummary/ToBudget';
import { useEnvelopeBudget } from '#components/budget/envelope/EnvelopeBudgetContext';
import type { MonthBounds } from '#components/budget/MonthsContext';
import { NotesButton } from '#components/NotesButton';
import { useLanguage, useLocale } from '#hooks/useLocale';
import { useNotes } from '#hooks/useNotes';

import { BudgetFundingButton } from './BudgetFundingButton';
import { SimpleBudgetMenu } from './SimpleBudgetMenu';
import { ToBudgetLabel } from './ToBudgetLabel';

type SimpleBudgetHeaderProps = {
  month: string;
  monthBounds: MonthBounds;
  onMonthSelect: (month: string) => void;
};

export function SimpleBudgetHeader({
  month,
  monthBounds,
  onMonthSelect,
}: SimpleBudgetHeaderProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const language = useLanguage();
  const { onBudgetAction } = useEnvelopeBudget();
  const currentMonth = monthUtils.currentMonth();
  const monthNotesId = `budget-${month}`;
  const monthNotes = useNotes(monthNotesId);

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px 20px',
        padding: '10px 0 18px',
        flexShrink: 0,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Button
          variant="bare"
          aria-label={t('Previous month')}
          isDisabled={month <= monthBounds.start}
          onPress={() => onMonthSelect(monthUtils.prevMonth(month))}
        >
          <SvgCheveronLeft width={20} height={20} />
        </Button>
        <View data-testid="selected-budget-month" data-month={month}>
          <MonthPicker
            value={month}
            minDate={monthBounds.start}
            maxDate={monthBounds.end}
            locale={language}
            labels={{ previous: t('Previous year'), next: t('Next year') }}
            monthFormat="long"
            variant="bare"
            style={{
              fontSize: 22,
              fontWeight: 700,
              padding: '2px 8px',
              color: theme.pageTextDark,
            }}
            onChange={onMonthSelect}
          />
        </View>
        <Button
          variant="bare"
          aria-label={t('Next month')}
          isDisabled={month >= monthBounds.end}
          onPress={() => onMonthSelect(monthUtils.nextMonth(month))}
        >
          <SvgCheveronRight width={20} height={20} />
        </Button>
        {month !== currentMonth && (
          <Button
            variant="bare"
            style={{ color: theme.accentText, marginLeft: 6 }}
            onPress={() => onMonthSelect(currentMonth)}
          >
            <Trans>Today</Trans>
          </Button>
        )}
        {monthNotes && (
          <NotesButton
            id={monthNotesId}
            width={15}
            height={15}
            defaultColor={theme.pageTextLight}
          />
        )}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View data-testid="to-budget">
          <ToBudget
            month={month}
            prevMonthName={monthUtils.format(
              monthUtils.prevMonth(month),
              'MMM',
              locale,
            )}
            onBudgetAction={onBudgetAction}
            isCollapsed
            label={<ToBudgetLabel />}
            style={{ alignItems: 'flex-end' }}
            amountStyle={{ fontSize: 20, fontWeight: 700, lineHeight: '24px' }}
          />
        </View>
        {month >= currentMonth && (
          <BudgetFundingButton key={month} month={month} />
        )}
        <SimpleBudgetMenu month={month} />
      </View>
    </View>
  );
}
