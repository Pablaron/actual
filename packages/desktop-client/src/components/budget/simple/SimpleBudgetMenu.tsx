import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgDotsHorizontalTriple } from '@actual-app/components/icons/v1';
import { Menu } from '@actual-app/components/menu';
import { Popover } from '@actual-app/components/popover';
import { send } from '@actual-app/core/platform/client/connection';
import * as monthUtils from '@actual-app/core/shared/months';

import { useBudgetMonthMenu } from '#components/budget/envelope/budgetsummary/BudgetMonthMenu';
import { useEnvelopeBudget } from '#components/budget/envelope/EnvelopeBudgetContext';
import { useBudgetMonthActions } from '#hooks/useBudgetMonthActions';
import { useCategories } from '#hooks/useCategories';
import { useGlobalPref } from '#hooks/useGlobalPref';
import { useLocale } from '#hooks/useLocale';
import { useLocalPref } from '#hooks/useLocalPref';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';

import { useSeveralMonths } from './useIsSimpleBudget';

const DEFAULT_SEVERAL_MONTHS = 2;

/** Everything about the month that isn't needed every day. */
export function SimpleBudgetMenu({ month }: { month: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const dispatch = useDispatch();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  const { onBudgetAction } = useEnvelopeBudget();
  const { items, onMenuSelect } = useBudgetMonthMenu(
    useBudgetMonthActions({
      month,
      onBudgetAction,
      onDone: () => setIsOpen(false),
    }),
  );

  const { data: { grouped: categoryGroups } = { grouped: [] } } =
    useCategories();
  const [showHiddenCategories, setShowHiddenCategories] = useLocalPref(
    'budget.showHiddenCategories',
  );
  const [, setCollapsedGroupIds] = useLocalPref('budget.collapsed');
  const [, setShowsSeveralMonths] = useSeveralMonths();
  const [maxMonths, setMaxMonths] = useGlobalPref('maxMonths');

  const onSelect = (name: string) => {
    setIsOpen(false);
    switch (name) {
      case 'month-notes':
        dispatch(
          pushModal({
            modal: {
              name: 'notes',
              options: {
                id: `budget-${month}`,
                name: monthUtils.format(month, 'MMMM yyyy', locale),
                onSave: (id, note) => void send('notes-save', { id, note }),
              },
            },
          }),
        );
        break;
      case 'toggle-hidden':
        setShowHiddenCategories(!showHiddenCategories);
        break;
      case 'expand-all':
        setCollapsedGroupIds([]);
        break;
      case 'collapse-all':
        setCollapsedGroupIds(categoryGroups.map(group => group.id));
        break;
      case 'several-months':
        setMaxMonths(Math.max(DEFAULT_SEVERAL_MONTHS, maxMonths ?? 1));
        setShowsSeveralMonths(true);
        break;
      default:
        onMenuSelect(name);
    }
  };

  return (
    <>
      <Button
        ref={triggerRef}
        variant="bare"
        aria-label={t('Budget menu')}
        onPress={() => setIsOpen(true)}
        style={{ padding: 8 }}
      >
        <SvgDotsHorizontalTriple width={16} height={16} />
      </Button>
      <Popover
        triggerRef={triggerRef}
        placement="bottom end"
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      >
        <Menu
          onMenuSelect={onSelect}
          items={[
            ...items,
            Menu.line,
            { name: 'month-notes', text: t('Month notes') },
            {
              name: 'toggle-hidden',
              text: showHiddenCategories
                ? t('Hide hidden categories')
                : t('Show hidden categories'),
            },
            { name: 'expand-all', text: t('Expand all') },
            { name: 'collapse-all', text: t('Collapse all') },
            Menu.line,
            { name: 'several-months', text: t('Show several months') },
          ]}
        />
      </Popover>
    </>
  );
}
