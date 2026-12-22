import { darkColors, lightColors } from './colors';
import { createThemeStyles } from './styles';

export { brand, colors, darkColors, lightColors } from './colors';
export { spacing } from './spacing';
export { radii } from './radii';
export {
  fontSizes,
  fontWeights,
  letterSpacings,
  lineHeights,
} from './typography';
export { createShadows } from './shadows';
export {
  layout,
  surfaces,
  buttons,
  inputs,
  shadows,
  textStyles,
  inputWebReset,
  createThemeStyles,
} from './styles';

/** Builds the complete style set for a color scheme. */
export function createTheme(mode = 'light') {
  const colors = mode === 'dark' ? darkColors : lightColors;

  return {
    mode,
    colors,
    ...createThemeStyles(colors, mode),
  };
}
