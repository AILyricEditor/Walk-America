import { useSegments } from 'expo-router';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  DEFAULT_BOTTOM_NAV_SECTION,
  getBottomNavSectionFromSegments,
} from '../config/navigation';

const NavigationSectionContext = createContext(null);

/**
 * Remembers which of the four root sections the user is browsing.
 *
 * The section only changes when a tabs route is focused. Secondary screens
 * (settings, saved routes, journey details, ...) don't map to a bottom
 * navigation item, so they leave the remembered section untouched and the bar
 * keeps showing where the user came from.
 */
export function NavigationSectionProvider({ children }) {
  const segments = useSegments();
  const routeSection = getBottomNavSectionFromSegments(segments);
  const [activeSection, setActiveSection] = useState(
    () => routeSection ?? DEFAULT_BOTTOM_NAV_SECTION,
  );

  useEffect(() => {
    if (!routeSection) {
      return;
    }

    setActiveSection((current) =>
      current === routeSection ? current : routeSection,
    );
  }, [routeSection]);

  const value = useMemo(
    () => ({ activeSection, setActiveSection }),
    [activeSection],
  );

  return (
    <NavigationSectionContext.Provider value={value}>
      {children}
    </NavigationSectionContext.Provider>
  );
}

export function useNavigationSection() {
  const value = useContext(NavigationSectionContext);

  if (!value) {
    throw new Error(
      'useNavigationSection must be used inside NavigationSectionProvider.',
    );
  }

  return value;
}
