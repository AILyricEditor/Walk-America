import { Ionicons } from '@expo/vector-icons';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Brand } from '../../components/Brand';
import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';

/**
 * Shared shell for every authentication screen: responsive mobile/desktop
 * layout, scrollable form card, and centered Walk the World branding above it.
 */
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  onBack,
  heroTitle = 'Every mile tells a story.',
  heroDescription = 'Sign in to keep your progress, saved routes, and walking history together.',
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, isWide && styles.scrollWide]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.shell, isWide && styles.shellWide]}>
            {isWide ? (
              <View style={styles.hero}>
                <Text style={[styles.heroTitle, { color: colors.text }]}>
                  {heroTitle}
                </Text>
                <Text
                  style={[styles.heroDescription, { color: colors.textMuted }]}
                >
                  {heroDescription}
                </Text>
                <View style={styles.heroPoints}>
                  {[
                    ['footsteps-outline', 'Track every step'],
                    ['map-outline', 'Plan and save routes'],
                    ['stats-chart-outline', 'Watch your journey grow'],
                  ].map(([icon, label]) => (
                    <View key={label} style={styles.heroPoint}>
                      <View
                        style={[
                          styles.heroPointIcon,
                          { backgroundColor: colors.surfaceInset },
                        ]}
                      >
                        <Ionicons
                          name={icon}
                          size={16}
                          color={colors.primary}
                        />
                      </View>
                      <Text
                        style={[
                          styles.heroPointLabel,
                          { color: colors.textMuted },
                        ]}
                      >
                        {label}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <View style={[styles.formColumn, isWide && styles.formColumnWide]}>
              <View style={[styles.brandWrap, isWide && styles.brandWrapWide]}>
                <Brand appIcon />
              </View>

              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                {onBack ? (
                  <Pressable
                    onPress={onBack}
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                    style={({ pressed }) => [
                      styles.back,
                      {
                        borderColor: colors.border,
                        backgroundColor: colors.surfaceElevated,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons name="arrow-back" size={18} color={colors.primary} />
                  </Pressable>
                ) : null}

                <View style={styles.heading}>
                  <Text style={[styles.title, { color: colors.text }]}>
                    {title}
                  </Text>
                  {subtitle ? (
                    <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                      {subtitle}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.body}>{children}</View>

                {footer ? <View style={styles.footer}>{footer}</View> : null}
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function AuthDivider({ label = 'or continue with' }) {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.dividerRow}>
      <View
        style={[styles.dividerLine, { backgroundColor: theme.colors.divider }]}
      />
      <Text style={[styles.dividerLabel, { color: theme.colors.textMuted }]}>
        {label}
      </Text>
      <View
        style={[styles.dividerLine, { backgroundColor: theme.colors.divider }]}
      />
    </View>
  );
}

export function AuthLink({ label, onPress, disabled = false, style }) {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      <Text
        style={[
          styles.link,
          {
            color: disabled
              ? theme.colors.textDisabled
              : theme.colors.primary,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function AuthMessage({ tone = 'error', children }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useThemedStyles(createStyles);

  if (!children) {
    return null;
  }

  const config = {
    error: {
      icon: 'alert-circle',
      color: colors.error,
      background: colors.destructiveSurface,
    },
    success: {
      icon: 'checkmark-circle',
      color: colors.success,
      background: colors.surfaceInset,
    },
    info: {
      icon: 'information-circle',
      color: colors.primary,
      background: colors.surfaceInset,
    },
  }[tone] ?? {
    icon: 'information-circle',
    color: colors.textMuted,
    background: colors.surfaceInset,
  };

  return (
    <View style={[styles.message, { backgroundColor: config.background }]}>
      <Ionicons name={config.icon} size={17} color={config.color} />
      <Text style={[styles.messageText, { color: config.color }]}>
        {children}
      </Text>
    </View>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: colors.background,
    },
    flex: {
      flex: 1,
    },
    scroll: {
      flexGrow: 1,
      justifyContent: 'center',
      padding: spacing.lg,
    },
    scrollWide: {
      paddingVertical: spacing.xxl,
    },
    shell: {
      width: '100%',
      maxWidth: 460,
      alignSelf: 'center',
      gap: spacing.lg,
    },
    shellWide: {
      maxWidth: 1080,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xxl,
    },
    formColumn: {
      width: '100%',
      maxWidth: 460,
      alignSelf: 'center',
    },
    formColumnWide: {
      flexGrow: 0,
      flexShrink: 1,
      flexBasis: 460,
    },
    brandWrap: {
      alignItems: 'center',
      // Matches the ScrollView's top padding so the logo is spaced evenly.
      marginBottom: spacing.lg,
    },
    brandWrapWide: {
      marginBottom: spacing.xxl,
    },
    hero: {
      flex: 1,
      maxWidth: 500,
      gap: spacing.md,
    },
    heroTitle: {
      fontSize: 40,
      lineHeight: 46,
      fontWeight: fontWeights.bold,
      letterSpacing: -1,
    },
    heroDescription: {
      fontSize: fontSizes.lg,
      lineHeight: 26,
    },
    heroPoints: {
      marginTop: spacing.sm,
      gap: spacing.sm,
    },
    heroPoint: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    heroPointIcon: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroPointLabel: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.medium,
    },
    card: {
      width: '100%',
      maxWidth: 460,
      alignSelf: 'center',
      borderWidth: 1,
      borderRadius: 20,
      padding: spacing.lg,
      gap: spacing.md,
    },
    back: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      alignSelf: 'flex-start',
    },
    heading: {
      gap: spacing.xs,
    },
    title: {
      fontSize: 24,
      lineHeight: 30,
      fontWeight: fontWeights.bold,
      letterSpacing: -0.4,
    },
    subtitle: {
      fontSize: fontSizes.sm,
      lineHeight: 20,
    },
    body: {
      gap: spacing.md,
    },
    footer: {
      alignItems: 'center',
      gap: spacing.sm,
    },
    dividerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginVertical: spacing.xs,
    },
    dividerLine: {
      flex: 1,
      height: StyleSheet.hairlineWidth,
    },
    dividerLabel: {
      fontSize: fontSizes.xs,
    },
    link: {
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.semibold,
    },
    message: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
      borderRadius: 12,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    messageText: {
      flex: 1,
      fontSize: fontSizes.sm,
      lineHeight: 20,
    },
    pressed: {
      opacity: 0.75,
    },
  });
