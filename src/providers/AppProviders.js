import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from './AuthProvider';
import { HealthSettingsProvider } from './HealthSettingsProvider';
import { MapSettingsProvider } from './MapSettingsProvider';
import { ThemeProvider } from './ThemeProvider';
import { queryClient } from './queryClient';

export function AppProviders({ children }) {
  return (
    <ThemeProvider>
      <MapSettingsProvider>
        <HealthSettingsProvider>
          <SafeAreaProvider>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>{children}</AuthProvider>
            </QueryClientProvider>
          </SafeAreaProvider>
        </HealthSettingsProvider>
      </MapSettingsProvider>
    </ThemeProvider>
  );
}
