// @ts-strict-ignore
import React, { memo, useRef } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { RuleEntity } from '@actual-app/core/types/models';

import { Cell, Field, Row, SelectCell } from '#components/table';
import { useContextMenu } from '#hooks/useContextMenu';
import { useSelectedDispatch } from '#hooks/useSelected';
import {
  friendlyOp,
  groupActionsBySplitIndex,
  translateRuleStage,
} from '#util/rule';

import { ActionExpression } from './ActionExpression';
import { ConditionExpression } from './ConditionExpression';

// Rules read as plain lines of text in the table, without a box around each.
const expressionStyle = {
  backgroundColor: 'transparent',
  padding: '2px 0',
};

type RuleRowProps = {
  rule: RuleEntity;
  hovered?: boolean;
  selected?: boolean;
  onHover?: (id: string | null) => void;
  onEditRule?: (rule: RuleEntity) => void;
  onDeleteRule?: (rule: RuleEntity) => void;
};

export const RuleRow = memo(
  ({
    rule,
    hovered,
    selected,
    onHover,
    onEditRule,
    onDeleteRule,
  }: RuleRowProps) => {
    const dispatchSelected = useSelectedDispatch();
    const borderColor = selected ? theme.tableBorderSelected : 'none';
    const backgroundFocus = hovered;

    const actionSplits = groupActionsBySplitIndex(rule.actions);
    const hasSplits = actionSplits.length > 1;

    const hasSchedule = rule.actions.some(({ op }) => op === 'link-schedule');

    const { t } = useTranslation();

    const triggerRef = useRef(null);

    useContextMenu({
      triggerRef,
      items: [
        onEditRule && {
          name: 'edit',
          text: t('Edit'),
          onClick: () => onEditRule(rule),
        },
        onDeleteRule &&
          !hasSchedule && {
            name: 'delete',
            text: t('Delete'),
            onClick: () => onDeleteRule(rule),
          },
      ],
    });

    return (
      <Row
        ref={triggerRef}
        height="auto"
        style={{
          fontSize: 13,
          zIndex: selected ? 101 : 'auto',
          borderColor,
          backgroundColor: selected
            ? theme.tableRowBackgroundHighlight
            : backgroundFocus
              ? theme.tableRowBackgroundHover
              : theme.tableBackground,
        }}
        collapsed
        onMouseEnter={() => onHover && onHover(rule.id)}
        onMouseLeave={() => onHover && onHover(null)}
      >
        <SelectCell
          exposed={hovered || selected}
          focused
          onSelect={e => {
            dispatchSelected({
              type: 'select',
              id: rule.id,
              isRangeSelect: e.shiftKey,
            });
          }}
          selected={selected}
        />

        <Field width="flex" style={{ padding: '10px 5px' }} truncate={false}>
          <View style={{ alignItems: 'flex-start', gap: 3 }}>
            {rule.stage && (
              <View
                data-testid="stage"
                style={{
                  backgroundColor: theme.pillBackgroundSelected,
                  color: theme.pillTextSelected,
                  borderRadius: 4,
                  padding: '3px 5px',
                }}
              >
                {translateRuleStage(rule.stage)}
              </View>
            )}
            <View
              style={{ alignItems: 'flex-start', maxWidth: '100%' }}
              data-testid="conditions"
            >
              {rule.conditions.map((cond, i) => (
                <ConditionExpression
                  key={i}
                  field={cond.field}
                  op={cond.op}
                  inline
                  value={cond.value}
                  options={cond.options}
                  prefix={i > 0 ? friendlyOp(rule.conditionsOp) : null}
                  style={expressionStyle}
                />
              ))}
            </View>
          </View>
        </Field>

        <Field width="flex" style={{ padding: '10px 5px' }} truncate={false}>
          <View style={{ alignItems: 'flex-start' }} data-testid="actions">
            {hasSplits
              ? actionSplits.map((split, i) => (
                  <View
                    key={split.id}
                    style={{
                      width: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      marginTop: i > 0 ? 3 : 0,
                      padding: '5px',
                      borderColor: theme.tableBorder,
                      borderWidth: '1px',
                      borderRadius: '5px',
                    }}
                  >
                    <Text
                      size="medium"
                      style={{
                        color: theme.pageTextLight,
                        marginBottom: 6,
                      }}
                    >
                      {i ? t('Split {{num}}', { num: i }) : t('Apply to all')}
                    </Text>
                    {split.actions.map((action, j) => (
                      <ActionExpression
                        key={j}
                        {...action}
                        style={expressionStyle}
                      />
                    ))}
                  </View>
                ))
              : rule.actions.map((action, i) => (
                  <ActionExpression
                    key={i}
                    {...action}
                    style={expressionStyle}
                  />
                ))}
          </View>
        </Field>

        <Cell
          name="edit"
          width={76}
          plain
          style={{ alignItems: 'flex-end', paddingRight: 15 }}
        >
          <Button onPress={() => onEditRule(rule)}>
            <Trans>Edit</Trans>
          </Button>
        </Cell>
      </Row>
    );
  },
);

RuleRow.displayName = 'RuleRow';
