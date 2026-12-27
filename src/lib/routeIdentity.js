/**
 * Route identity helpers used by the header back-button animation.
 *
 * The app has two navigation categories:
 * - root: the four primary destinations (Home, Map, Progress, Profile)
 * - secondary: every other route that can show a back button
 *
 * Categories are derived from the full focused route path, never from
 * component state, so a screen that merely re-renders cannot look like a
 * navigation.
 */

export const ROUTE_CATEGORY = {
  ROOT: 'root',
  SECONDARY: 'secondary',
};

/** Expo Router's root state wraps the app in an internal slot route. */
const ROOT_SLOT_NAME = '__root';

/** Focused paths of the four primary pages. */
const ROOT_ROUTE_PATHS = new Set([
  '(tabs)',
  '(tabs)/index',
  '(tabs)/map',
  '(tabs)/progress',
  '(tabs)/profile',
  '(tabs)/profile/index',
]);

/** Hrefs of the same four primary pages, used by fallback navigation. */
const ROOT_ROUTE_HREFS = new Set(['/', '/map', '/progress', '/profile']);

/**
 * Where the back button goes when there is no navigation history (for
 * example after reloading the browser on a secondary page). Tab roots cover
 * pages nested under a tab; the overrides handle routes whose logical parent
 * is more specific than their tab root.
 */
const TAB_ROOT_FALLBACKS = {
  index: '/',
  map: '/map',
  progress: '/progress',
  profile: '/profile',
};

const ROUTE_FALLBACK_OVERRIDES = {
  settings: '/profile',
  analytics: '/progress',
  'profile/change-email': '/profile/privacy',
  'profile/change-password': '/profile/privacy',
};

function appRoutePath(path) {
  return path?.[0] === ROOT_SLOT_NAME ? path.slice(1) : path;
}

/** Walks a navigation state down to the route that is actually focused. */
export function getFocusedRouteChain(state) {
  const chain = [];
  let current = state;

  while (current?.routes?.length) {
    const index = current.index ?? current.routes.length - 1;
    const route = current.routes[index];

    if (!route) {
      break;
    }

    chain.push({ state: current, route, index });
    current = route.state;
  }

  return chain;
}

/** Names of the focused route and its ancestors, root first. */
export function getFocusedRoutePath(state) {
  return getFocusedRouteChain(state).map(({ route }) => route.name);
}

/** Unique key of the deepest focused route. */
export function getFocusedRouteKey(state) {
  const chain = getFocusedRouteChain(state);
  return chain[chain.length - 1]?.route.key ?? null;
}

export function routePathKey(path) {
  return Array.isArray(path) ? path.join('/') : '';
}

/** Classifies a focused route path as a root page or a secondary page. */
export function getRouteCategory(path) {
  if (!path?.length) {
    return null;
  }

  const appPath = appRoutePath(path);

  if (!appPath.length) {
    return ROUTE_CATEGORY.ROOT;
  }

  return ROOT_ROUTE_PATHS.has(routePathKey(appPath))
    ? ROUTE_CATEGORY.ROOT
    : ROUTE_CATEGORY.SECONDARY;
}

