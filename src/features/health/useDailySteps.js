import { useQuery } from '@tanstack/react-query';

import { readDailySteps } from './health';

export function dailyStepsQueryKey(date) {
  return ['health', 'daily-steps', date];
}

/**
 * Caches one entry per calendar date. React Query exposes `refetch` for
 * manual refresh, and the global QueryClient defaults provide staleness
 * handling and garbage collection.
 */
export function useDailySteps(date, options = {}) {
  return useQuery({
    ...options,
    queryKey: dailyStepsQueryKey(date),
    queryFn: () => readDailySteps(date),
    enabled: Boolean(date) && (options.enabled ?? true),
    retry: options.retry ?? false,
  });
}
