import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { inputWebReset } from '../theme';
import { useResponsive } from '../responsive';

const COLORS = {
  accent: '#5B9BFF',
  foreground: '#F5F7FA',
  muted: '#9299A5',
  border: '#343B46',
  card: '#202630',
  error: '#F16B70',
  success: '#65C995',
};

/**
 * Text input with an animated floating label, validation states, helper text,
 * and an optional clear action.
 *
 * `colors` lets a screen map the field onto the app theme. Every key is
 * optional and falls back to the original palette.
 */
export default function FloatingInput({
  label,
  value = '',
  onChangeText,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  autoCorrect = true,
  error,
  success,
  helper,
  clearable = false,
  maxLength,
  editable = true,
  multiline = false,
  secureTextEntry = false,
  autoComplete,
  textContentType,
  returnKeyType,
  onSubmitEditing,
  autoFocus = false,
  inputRef,
  rightElement,
  accessibilityLabel,
  colors: colorOverrides,
}) {
  const palette = { ...COLORS, ...colorOverrides };
  const responsive = useResponsive();
  const horizontalPadding = responsive.isCompact ? 12 : 14;
  const [focused, setFocused] = useState(false);

  const animation = useRef(
    new Animated.Value(value ? 1 : 0)
  ).current;

  useEffect(() => {
    Animated.timing(animation, {
      toValue: focused || value ? 1 : 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  }, [focused, value, animation]);

  const labelTop = animation.interpolate({
    inputRange: [0, 1],
    outputRange: [17, 5],
  });

  const labelSize = animation.interpolate({
    inputRange: [0, 1],
    outputRange: [responsive.font(15), responsive.font(11)],
  });

  const borderColor = error
    ? palette.error
    : success
      ? palette.success
      : focused
        ? palette.accent
        : palette.border;

  return (
    <View style={styles.fieldContainer}>
      <View
        style={[
          styles.floatingContainer,
          {
            borderColor,
            backgroundColor: palette.card,
            minHeight: multiline ? 100 : responsive.touchTarget + 10,
            paddingHorizontal: horizontalPadding,
          },
        ]}
      >
        <Animated.Text
          pointerEvents="none"
          maxFontSizeMultiplier={1.5}
          style={[
            styles.floatingLabel,
            {
              left: horizontalPadding,
              top: labelTop,
              fontSize: labelSize,
              color: error
                ? palette.error
                : focused
                  ? palette.accent
                  : palette.muted,
            },
          ]}
        >
          {label}
        </Animated.Text>

        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          accessibilityLabel={accessibilityLabel ?? label}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          autoComplete={autoComplete}
          textContentType={textContentType}
          secureTextEntry={secureTextEntry}
          maxLength={maxLength}
          editable={editable}
          multiline={multiline}
          autoFocus={autoFocus}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          underlineColorAndroid="transparent"
          selectionColor={palette.accent}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.floatingInput,
            {
              color: palette.foreground,
              fontSize: responsive.font(15),
              minHeight: responsive.touchTarget,
              paddingTop: 22,
              textAlignVertical: multiline ? 'top' : 'center',
            },
          ]}
        />

        {clearable && value.length > 0 && (
          <Pressable
            onPress={() => onChangeText('')}
            hitSlop={10}
            accessibilityLabel={`Clear ${label}`}
            style={inputWebReset}
          >
            <Text style={[styles.visibilityText, { color: palette.accent }]}>
              Clear
            </Text>
          </Pressable>
        )}

        {rightElement ? (
          <View style={styles.accessory}>{rightElement}</View>
        ) : null}
      </View>

      {!!error && (
        <View style={styles.errorRow}>
          <Ionicons
            name="alert-circle"
            size={14}
            color={palette.error}
          />
          <Text style={[styles.errorText, { color: palette.error }]}>
            {error}
          </Text>
        </View>
      )}

      {!error && !!success && (
        <Text style={[styles.successText, { color: palette.success }]}>
          {success}
        </Text>
      )}

      {!error && !success && !!helper && (
        <Text style={[styles.helperText, { color: palette.muted }]}>
          {helper}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fieldContainer: {
    gap: 7,
    width: '100%',
  },

  floatingContainer: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
  },

  floatingLabel: {
    position: 'absolute',
    left: 14,
    zIndex: 1,
  },

  floatingInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    minHeight: 56,
    paddingBottom: 8,
    backgroundColor: 'transparent',
    ...inputWebReset,
  },

  accessory: {
    flexShrink: 0,
    paddingLeft: 8,
  },

  visibilityText: {
    fontSize: 13,
    fontWeight: '600',
    paddingLeft: 8,
  },

  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  errorText: {
    flex: 1,
    fontSize: 12,
  },

  successText: {
    fontSize: 12,
  },

  helperText: {
    fontSize: 12,
  },
});
