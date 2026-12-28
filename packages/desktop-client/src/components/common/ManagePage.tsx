import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { styles } from '@actual-app/components/styles';
import type { CSSProperties } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';

import { pageTitleStyle } from '#components/Page';

/**
 * The page title, for a `ManagePage` that is a whole page. It shows in the same
 * row as the search field and the buttons.
 */
export const ManagePageTitleContext = createContext<string | null>(null);

type ManagePageProps = {
  description?: ReactNode;
  actions?: ReactNode;
  search?: ReactNode;
  selection?: ReactNode;
  menu?: ReactNode;
  style?: CSSProperties;
  children: ReactNode;
};

export function ManagePage({
  description,
  actions,
  search,
  selection,
  menu,
  style,
  children,
}: ManagePageProps) {
  const title = useContext(ManagePageTitleContext);
  const { isNarrowWidth } = useResponsive();

  return (
    <View
      style={{
        flex: 1,
        minHeight: 0,
        gap: spacing.lg,
        paddingBottom: isNarrowWidth ? 0 : 20,
        ...style,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: spacing.sm,
          flexShrink: 0,
        }}
      >
        {title && (
          <h1 style={{ ...pageTitleStyle, margin: 0, flex: '1 0 auto' }}>
            {title}
          </h1>
        )}
        {search != null && (
          <View style={{ flex: '100 1 100px', maxWidth: 250 }}>{search}</View>
        )}
        <View
          style={{
            flex: title ? undefined : '1 0 auto',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: spacing.sm,
          }}
        >
          {selection}
          {menu}
          {actions}
        </View>
      </View>
      {description != null && (
        <Text
          style={{
            ...styles.smallText,
            lineHeight: 1.5,
            color: theme.pageTextLight,
          }}
        >
          {description}
        </Text>
      )}
      {children}
    </View>
  );
}
