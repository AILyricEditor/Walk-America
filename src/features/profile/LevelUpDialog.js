import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { AppDialog } from '../../components/AppDialog';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, letterSpacings, spacing } from '../../theme';

const EMBLEM_SIZE = 104;

/**
 * Celebratory "LEVEL UP" popup for one newly reached level.
 *
 * Rendered by the unlock provider one level at a time, in ascending order,
 * after the achievement queue drains. The emblem springs in on top of the
 * dialog's own entrance spring, then rests with a subtle looping glow ring
 * (transform/opacity only, native driver, disabled for reduced motion).
 * Continue is the single dismissal path: its promise resolves only after
 * the provider has persisted `seen_at`, so a failed save keeps this dialog
 * open for retry instead of losing the notification.
 */
export function LevelUpDialog({ entry, position, total, error, onDismiss }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useThemedStyles(createStyles);
  const reduceMotion = useReduceMotion();

  const entrance = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  const level = entry?.level ?? null;
  const previousLevel = level != null && level >= 2 ? level - 1 : null;

  useEffect(() => {
    if (!level) {
      return undefined;
    }

    if (reduceMotion) {
      entrance.setValue(1);
      pulse.setValue(0);
      return undefined;
    }

    entrance.setValue(0);
    const entranceAnimation = Animated.spring(entrance, {
      toValue: 1,
      friction: 5,
      tension: 90,
      useNativeDriver: true,
    });
    entranceAnimation.start();

    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    pulseAnimation.start();

    return () => {
      entranceAnimation.stop();
      pulseAnimation.stop();
    };
  }, [level, reduceMotion, entrance, pulse]);

  const emblemScale = reduceMotion
    ? 1
    : entrance.interpolate({
        inputRange: [0, 1],
        outputRange: [0.55, 1],
      });
  const emblemOpacity = reduceMotion ? 1 : entrance;
  const glowScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1.22],
  });
  const glowOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 0.05],
  });

  return (
    <AppDialog
      open={Boolean(entry)}
      tone="success"
      error={error || undefined}
      icon={false}
      dismissible={false}
      actions={[
        {
          label: 'Continue',
          role: 'primary',
          onPress: () => onDismiss(),
        },
      ]}
    >
      {entry ? (
        <View
          style={styles.body}
          accessible
          accessibilityLabel={`Level up. You reached level ${level}.`}
        >
          <Text style={styles.overline}>Level Up!</Text>

          <View style={styles.emblemWrap}>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.glowRing,
                {
                  borderColor: colors.primaryHighlight,
                  opacity: reduceMotion ? 0.25 : glowOpacity,
                  transform: [{ scale: reduceMotion ? 1.08 : glowScale }],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.emblem,
                {
                  backgroundColor: colors.surfaceInset,
                  borderColor: colors.primary,
                  opacity: emblemOpacity,
                  transform: [{ scale: emblemScale }],
                },
              ]}
            >
              <Ionicons name="trophy" size={22} color={colors.primaryHighlight} />
              <Text style={styles.emblemLevel}>{level}</Text>
            </Animated.View>
          </View>

          {previousLevel != null ? (
            <View style={styles.transitionRow}>
              <Text style={styles.previousLevel}>Level {previousLevel}</Text>
              <Ionicons
                name="arrow-forward"
                size={16}
                color={colors.textMuted}
              />
              <Text style={styles.newLevel}>Level {level}</Text>
            </View>
          ) : null}

          <Text style={styles.message}>
            Your achievements pushed you to a new level. Keep exploring to
            earn even more EXP!
          </Text>

          {total > 1 ? (
            <Text style={styles.queueLabel}>
              {position} of {total}
            </Text>
          ) : null}
        </View>
      ) : null}
    </AppDialog>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    body: {
      alignItems: 'center',
      gap: spacing.md,
      paddingBottom: spacing.xs,
    },
    overline: {
      fontSize: fontSizes.xl,
      lineHeight: 26,
      fontWeight: fontWeights.bold,
      letterSpacing: letterSpacings.tight,
      color: colors.primaryHighlight,
      textAlign: 'center',
    },
    emblemWrap: {
      width: EMBLEM_SIZE + 24,
      height: EMBLEM_SIZE + 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
    glowRing: {
      position: 'absolute',
      width: EMBLEM_SIZE,
      height: EMBLEM_SIZE,
      borderRadius: EMBLEM_SIZE / 2,
      borderWidth: 2,
    },
    emblem: {
      width: EMBLEM_SIZE,
      height: EMBLEM_SIZE,
      borderRadius: EMBLEM_SIZE / 2,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
    },
    emblemLevel: {
      fontSize: 40,
      lineHeight: 44,
      fontWeight: fontWeights.bold,
      color: colors.primaryHighlight,
    },
    transitionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    previousLevel: {
      fontSize: fontSizes.md,
      fontWeight: fontWeights.medium,
      color: colors.textMuted,
    },
    newLevel: {
      fontSize: fontSizes.md,
      fontWeight: fontWeights.bold,
      color: colors.primaryHighlight,
    },
    message: {
      fontSize: 15,
      lineHeight: 21,
      color: colors.textMuted,
      textAlign: 'center',
    },
    queueLabel: {
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.medium,
      color: colors.textMuted,
    },
  });
