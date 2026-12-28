import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';

import { ManagePageTitleContext } from '#components/common/ManagePage';
import { Page } from '#components/Page';
import { SettingsPageTitle } from '#components/settings/SettingsPageTitle';
import { useFeatureFlag } from '#hooks/useFeatureFlag';
import { useSidebarMenu } from '#hooks/useSidebarMenu';

import {
  getSidebarMenuItemPath,
  isSettingsSectionOnMobile,
} from './sidebarMenu';
import type { SettingsSectionId } from './sidebarMenu';
import { useSidebarMenuItemDetails } from './useSidebarMenuItemDetails';

// These pages show their own title, next to their search field and buttons.
const pagesWithOwnTitle: SettingsSectionId[] = [
  'schedules',
  'payees',
  'tags',
  'rules',
];

type SidebarMenuRouteProps = {
  id: SettingsSectionId;
  isInSettings?: boolean;
  children: ReactNode;
};

export function SidebarMenuRoute({
  id,
  isInSettings = false,
  children,
}: SidebarMenuRouteProps) {
  const { isNarrowWidth } = useResponsive();
  const { sidebarItems } = useSidebarMenu();
  const itemDetails = useSidebarMenuItemDetails();
  const location = useLocation();
  const areSchedulesEnabled = useFeatureFlag('schedules');

  if (id === 'schedules' && !areSchedulesEnabled) {
    return <Navigate to="/budget" replace />;
  }

  const isMobilePage = isNarrowWidth && !isSettingsSectionOnMobile(id);
  const isSettingsPage = isNarrowWidth
    ? !isMobilePage
    : !sidebarItems.some(item => item.id === id);

  if (isSettingsPage !== isInSettings) {
    return (
      <Navigate
        to={{
          pathname: getSidebarMenuItemPath(id, isInSettings),
          search: location.search,
          hash: location.hash,
        }}
        state={location.state}
        replace
      />
    );
  }

  if (isMobilePage || (isInSettings && isNarrowWidth)) {
    return children;
  }

  const hasOwnTitle = pagesWithOwnTitle.includes(id);

  if (isInSettings) {
    // The settings menu beside the page already names it.
    if (hasOwnTitle) {
      return children;
    }

    return (
      <View style={{ flex: 1, minHeight: 0, gap: spacing.lg }}>
        <SettingsPageTitle>{itemDetails[id].title}</SettingsPageTitle>
        {children}
      </View>
    );
  }

  if (hasOwnTitle) {
    return (
      <Page header={null}>
        <View style={{ flex: 1, minHeight: 0, paddingTop: 26 }}>
          <ManagePageTitleContext.Provider value={itemDetails[id].title}>
            {children}
          </ManagePageTitleContext.Provider>
        </View>
      </Page>
    );
  }

  return (
    <Page header={itemDetails[id].title}>
      <View style={{ flex: 1, minHeight: 0, paddingTop: spacing.md }}>
        {children}
      </View>
    </Page>
  );
}