/** Classifies a fallback href without needing a navigation state. */
function getHrefCategory(href) {
  if (typeof href !== 'string') {
    return null;
  }

  const [path] = href.split(/[?#]/);
  const normalized =
    path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;

  return ROOT_ROUTE_HREFS.has(normalized)
    ? ROUTE_CATEGORY.ROOT
    : ROUTE_CATEGORY.SECONDARY;
}

/**
 * The root page a secondary page should return to when no back target
 * exists. Root pages themselves have no fallback.
 */
export function getFallbackBackPath(path) {
  const appPath = appRoutePath(path);

  if (
    !appPath?.length ||
    getRouteCategory(path) === ROUTE_CATEGORY.ROOT
  ) {
    return null;
  }

  const tabsIndex = appPath.indexOf('(tabs)');

  if (tabsIndex >= 0) {
    const sectionPath = appPath.slice(tabsIndex + 1);
    const tab = sectionPath[0];

    return (
      ROUTE_FALLBACK_OVERRIDES[routePathKey(sectionPath)] ??
      TAB_ROOT_FALLBACKS[tab] ??
      '/'
    );
  }

  return ROUTE_FALLBACK_OVERRIDES[routePathKey(appPath)] ?? '/';
}

function tabsRouteName(path) {
  const appPath = appRoutePath(path);

  if (!appPath?.length) {
    return null;
  }

  const tabsIndex = appPath.indexOf('(tabs)');
  return tabsIndex >= 0 ? appPath[tabsIndex + 1] ?? null : null;
}

function isHomeRoot(path) {
  const appPath = appRoutePath(path);

  if (!appPath?.length || appPath[0] !== '(tabs)') {
    return false;
  }

  return appPath.length === 1 || appPath[1] === 'index';
}

/**
 * True when a back action would leave this page's own tab/section for another
 * root page. This is what a reload produces: the router seeds Home underneath
 * a deep-linked secondary page, so `canGoBack()` is true but the real parent
 * is the section the page belongs to.
 */
function shouldPreferFallback(ownPath, destinationPath, fallbackPath) {
  if (!fallbackPath) {
    return false;
  }

  // A root page is already where it belongs.
  if (getRouteCategory(ownPath) === ROUTE_CATEGORY.ROOT) {
    return false;
  }

  // No destination could be resolved: the explicit section root is safer
  // than an unknown back target.
  if (!destinationPath) {
    return true;
  }

  if (getRouteCategory(destinationPath) !== ROUTE_CATEGORY.ROOT) {
    return false;
  }

  const ownTab = tabsRouteName(ownPath);
  const destinationTab = tabsRouteName(destinationPath);

  if (destinationTab) {
    if (ownTab) {
      return destinationTab !== ownTab;
    }

    // A specific fallback beats a root page we cannot relate to this screen.
    return fallbackPath !== '/';
  }

  // The destination has no tab information (for example the internal root
  // slot). Only override the generic Home destination when we know better.
  return fallbackPath !== '/' && isHomeRoot(destinationPath);
}

/**
 * One place that decides what a back action should do: where the router would
 * go, which section root applies, and which of the two wins.
 */
export function resolveBackTarget(rootState, ownPath) {
  const destinationPath = getBackDestinationPath(rootState);
  const fallbackPath = getFallbackBackPath(ownPath);
  const preferFallback = shouldPreferFallback(
    ownPath,
    destinationPath,
    fallbackPath,
  );

  return {
    destinationPath,
    fallbackPath,
    preferFallback,
    // Where the back action will actually land. Fallbacks are hrefs, so they
    // cannot be classified through the navigation-state path helpers.
    targetCategory: preferFallback
      ? getHrefCategory(fallbackPath)
      : getRouteCategory(destinationPath),
  };
}

function focusedPathBelow(route) {
  const path = [route.name];
  let state = route.state;

  while (state?.routes?.length) {
    const index = state.index ?? state.routes.length - 1;
    const next = state.routes[index];

    if (!next) {
      break;
    }

    path.push(next.name);
    state = next.state;
  }

  return path;
}

/**
 * Finds the path of a route by its unique key. Every route in the tree is
 * searched, not only the focused one, because a header can stay mounted on a
 * screen that is no longer focused.
 */
export function findRoutePathByKey(state, key) {
  if (!state?.routes?.length || !key) {
    return null;
  }

  for (let i = 0; i < state.routes.length; i += 1) {
    const route = state.routes[i];

    if (route.key === key) {
      return focusedPathBelow(route);
    }

    const nested = findRoutePathByKey(route.state, key);

    if (nested) {
      return [route.name, ...nested];
    }
  }

  return null;
}

/**
 * Resolves the route a back action from the focused route would land on.
 * Used when a header has to decide about its exit before the focused route
 * has moved to the destination.
 */
export function getBackDestinationPath(state) {
  const chain = getFocusedRouteChain(state);

  for (let i = chain.length - 1; i >= 0; i -= 1) {
    const { state: levelState, index } = chain[i];

    if (index > 0) {
      const prefix = chain.slice(0, i).map(({ route }) => route.name);
      return [...prefix, ...focusedPathBelow(levelState.routes[index - 1])];
    }
  }

  // Tab/drawer navigators can also expose a browser-style history array.
  for (let i = chain.length - 1; i >= 0; i -= 1) {
    const { state: levelState, route } = chain[i];
    const history = levelState.history;

    if (!Array.isArray(history) || history.length < 2) {
      continue;
    }

    let position = -1;

    for (let j = history.length - 1; j >= 0; j -= 1) {
      if (history[j]?.type === 'route' && history[j].key === route.key) {
        position = j;
        break;
      }
    }

    if (position <= 0) {
      continue;
    }

    let previousItem = null;

    for (let j = position - 1; j >= 0; j -= 1) {
      if (history[j]?.type === 'route') {
        previousItem = history[j];
        break;
      }
    }

    const target = previousItem
      ? levelState.routes.find((item) => item.key === previousItem.key)
      : null;

    if (!target) {
      continue;
    }

    const prefix = chain.slice(0, i).map(({ route: entryRoute }) => entryRoute.name);
    return [...prefix, ...focusedPathBelow(target)];
  }

  return null;
}

/**
 * Returns the entry focused immediately before the latest occurrence of
 * `routeKey` in the recorded route history.
 */
export function findPreviousRouteEntry(entries, routeKey) {
  if (!Array.isArray(entries) || !routeKey) {
    return null;
  }

  for (let i = entries.length - 1; i >= 0; i -= 1) {
    if (entries[i]?.routeKey === routeKey) {
      return i > 0 ? entries[i - 1] : null;
    }
  }

  return null;
}
