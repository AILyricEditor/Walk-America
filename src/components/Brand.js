import { Ionicons } from '@expo/vector-icons';
import { Image, StyleSheet, Text, View } from 'react-native';

import { useTheme, useThemedStyles } from '../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../theme';

/**
 * App logo and wordmark. Shared by the auth screens, onboarding, and the
 * navigation drawer header so the branding stays identical everywhere.
 */
export function Brand({ appIcon = false, style }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.brand, style]}>
      {appIcon ? (
        <Image
          source={require('../../assets/icon.png')}
          style={styles.brandIcon}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <View style={[styles.brandMark, { backgroundColor: colors.primary }]}>
          <Ionicons name="walk" size={22} color={colors.onPrimary} />
        </View>
      )}
      <View style={styles.brandText}>
        <Text style={[styles.brandName, { color: colors.text }]}>
          Walk the World
        </Text>
        <Text style={[styles.brandTagline, { color: colors.textMuted }]}>
          One step at a time
        </Text>
      </View>
    </View>
  );
}

const createStyles = () =>
  StyleSheet.create({
    brand: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flexShrink: 1,
      minWidth: 0,
    },
    brandMark: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandIcon: {
      width: 42,
      height: 42,
      borderRadius: 14,
    },
    brandText: {
      flexShrink: 1,
      minWidth: 0,
      gap: 1,
    },
    brandName: {
      fontSize: fontSizes.lg,
      fontWeight: fontWeights.bold,
      letterSpacing: -0.3,
    },
    brandTagline: {
      fontSize: fontSizes.xs,
    },
  });
