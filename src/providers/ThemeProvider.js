import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { View } from 'react-native';

import { KitProvider } from '../lib/kit';
import { useResponsive } from '../responsive';
import { createTheme } from '../theme';

const STORAGE_KEY = 'walk-america:theme-mode';

export const THEME_MODES = ['light', 'dark'];

const ThemeContext = createContext(null);

/**
 * Persists the Light/Dark choice and exposes the active theme. The app
 * defaults to dark and switches to the saved mode once storage has been read.
 */
export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState('dark');
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let isActive = true;

    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (isActive && THEME_MODES.includes(stored)) {
          setModeState(stored);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isActive) {
          setIsLoaded(true);
        }
      });

    return () => {
      isActive = false;
    };
  }, []);

  const setMode = useCallback((nextMode) => {
    if (!THEME_MODES.includes(nextMode)) {
      return;
    }

    setModeState(nextMode);
    AsyncStorage.setItem(STORAGE_KEY, nextMode).catch(() => {});
  }, []);

  const theme = useMemo(() => createTheme(mode), [mode]);

  const value = useMemo(
    () => ({ mode, setMode, theme, isLoaded }),
    [mode, setMode, theme, isLoaded],
  );

  if (!isLoaded) {
    return <View style={{ flex: 1, backgroundColor: theme.colors.background }} />;
  }

  return (
    <ThemeContext.Provider value={value}>
      {/* ExpoKit components follow the app's saved light/dark mode, not the system one. */}
      <KitProvider
        scheme={mode}
        accent={theme.colors.primary}
        colors={{
          light: {
            primary: theme.colors.primary,
            primaryForeground: theme.colors.onPrimary,
          },
          dark: {
            primary: theme.colors.primary,
            primaryForeground: theme.colors.onPrimary,
          },
        }}
      >
        {children}
      </KitProvider>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const value = useContext(ThemeContext);

  if (!value) {
    throw new Error('useTheme must be used inside ThemeProvider.');
  }

  return value;
}

/** Memoizes a StyleSheet factory against the active theme. */
export function useThemedStyles(factory) {
  const { theme } = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
}

/**
 * Memoizes a StyleSheet factory against both the active theme and the current
 * responsive values (breakpoint, width, content column, ...). Use this instead
 * of inventing per-screen breakpoints.
 */
export function useResponsiveThemedStyles(factory) {
  const { theme } = useTheme();
  const responsive = useResponsive();
  return useMemo(
    () => factory(theme, responsive),
    [factory, theme, responsive],
  );
}
