import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { useTheme } from '../providers/ThemeProvider';
import { useResponsive } from '../responsive';

/** Text input with label, hint, error state, and themed inset styling. */
export function Input({
  label,
  hint,
  error,
  left,
  style,
  containerStyle,
  inputContainerStyle,
  onFocus,
  onBlur,
  ...props
}) {
  const { theme } = useTheme();
  const { colors, inputs, textStyles } = theme;
  const responsive = useResponsive();
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? <Text style={textStyles.label}>{label}</Text> : null}
      <View style={[styles.inputWrap, left ? styles.inputWrapWithLeft : null, inputContainerStyle]}>
        {left ? <View style={styles.left}>{Array.isArray(left) ? left : left}</View> : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          {...props}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            inputs.base,
            { minHeight: responsive.touchTarget },
            left && styles.inputWithLeft,
            focused && inputs.focused,
            error && inputs.error,
            Platform.OS === 'web' ? { outlineStyle: 'none' } : null,
            style,
          ]}
        />
      </View>
      {error ? (
        <Text style={[textStyles.caption, { color: colors.error }]}>{error}</Text>
      ) : hint ? (
        <Text style={textStyles.caption}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 4,
  },
  inputWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  inputWrapWithLeft: {},
  left: {
    position: 'absolute',
    left: 12,
    top: 0,
    bottom: 0,
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputWithLeft: {
    paddingLeft: 40,
  },
});
