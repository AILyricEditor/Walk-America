import AsyncStorage from '@react-native-async-storage/async-storage';
import { View } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useTheme } from './ThemeProvider';

const STORAGE_KEY = 'walk-america:simulate-steps-enabled';

const HealthSettingsContext = createContext(null);

/**
 * Persists health preferences. Simulation starts disabled and switches to
 * the saved choice once storage has been read.
 */
export function HealthSettingsProvider({ children }) {
  const { theme } = useTheme();
  const [simulateStepsEnabled, setSimulateStepsEnabledState] = useState(false);
  // The floating +100 button is navigation-level UI state: it stays visible
  // across screens for this app session, but is not persisted.
  const [stepOverlayVisible, setStepOverlayVisibleState] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (!cancelled) {
          setSimulateStepsEnabledState(stored === 'true');
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setIsLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const setSimulateStepsEnabled = useCallback((nextEnabled) => {
    const enabled = Boolean(nextEnabled);
    setSimulateStepsEnabledState(enabled);
    AsyncStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false').catch(() => {});
  }, []);

  const setStepOverlayVisible = useCallback((nextVisible) => {
    setStepOverlayVisibleState(Boolean(nextVisible));
  }, []);

  const value = useMemo(
    () => ({
      simulateStepsEnabled,
      setSimulateStepsEnabled,
      stepOverlayVisible,
      setStepOverlayVisible,
      isLoaded,
    }),
    [
      simulateStepsEnabled,
      setSimulateStepsEnabled,
      stepOverlayVisible,
      setStepOverlayVisible,
      isLoaded,
    ]
  );

  if (!isLoaded) {
    return <View style={{ flex: 1, backgroundColor: theme.colors.background }} />;
  }

  return (
    <HealthSettingsContext.Provider value={value}>
      {children}
    </HealthSettingsContext.Provider>
  );
}

export function useHealthSettings() {
  const context = useContext(HealthSettingsContext);

  if (!context) {
    throw new Error('useHealthSettings must be used inside HealthSettingsProvider.');
  }

  return context;
}
