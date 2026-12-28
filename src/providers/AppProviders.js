import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';

import { ResponsiveProvider } from '../responsive';
import { AuthProvider } from './AuthProvider';
import { HealthSettingsProvider } from './HealthSettingsProvider';
import { MapSettingsProvider } from './MapSettingsProvider';
import { AdminRouteDraftProvider } from '../features/admin-import/AdminRouteDraftContext';
import { AchievementUnlockProvider } from '../features/profile/AchievementUnlockProvider';
import { NavigationSectionProvider } from './NavigationSectionProvider';
import { ThemeProvider } from './ThemeProvider';
import { queryClient } from './queryClient';

export function AppProviders({ children }) {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ResponsiveProvider>
        <ThemeProvider>
          <MapSettingsProvider>
            <HealthSettingsProvider>
              <QueryClientProvider client={queryClient}>
                <NavigationSectionProvider>
                  <AuthProvider>
                    <AdminRouteDraftProvider>
                      <AchievementUnlockProvider>{children}</AchievementUnlockProvider>
                    </AdminRouteDraftProvider>
                  </AuthProvider>
                </NavigationSectionProvider>
              </QueryClientProvider>
            </HealthSettingsProvider>
          </MapSettingsProvider>
        </ThemeProvider>
      </ResponsiveProvider>
    </SafeAreaProvider>
  );
}
