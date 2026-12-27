import { useRoute, useRouter } from 'expo-router';
import { useCallback } from 'react';

import {
  findRoutePathByKey,
  resolveBackTarget,
} from '../lib/routeIdentity';
import { useRouteTransition } from '../providers/RouteTransitionProvider';

/**
 * Back navigation for a screen.
 *
 * Normally this is the router's back action. After a reload (or a deep link)
 * the router can report a back target that is only the seeded Home page, so
 * the route's own section root wins when it is the better destination. The
 * section root is derived from the route metadata, not passed by each screen.
 */
export function useSectionBack() {
  const router = useRouter();
  const route = useRoute();
  const transition = useRouteTransition();
  const rootState = transition?.rootState;
  const routeKey = route?.key ?? null;

  return useCallback(() => {
    const ownPath = findRoutePathByKey(rootState, routeKey);
    const { fallbackPath, preferFallback } = resolveBackTarget(
      rootState,
      ownPath,
    );

    if (preferFallback && fallbackPath) {
      router.replace(fallbackPath);
      return;
    }

    if (router.canGoBack()) {
      router.back();
      return;
    }

    if (fallbackPath) {
      router.replace(fallbackPath);
    }
  }, [rootState, routeKey, router]);
}
