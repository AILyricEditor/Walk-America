import { Platform, StyleSheet } from 'react-native';

import { lightColors } from './colors';
import { radii } from './radii';
import { createShadows } from './shadows';
import { spacing } from './spacing';
import { fontSizes, fontWeights, letterSpacings, lineHeights } from './typography';

/**
 * Web-only reset for the browser's focus ring and tap highlight. Native
 * TextInputs do not render that chrome, so nothing is added there.
 */
export const inputWebReset =
  Platform.OS === 'web'
    ? {
        outlineWidth: 0,
        outlineStyle: 'none',
        WebkitTapHighlightColor: 'transparent',
      }
    : null;

/**
 * Shared style presets built from a color palette.
 *
 * Conventions:
 * - Screens use `layout.screen` as the root background.
 * - Standard cards use `surfaces.card`; clickable content uses
 *   `surfaces.cardInteractive`; inputs and recessed controls use
 *   `surfaces.inset`; separators use `surfaces.divider`.
 * - Buttons compose `buttons.base` with a variant and a label, or use the
 *   shared <Button /> component.
 * - Inputs use `inputs.base`, plus `inputs.focused` / `inputs.error` states.
 * - Text uses `textStyles` instead of ad-hoc font sizes and colors.
 */
export function createThemeStyles(colors, mode = 'light') {
  const shadows = createShadows(mode);

  const layout = StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    container: {
      flex: 1,
      paddingHorizontal: spacing.md,
    },
    centered: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
    },
  });

  const surfaces = StyleSheet.create({
    // Standard card: primary information surface, no prominent border.
    card: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      padding: spacing.md,
      ...shadows.card,
    },
    // Interactive card: clickable or selectable content, subtly elevated.
    cardInteractive: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      ...shadows.interactive,
    },
    // Large feature card: hero blocks and prominent summaries.
    cardFeature: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: radii.xl,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      ...shadows.interactive,
    },
    // Inset container: recessed inputs, controls, and embedded elements.
    inset: {
      backgroundColor: colors.surfaceInset,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
    },
    // Deprecated alias for inset.
    cardMuted: {
      backgroundColor: colors.surfaceInset,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.divider,
    },
  });

  const buttons = StyleSheet.create({
    base: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      borderRadius: radii.md,
    },
    // Filled green with white text.
    primary: {
      backgroundColor: colors.primary,
    },
    // Elevated neutral surface with a subtle border.
    secondary: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    // Text-only green.
    ghost: {
      backgroundColor: 'transparent',
    },
    // Muted red surface with red text.
    destructive: {
      backgroundColor: colors.destructiveSurface,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    // Deprecated alias: outline now renders as the neutral secondary style.
    outline: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    disabled: {
      opacity: 0.45,
    },
    label: {
      fontSize: fontSizes.md,
      fontWeight: fontWeights.semibold,
      color: colors.onPrimary,
    },
    secondaryLabel: {
      fontSize: fontSizes.md,
      fontWeight: fontWeights.semibold,
      color: colors.text,
    },
    ghostLabel: {
      fontSize: fontSizes.md,
      fontWeight: fontWeights.semibold,
      color: colors.primary,
    },
    destructiveLabel: {
      fontSize: fontSizes.md,
      fontWeight: fontWeights.semibold,
      color: colors.destructiveText,
    },
    // Deprecated alias for secondaryLabel.
    outlineLabel: {
      fontSize: fontSizes.md,
      fontWeight: fontWeights.semibold,
      color: colors.text,
    },
  });

  const inputs = StyleSheet.create({
    base: {
      minHeight: 48,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceInset,
      color: colors.text,
      fontSize: fontSizes.md,
      // The browser's default focus ring is replaced by the themed border.
      ...inputWebReset,
    },
    focused: {
      borderColor: colors.primary,
    },
    error: {
      borderColor: colors.error,
    },
  });

  const textStyles = StyleSheet.create({
    display: {
      fontSize: fontSizes.display,
      lineHeight: lineHeights.display,
      fontWeight: fontWeights.bold,
      letterSpacing: letterSpacings.tight,
      color: colors.text,
    },
    title: {
      fontSize: fontSizes.xxl,
      lineHeight: lineHeights.xxl,
      fontWeight: fontWeights.bold,
      letterSpacing: letterSpacings.tight,
      color: colors.text,
    },
    heading: {
      fontSize: fontSizes.xl,
      lineHeight: lineHeights.xl,
      fontWeight: fontWeights.semibold,
      color: colors.text,
    },
    subheading: {
      fontSize: fontSizes.lg,
      lineHeight: lineHeights.lg,
      fontWeight: fontWeights.semibold,
      color: colors.text,
    },
    body: {
      fontSize: fontSizes.md,
      lineHeight: lineHeights.md,
      fontWeight: fontWeights.regular,
      color: colors.text,
    },
    bodyMuted: {
      fontSize: fontSizes.md,
      lineHeight: lineHeights.md,
      fontWeight: fontWeights.regular,
      color: colors.textMuted,
    },
    label: {
      fontSize: fontSizes.sm,
      lineHeight: lineHeights.sm,
      fontWeight: fontWeights.medium,
      color: colors.text,
    },
    caption: {
      fontSize: fontSizes.xs,
      lineHeight: lineHeights.xs,
      fontWeight: fontWeights.regular,
      color: colors.textMuted,
    },
    overline: {
      fontSize: fontSizes.xs,
      lineHeight: lineHeights.xs,
      fontWeight: fontWeights.semibold,
      color: colors.textMuted,
      letterSpacing: letterSpacings.wide,
      textTransform: 'uppercase',
    },
  });

  return { layout, surfaces, buttons, inputs, textStyles, shadows };
}

const lightStyles = createThemeStyles(lightColors, 'light');

/** Light-theme presets kept for backwards compatibility. */
export const layout = lightStyles.layout;
export const surfaces = lightStyles.surfaces;
export const buttons = lightStyles.buttons;
export const inputs = lightStyles.inputs;
export const textStyles = lightStyles.textStyles;
export const shadows = lightStyles.shadows;
