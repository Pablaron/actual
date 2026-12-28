import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { q } from '@actual-app/core/shared/query';
import type { ScheduleEntity } from '@actual-app/core/types/models';
import { css } from '@emotion/css';
import { noop } from 'es-toolkit/compat';

import type { Action } from '#components/budget/goals/actions';
import { ActiveEditor } from '#components/budget/goals/ActiveEditor';
import type { ReducerState } from '#components/budget/goals/constants';
import { useBudgetAutomationCategories } from '#components/budget/goals/useBudgetAutomationCategories';

export const goalSchedulesQuery = q('schedules').select('*');

// The fields are laid out for the wide category settings. Here they go below
// each other.
const stackedFields = css({
  gap: 14,
  '& > div': {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 14,
    marginTop: 0,
  },
  '& > div > div': { flex: 'none' },
  '& > div > div:empty': { display: 'none' },
  '& label': { color: theme.pageTextLight },
  '& input:not([type=checkbox]), & button:not(:has(+ input))': {
    width: '100%',
    minHeight: 42,
    padding: '8px 12px',
    borderRadius: 9,
    fontSize: 15,
  },
  // An amount, with its sign as a button in the same box
  '& div:has(> button + input)': { borderRadius: 9 },
});

type GoalRuleFieldsProps = {
  state: ReducerState;
  dispatch: (action: Action) => void;
  schedules: readonly ScheduleEntity[];
  month: string;
};

/** The fields of a goal that isn't a typed amount. */
export function GoalRuleFields({
  state,
  dispatch,
  schedules,
  month,
}: GoalRuleFieldsProps) {
  const categories = useBudgetAutomationCategories();

  return (
    <View className={stackedFields}>
      <ActiveEditor
        state={state}
        dispatch={dispatch}
        schedules={schedules}
        categories={categories}
        hasLimitAutomation
        onAddLimitAutomation={noop}
        defaultWeeklyStart={`${month}-01`}
      />
    </View>
  );
}
