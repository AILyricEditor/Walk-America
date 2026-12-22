import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { inputWebReset } from '../theme';
import FloatingInput from './FloatingInput';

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
 * Password field built on FloatingInput, with a visibility toggle, optional
 * live strength rules, and an optional confirmation mode (`confirmOf`).
 *
 * `colors` lets a screen map the field onto the app theme. Every key is
 * optional and falls back to the original palette.
 */
export default function PasswordInput({
  label = 'Password',
  value = '',
  onChangeText,
  requirements = false,
  showStrength = true,
  confirmOf,
  error = false,
  colors: colorOverrides,
  editable = true,
  autoComplete,
  textContentType,
  returnKeyType,
  onSubmitEditing,
}) {
  const palette = { ...COLORS, ...colorOverrides };
  const hasError = Boolean(error);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }

    const styleId = 'walk-america-password-reveal-reset';

    if (document.getElementById(styleId)) {
      return;
    }

    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      input[type="password"]::-ms-reveal,
      input[type="password"]::-ms-clear {
        display: none;
      }
    `;
    document.head.appendChild(style);
  }, []);

  const rules = [
    { label: 'At least 8 characters', valid: value.length >= 8 },
  ];

  // Complexity still informs the strength meter, but only length is required.
  const strength = [
    value.length >= 8,
    value.length >= 12,
    /[A-Z]/.test(value) && /[a-z]/.test(value),
    /\d/.test(value),
    /[^A-Za-z0-9]/.test(value),
  ].filter(Boolean).length;

  const strengthLabel = [
    'Very weak',
    'Weak',
    'Fair',
    'Good',
    'Strong',
    'Excellent',
  ][strength];

  const confirming = confirmOf !== undefined;
  const matches = confirming && value.length > 0 && value === confirmOf;

  return (
    <View style={styles.fieldContainer}>
      <FloatingInput
        label={label}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
        editable={editable}
        autoComplete={autoComplete}
        textContentType={textContentType}
        returnKeyType={returnKeyType}
        onSubmitEditing={onSubmitEditing}
        error={
          hasError
            ? typeof error === 'string'
              ? error
              : 'Check this field.'
            : undefined
        }
        colors={palette}
        rightElement={
          <Pressable
            onPress={() => setVisible(!visible)}
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Hide password' : 'Show password'}
            hitSlop={10}
            style={inputWebReset}
          >
            <Ionicons
              name={visible ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={hasError ? palette.error : palette.accent}
            />
          </Pressable>
        }
      />

      {requirements && (showStrength || !hasError) && (
        <View style={styles.requirementsContainer}>
          {showStrength ? (
            <>
              <View style={styles.strengthBars}>
                {rules.map((rule, index) => (
                  <View
                    key={rule.label}
                    style={[
                      styles.strengthBar,
                      {
                        backgroundColor:
                          index < strength
                            ? palette.success
                            : palette.border,
                      },
                    ]}
                  />
                ))}
              </View>

              <Text style={[styles.helperText, { color: palette.muted }]}>
                Password strength: {strengthLabel}
              </Text>
            </>
          ) : null}

          {!hasError &&
            rules.map(rule => (
              <Text
                key={rule.label}
                style={{
                  fontSize: 12,
                  color: rule.valid ? palette.success : palette.muted,
                }}
              >
                {rule.valid ? '✓' : '○'} {rule.label}
              </Text>
            ))}
        </View>
      )}

      {confirming && value.length > 0 && !hasError &&
        (matches ? (
          <Text style={{ color: palette.success, fontSize: 12 }}>
            Passwords match
          </Text>
        ) : (
          <View style={styles.errorRow}>
            <Ionicons
              name="alert-circle"
              size={14}
              color={palette.error}
            />
            <Text style={[styles.errorText, { color: palette.error }]}>
              Passwords do not match
            </Text>
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fieldContainer: {
    gap: 7,
    width: '100%',
  },

  helperText: {
    fontSize: 12,
  },

  requirementsContainer: {
    gap: 4,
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

  strengthBars: {
    flexDirection: 'row',
    gap: 5,
    marginBottom: 2,
  },

  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 4,
  },
});
