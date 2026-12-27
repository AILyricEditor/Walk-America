import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ResponsiveProvider } from '../responsive';
import { AuthProvider } from './AuthProvider';
import { HealthSettingsProvider } from './HealthSettingsProvider';
import { MapSettingsProvider } from './MapSettingsProvider';
import { AdminRouteDraftProvider } from '../features/admin-import/AdminRouteDraftContext';
import { NavigationSectionProvider } from './NavigationSectionProvider';
import { ThemeProvider } from './ThemeProvider';
import { queryClient } from './queryClient';

export function AppProviders({ children }) {
  return (
    <ResponsiveProvider>
      <ThemeProvider>
        <MapSettingsProvider>
          <HealthSettingsProvider>
            <SafeAreaProvider>
              <QueryClientProvider client={queryClient}>
                <NavigationSectionProvider>
                  <AuthProvider>
                    <AdminRouteDraftProvider>{children}</AdminRouteDraftProvider>
                  </AuthProvider>
                </NavigationSectionProvider>
              </QueryClientProvider>
            </SafeAreaProvider>
          </HealthSettingsProvider>
        </MapSettingsProvider>
      </ThemeProvider>
    </ResponsiveProvider>
  );
}
