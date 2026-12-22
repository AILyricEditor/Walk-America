import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../providers/ThemeProvider';

/** Section heading with an optional description and trailing action. */
export function SectionHeading({ title, description, action, style }) {
  const { theme } = useTheme();
  const { textStyles } = theme;

  return (
    <View style={[styles.container, style]}>
      <View style={styles.row}>
        <Text style={[textStyles.heading, styles.title]}>{title}</Text>
        {action}
      </View>
      {description ? (
        <Text style={textStyles.caption}>{description}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flexShrink: 1,
  },
});
