import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import type { CategoryEntity } from '@actual-app/core/types/models';

import { useEnvelopeSheetValue } from '#components/budget/envelope/EnvelopeBudgetComponents';
import { FundCategoryButton } from '#components/budget/simple/FundCategoryButton';
import { getCategoryGoal } from '#components/budget/simple/goalModel';
import { GoalStatusText } from '#components/budget/simple/GoalStatusText';
import { useGoalTarget } from '#components/budget/simple/SimpleBudgetContext';
import { useCategoryFunding } from '#components/budget/simple/useCategoryFunding';
import { envelopeBudget } from '#spreadsheet/bindings';

import { BalanceCell } from './BalanceCell';

type SimpleExpenseCategoryRowProps = {
  category: CategoryEntity;
  month: string;
  onOpenCategory: () => void;
  onOpenBalanceMenu: () => void;
};

/** A category's name, whether its goal is met, and what is left in it. */
export function SimpleExpenseCategoryRow({
  category,
  month,
  onOpenCategory,
  onOpenBalanceMenu,
}: SimpleExpenseCategoryRowProps) {
  const { t } = useTranslation();
  const budgeted =
    useEnvelopeSheetValue(envelopeBudget.catBudgeted(category.id)) ?? 0;
  const balance =
    useEnvelopeSheetValue(envelopeBudget.catBalance(category.id)) ?? 0;
  const target = useGoalTarget(category.id);
  const funding = useCategoryFunding({ month, target, budgeted });

  return (
    <>
      {/* Hidden drag button */}
      <Button
        slot="drag"
        style={{
          opacity: 0,
          width: 1,
          height: 1,
          position: 'absolute',
          overflow: 'hidden',
        }}
      />
      <Button
        variant="bare"
        onPress={onOpenCategory}
        style={{
          flex: 1,
          minWidth: 0,
          height: '100%',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <Text
          data-testid="category-name"
          style={{
            ...styles.mediumText,
            ...styles.lineClamp(2),
            textAlign: 'left',
          }}
        >
          {category.name}
        </Text>
        <Text
          style={{
            flexShrink: 0,
            fontSize: 12,
            color: theme.pageTextLight,
          }}
        >
          {!funding && (
            <GoalStatusText
              categoryGoal={getCategoryGoal(category)}
              month={month}
              target={target}
              budgeted={budgeted}
              balance={balance}
            />
          )}
        </Text>
      </Button>
      {funding && (
        <FundCategoryButton
          category={category}
          month={month}
          funding={funding}
          style={{ minHeight: 34 }}
        />
      )}
      <BalanceCell
        binding={envelopeBudget.catBalance(category.id)}
        category={category}
        isPlain
        onPress={onOpenBalanceMenu}
        aria-label={t('Open balance menu for {{categoryName}} category', {
          categoryName: category.name,
        })}
      />
    </>
  );
}
