/**
 * Typography scale.
 *
 * Page headings 26-30, hero statistics 30-36, section headings 18-20,
 * card headings 15-17, body 14-15, small labels 11-12.
 * Uses the platform font; no custom font dependency.
 */
export const fontSizes = {
  xs: 12, // small labels, captions
  sm: 14, // secondary body, labels
  md: 15, // body
  lg: 17, // card headings
  xl: 20, // section headings
  xxl: 28, // page headings
  display: 36, // hero statistics
};

export const fontWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
};

export const lineHeights = {
  xs: 16,
  sm: 20,
  md: 22,
  lg: 24,
  xl: 28,
  xxl: 36,
  display: 44,
};

/** Letter spacing tokens. `wide` is for uppercase overlines. */
export const letterSpacings = {
  tight: -0.5,
  normal: 0,
  wide: 1,
};
