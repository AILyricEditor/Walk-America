import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../providers/ThemeProvider';
import { spacing } from '../theme';

export function Screen({
  title,
  description,
  children,
  scrollable = false,
  contentContainerStyle,
}) {
  const { theme } = useTheme();
  const { layout, textStyles } = theme;

  const content = (
    <>
      {title ? <Text style={textStyles.title}>{title}</Text> : null}
      {description ? (
        <Text style={[textStyles.bodyMuted, styles.description]}>{description}</Text>
      ) : null}
      {children}
    </>
  );

  return (
    <SafeAreaView style={layout.screen} edges={['top', 'left', 'right']}>
      {scrollable ? (
        <ScrollView
          contentContainerStyle={[styles.content, contentContainerStyle]}
          showsVerticalScrollIndicator={false}
        >
          {content}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill, contentContainerStyle]}>{content}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
  },
  fill: {
    flex: 1,
  },
  description: {
    marginTop: spacing.sm,
  },
});
