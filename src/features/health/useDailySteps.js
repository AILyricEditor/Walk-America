import { useQuery } from '@tanstack/react-query';

import { readEligibleDailySteps } from './eligibleSteps';
import { guardedRead } from './healthSync';

export function dailyStepsQueryKey(date, source = 'health-connect') {
  return ['health', 'daily-steps', date, source];
}

/**
 * Caches one entry per calendar date and data source. React Query exposes
 * `refetch` for manual refresh, and the global QueryClient defaults provide
 * staleness handling and garbage collection. Pass `simulate: true` to read
 * the random per-day step count instead of Health Connect.
 */
export function useDailySteps(date, { simulate = false, createdAt = null, ...options } = {}) {
  return useQuery({
    ...options,
    queryKey: dailyStepsQueryKey(date, simulate ? 'simulated' : 'health-connect'),
    // Real reads attempt the Health Connect aggregate directly (deduped +
    // rate-limit backed off centrally); simulated reads stay local.
    queryFn: () =>
      simulate
        ? readEligibleDailySteps(date, { simulate: true, createdAt })
        : guardedRead(dailyStepsQueryKey(date).join('|'), () =>
            readEligibleDailySteps(date, { simulate: false, createdAt }),
          ),
    enabled: Boolean(date) && (options.enabled ?? true),
    retry: options.retry ?? false,
  });
}
