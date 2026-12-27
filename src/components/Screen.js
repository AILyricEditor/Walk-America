import { useMemo } from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../providers/ThemeProvider';
import { useResponsive } from '../responsive';

/**
 * Standard screen shell: themed background, safe-area padding, a centered
 * readable content column, and an optional scroll view. The column width,
 * gutter and vertical rhythm adapt through the centralized responsive system.
 *
 * `header` renders at the top of the content by default. Pass `fixed` to pin
 * it to the screen instead, so it stays put while the content scrolls
 * underneath; the content then keeps the same top spacing it had before.
 */
export function Screen({
  title,
  description,
  header,
  fixed = false,
  children,
  scrollable = false,
  fullWidth = false,
  contentContainerStyle,
  keyboardShouldPersistTaps = 'handled',
}) {
  const { theme } = useTheme();
  const { textStyles } = theme;
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(responsive, fullWidth),
    [responsive, fullWidth],
  );

  const pinned = Boolean(header) && fixed;

  const content = (
    <>
      {title ? <Text style={textStyles.title}>{title}</Text> : null}
      {description ? (
        <Text style={[textStyles.bodyMuted, styles.description]}>
          {description}
        </Text>
      ) : null}
      {header && !pinned ? header : null}
      {children}
    </>
  );

  return (
    <SafeAreaView style={theme.layout.screen} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        {scrollable ? (
          <ScrollView
            contentContainerStyle={[
              styles.content,
              styles.grow,
              pinned ? styles.contentWithHeader : null,
              contentContainerStyle,
            ]}
            keyboardShouldPersistTaps={keyboardShouldPersistTaps}
            showsVerticalScrollIndicator={false}
          >
            {content}
          </ScrollView>
        ) : (
          <View
            style={[
              styles.content,
              styles.fill,
              pinned ? styles.contentWithHeader : null,
              contentContainerStyle,
            ]}
          >
            {content}
          </View>
        )}
      </KeyboardAvoidingView>

      {pinned ? (
        <View pointerEvents="box-none" style={styles.headerBar}>
          <View style={styles.headerInner}>{header}</View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const createStyles = (responsive, fullWidth) => {
  const verticalPadding = responsive.screenVerticalPadding;

  return StyleSheet.create({
    content: {
      width: '100%',
      maxWidth: fullWidth ? '100%' : responsive.contentMaxWidth,
      alignSelf: 'center',
      paddingHorizontal: fullWidth ? 0 : responsive.gutter,
      paddingVertical: verticalPadding,
    },
    // Keeps the content below the fixed header exactly where it was when the
    // header lived inside the scroll view.
    contentWithHeader: {
      paddingTop: verticalPadding + responsive.touchTarget,
    },
    fill: {
      flex: 1,
    },
    grow: {
      flexGrow: 1,
    },
    description: {
      marginTop: 8,
    },
    headerBar: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 10,
      alignItems: 'center',
      paddingHorizontal: fullWidth ? 0 : responsive.gutter,
      paddingTop: verticalPadding,
    },
    headerInner: {
      width: '100%',
      maxWidth: fullWidth ? '100%' : responsive.contentMaxWidth,
    },
  });
};
