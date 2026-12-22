import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { useTheme } from '../providers/ThemeProvider';

/** Text input with label, hint, error state, and themed inset styling. */
export function Input({
  label,
  hint,
  error,
  style,
  containerStyle,
  onFocus,
  onBlur,
  ...props
}) {
  const { theme } = useTheme();
  const { colors, inputs, textStyles } = theme;
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? <Text style={textStyles.label}>{label}</Text> : null}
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
          focused && inputs.focused,
          error && inputs.error,
          style,
        ]}
      />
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
});
