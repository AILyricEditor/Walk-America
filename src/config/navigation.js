/**
 * The four root sections of the authenticated app.
 *
 * Both the tabs navigator and the persistent bottom bar read this list, so a
 * section's route, label and icons only have to be defined once.
 */
export const BOTTOM_NAV_SECTIONS = [
  {
    key: 'home',
    routeName: 'index',
    href: '/',
    title: 'Home',
    icon: { active: 'home', inactive: 'home-outline' },
  },
  {
    key: 'map',
    routeName: 'map',
    href: '/map',
    title: 'Map',
    icon: { active: 'map', inactive: 'map-outline' },
  },
  {
    key: 'progress',
    routeName: 'progress',
    href: '/progress',
    title: 'Progress',
    icon: { active: 'stats-chart', inactive: 'stats-chart-outline' },
  },
  {
    key: 'profile',
    routeName: 'profile',
    href: '/profile',
    title: 'Profile',
    icon: { active: 'person', inactive: 'person-outline' },
  },
];

export const DEFAULT_BOTTOM_NAV_SECTION = 'home';

/** How a route relates to the bottom navigation. */
export const ROUTE_KIND = {
  /** One of the four main sections; the tabs navigator shows its own bar. */
  ROOT: 'root',
  /** A normal page reached from a section; the app shell shows the bar. */
  SECONDARY: 'secondary',
  /** A full-screen flow with no bottom navigation at all. */
  IMMERSIVE: 'immersive',
};

// Flows that intentionally take over the whole display. Add future
// full-screen experiences here instead of hiding the bar per screen.
const IMMERSIVE_ROUTE_GROUPS = new Set([
  '(auth)',
  'onboarding',
  'auth-callback',
]);

const SECTION_KEY_BY_ROUTE_NAME = Object.fromEntries(
  BOTTOM_NAV_SECTIONS.map((section) => [section.routeName, section.key]),
);

/**
 * Classifies the current route from expo-router's segments.
 *
 * Only the exact four section pages are roots. Anything else in the
 * authenticated app - settings, privacy, account details, saved routes,
 * journey details, ... - is a secondary page and keeps the bottom bar.
 */
export function getRouteKind(segments = []) {
  const [group, page] = segments;

  if (IMMERSIVE_ROUTE_GROUPS.has(group)) {
    return ROUTE_KIND.IMMERSIVE;
  }

  // Before the router has settled, assume the initial tab so the shell bar
  // does not flash behind the tabs bar.
  if (!group) {
    return ROUTE_KIND.ROOT;
  }

  if (group === '(tabs)') {
    if (!page || page === 'index') {
      return ROUTE_KIND.ROOT;
    }

    const isRootSection =
      segments.length === 2 &&
      BOTTOM_NAV_SECTIONS.some((section) => section.routeName === page);

    if (isRootSection) {
      return ROUTE_KIND.ROOT;
    }
  }

  return ROUTE_KIND.SECONDARY;
}

/**
 * Resolves the section a route belongs to, but only for routes inside the tabs
 * group. Secondary screens (settings, saved routes, journey details, ...) have
 * no section of their own, so callers keep the section they came from.
 */
export function getBottomNavSectionFromSegments(segments) {
  if (segments[0] !== '(tabs)') {
    return null;
  }

  const routeName = segments[1] ?? 'index';
  return SECTION_KEY_BY_ROUTE_NAME[routeName] ?? null;
}
