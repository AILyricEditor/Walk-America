import { View } from 'react-native';

import { useTheme } from '../providers/ThemeProvider';

/** Hairline separator using the theme divider color. */
export function Divider({ style }) {
  const { theme } = useTheme();

  return <View style={[theme.surfaces.divider, style]} />;
}
