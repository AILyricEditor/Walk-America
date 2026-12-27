import { useRootNavigationState } from 'expo-router';
import { createContext, useContext, useMemo, useRef } from 'react';

import {
  getFocusedRouteKey,
  getFocusedRoutePath,
} from '../lib/routeIdentity';

const ROUTE_HISTORY_LIMIT = 50;

const RouteTransitionContext = createContext(null);

/**
 * Records the sequence of focused routes so header controls can compare the
 * route they are on with the route the user actually came from. Stack state
 * alone is not enough: a tab can keep an old nested stack alive, so the route
 * below the current one is not necessarily the last page that was focused.
 */
export function RouteTransitionProvider({ children }) {
  const rootState = useRootNavigationState();
  const routeKey = getFocusedRouteKey(rootState);
  const routePath = getFocusedRoutePath(rootState);

  const historyRef = useRef([]);
  const history = historyRef.current;
  const lastEntry = history[history.length - 1];

  // Record during render so the screen that mounts because of a navigation
  // sees the transition on its very first render. The route-key check makes
  // repeated renders (including React strict mode) idempotent.
  if (routeKey && lastEntry?.routeKey !== routeKey) {
    historyRef.current = [
      ...history,
      { routeKey, path: routePath },
    ].slice(-ROUTE_HISTORY_LIMIT);
  }

  const entries = historyRef.current;

  const value = useMemo(
    () => ({
      entries,
      rootState,
      currentEntry: entries[entries.length - 1] ?? null,
    }),
    [entries, rootState],
  );

  return (
    <RouteTransitionContext.Provider value={value}>
      {children}
    </RouteTransitionContext.Provider>
  );
}

export function useRouteTransition() {
  return useContext(RouteTransitionContext);
}
