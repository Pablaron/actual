import React, { createContext, useContext } from 'react';
import type { PropsWithChildren } from 'react';

import { useFeatureFlag } from './useFeatureFlag';
import { useSchedules } from './useSchedules';
import type { UseSchedulesProps, UseSchedulesResult } from './useSchedules';

type SchedulesContextValue = UseSchedulesResult;

const SchedulesContext = createContext<SchedulesContextValue | undefined>(
  undefined,
);

// Without schedules, no upcoming transactions or schedule icons show up
const noSchedules: SchedulesContextValue = {
  isLoading: false,
  schedules: [],
  statuses: new Map(),
  statusLabels: new Map(),
};

type SchedulesProviderProps = PropsWithChildren<{
  query?: UseSchedulesProps['query'];
}>;

export function SchedulesProvider({ query, children }: SchedulesProviderProps) {
  const areSchedulesEnabled = useFeatureFlag('schedules');
  const data = useSchedules({ query: areSchedulesEnabled ? query : undefined });
  return (
    <SchedulesContext.Provider value={areSchedulesEnabled ? data : noSchedules}>
      {children}
    </SchedulesContext.Provider>
  );
}

export function useCachedSchedules() {
  const context = useContext(SchedulesContext);
  if (!context) {
    throw new Error(
      'useCachedSchedules must be used within a SchedulesProvider',
    );
  }
  return context;
}
