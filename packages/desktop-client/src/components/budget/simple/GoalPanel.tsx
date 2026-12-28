import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgClose } from '@actual-app/components/icons/v1';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { useCategory } from '#hooks/useCategory';

import { GoalEditor } from './GoalEditor';
import { GOAL_PANEL_WIDTH, SIMPLE_CARD_RADIUS } from './layout';
import { useSimpleBudget } from './SimpleBudgetContext';

/** The open goal, beside the budget. */
export function GoalPanel() {
  const { t } = useTranslation();
  const { month, goalCategoryId, onCloseGoal } = useSimpleBudget();
  const { data: category } = useCategory(goalCategoryId);

  if (!goalCategoryId || !category) {
    return null;
  }

  return (
    <View
      role="region"
      aria-label={t('Goal for {{name}}', { name: category.name })}
      data-testid="goal-panel"
      style={{
        width: GOAL_PANEL_WIDTH,
        flexShrink: 0,
        alignSelf: 'flex-start',
        maxHeight: '100%',
        overflowY: 'auto',
        padding: 18,
        backgroundColor: theme.tableBackground,
        border: `1px solid ${theme.tableBorder}`,
        borderRadius: SIMPLE_CARD_RADIUS,
      }}
      onKeyDown={e => {
        if (e.key === 'Escape') {
          onCloseGoal();
        }
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 14,
        }}
      >
        <Text style={{ fontSize: 17, fontWeight: 700 }}>{category.name}</Text>
        <Button variant="bare" aria-label={t('Close')} onPress={onCloseGoal}>
          <SvgClose width={12} height={12} />
        </Button>
      </View>
      <GoalEditor
        key={`${category.id}-${month}`}
        category={category}
        month={month}
        onClose={onCloseGoal}
      />
    </View>
  );
}
