import { useQuery } from '@tanstack/react-query';

import { searchLocations } from './geocoding';

export function locationSearchQueryKey(query) {
  return ['geocoding', 'photon', query.trim().toLowerCase()];
}

export function useLocationSearch(query, { enabled = true } = {}) {
  const trimmed = query.trim();

  return useQuery({
    queryKey: locationSearchQueryKey(trimmed),
    queryFn: ({ signal }) => searchLocations(trimmed, { signal }),
    enabled: enabled && trimmed.length >= 3,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: false,
  });
}
