import AsyncStorage from '@react-native-async-storage/async-storage';
import { View } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useTheme } from './ThemeProvider';

const STORAGE_KEY = 'walk-america:map-rotation-enabled';

const MapSettingsContext = createContext(null);

/**
 * Persists map preferences that apply across screens. Rotation starts
 * disabled and switches to the saved choice once storage has been read.
 */
export function MapSettingsProvider({ children }) {
  const { theme } = useTheme();
  const [rotationEnabled, setRotationEnabledState] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (!cancelled) {
          setRotationEnabledState(stored === 'true');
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

  const setRotationEnabled = useCallback((nextEnabled) => {
    const enabled = Boolean(nextEnabled);
    setRotationEnabledState(enabled);
    AsyncStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false').catch(() => {});
  }, []);

  const value = useMemo(
    () => ({ rotationEnabled, setRotationEnabled, isLoaded }),
    [rotationEnabled, setRotationEnabled, isLoaded]
  );

  if (!isLoaded) {
    return <View style={{ flex: 1, backgroundColor: theme.colors.background }} />;
  }

  return <MapSettingsContext.Provider value={value}>{children}</MapSettingsContext.Provider>;
}

export function useMapSettings() {
  const context = useContext(MapSettingsContext);

  if (!context) {
    throw new Error('useMapSettings must be used inside MapSettingsProvider.');
  }

  return context;
}
