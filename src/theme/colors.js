/**
 * Core color palette.
 *
 * Design language: a neutral black / white / grey foundation with exactly two
 * carefully controlled green accents. Green is an accent, never a surface.
 *
 * - `brand.primary`   #16A34A  buttons, progress, active navigation, key actions.
 * - `brand.highlight` #22C55E  small highlights, active icons, indicators.
 *
 * Every surface, border and text tone is neutral. Semantic feedback colors
 * (success / warning / error) are muted and only used for status meaning.
 */
export const brand = {
  primary: '#16A34A',
  highlight: '#22C55E',
};

const lightBase = {
  // Brand accents (the only two greens).
  primary: brand.primary,
  primaryHighlight: brand.highlight,
  onPrimary: '#FFFFFF',

  // Neutral surfaces.
  background: '#F4F7F4',
  surface: '#FFFFFF',
  surfaceElevated: '#F9FBF9',
  surfaceInset: '#EEF2EE',
  border: '#E1E8E2',
  divider: '#EDF1ED',

  // Text.
  text: '#17211A',
  textMuted: '#66736A',
  textDisabled: '#A0AAA2',
  textInverse: '#FFFFFF',

  // Semantic feedback (muted, used for meaning only).
  success: '#16A34A',
  warning: '#9A6700',
  error: '#B42318',
  destructiveSurface: '#FCEBE9',
  destructiveText: '#B42318',

  // Effects.
  shadow: '#17211A',
};

const darkBase = {
  // Brand accents (the only two greens).
  primary: brand.primary,
  primaryHighlight: brand.highlight,
  onPrimary: '#FFFFFF',

  // Neutral surfaces.
  background: '#0F0F0F',
  surface: '#171819',
  surfaceElevated: '#202224',
  surfaceInset: '#111314',
  border: '#303234',
  divider: '#26282A',

  // Text.
  text: '#FFFFFF',
  textMuted: '#A1A1AA',
  textDisabled: '#686B70',
  textInverse: '#FFFFFF',

  // Semantic feedback (muted, used for meaning only).
  success: '#22C55E',
  warning: '#D4A72C',
  error: '#F97066',
  destructiveSurface: '#2A1615',
  destructiveText: '#F97066',

  // Effects.
  shadow: '#000000',
};

/**
 * Deprecated aliases kept so existing screens keep rendering while they are
 * migrated to the new tokens screen by screen. Prefer the semantic names
 * above (surfaceInset, divider, primaryHighlight, text) in new code.
 */
function withLegacyAliases(colors) {
  return {
    ...colors,
    primaryDark: colors.text,
    primaryLight: colors.surfaceInset,
    secondary: colors.primaryHighlight,
    secondaryLight: colors.surfaceInset,
    surfaceMuted: colors.surfaceInset,
    separator: colors.divider,
  };
}

export const lightColors = withLegacyAliases(lightBase);
export const darkColors = withLegacyAliases(darkBase);

/** Default (light) palette kept for backwards compatibility. */
export const colors = lightColors;
