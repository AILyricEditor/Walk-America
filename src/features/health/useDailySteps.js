import { useQuery } from '@tanstack/react-query';

import { readDailySteps } from './health';
import { readSimulatedSteps } from './simulatedSteps';

export function dailyStepsQueryKey(date, source = 'health-connect') {
  return ['health', 'daily-steps', date, source];
}

/**
 * Caches one entry per calendar date and data source. React Query exposes
 * `refetch` for manual refresh, and the global QueryClient defaults provide
 * staleness handling and garbage collection. Pass `simulate: true` to read
 * the random per-day step count instead of Health Connect.
 */
export function useDailySteps(date, { simulate = false, ...options } = {}) {
  return useQuery({
    ...options,
    queryKey: dailyStepsQueryKey(date, simulate ? 'simulated' : 'health-connect'),
    queryFn: () => (simulate ? readSimulatedSteps(date) : readDailySteps(date)),
    enabled: Boolean(date) && (options.enabled ?? true),
    retry: options.retry ?? false,
  });
}
