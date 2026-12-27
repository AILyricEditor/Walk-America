import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { FloatingInput } from '@/components/ui/floating-input';

import { useTheme, useResponsiveThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { useLocationSearch } from './useLocationSearch';

const DEBOUNCE_MS = 400;
const BLUR_DELAY_MS = 250;
const MIN_QUERY_LENGTH = 3;

function useDebouncedValue(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

export function LocationSearchField({
  label,
  placeholder,
  accessibilityLabel,
  value,
  onChange,
  disabled = false,
}) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const [query, setQuery] = useState(value ? value.name : '');
  const [isFocused, setIsFocused] = useState(false);
  const blurTimer = useRef(null);
  const debouncedQuery = useDebouncedValue(query, DEBOUNCE_MS);
  const search = useLocationSearch(value ? '' : debouncedQuery, {
    enabled: isFocused && !value,
  });
  const results = search.data ?? [];

  useEffect(() => {
    if (value) {
      setQuery(value.name);
    }
  }, [value]);

  useEffect(
    () => () => {
      if (blurTimer.current) {
        clearTimeout(blurTimer.current);
      }
    },
    [],
  );

  const handleFocus = () => {
    if (disabled) {
      return;
    }
    if (blurTimer.current) {
      clearTimeout(blurTimer.current);
    }
    setIsFocused(true);
  };

  const handleBlur = () => {
    blurTimer.current = setTimeout(() => setIsFocused(false), BLUR_DELAY_MS);
  };

  const handleChangeText = (text) => {
    setQuery(text);
    if (value) {
      onChange(null);
    }
  };

  const handleClear = () => {
    setQuery('');
    onChange(null);
  };

  const handleSelect = (result) => {
    if (blurTimer.current) {
      clearTimeout(blurTimer.current);
    }
    setQuery(result.name);
    onChange(result);
    setIsFocused(false);
    Keyboard.dismiss();
  };

  const showDropdown =
    !disabled && isFocused && !value && debouncedQuery.trim().length >= MIN_QUERY_LENGTH;

  return (
    <View style={[styles.field, isFocused && styles.fieldFocused]}>
      <View>
        <FloatingInput
          floatingLabel={false}
          label={label}
          placeholder={placeholder}
          accessibilityLabel={accessibilityLabel}
          value={query}
          onChangeText={handleChangeText}
          onFocus={handleFocus}
          onBlur={handleBlur}
          editable={!disabled}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="search"
          right={
            <View style={styles.inputIcons}>
              {value ? (
                <Ionicons
                  name="checkmark-circle"
                  size={18}
                  color={colors.success}
                />
              ) : null}
              {query.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Clear ${label.toLowerCase()}`}
                  onPress={handleClear}
                  disabled={disabled}
                  hitSlop={8}
                >
                  <Ionicons
                    name="close-circle"
                    size={18}
                    color={colors.textMuted}
                  />
                </Pressable>
              ) : null}
            </View>
          }
        />

        {showDropdown ? (
          <View style={styles.dropdown}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
              style={styles.results}
            >
              {search.isLoading ? (
                <View style={styles.stateRow}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={textStyles.caption}>Searching…</Text>
                </View>
              ) : null}

              {search.isError ? (
                <Text style={[textStyles.caption, styles.errorText]}>
                  {search.error.message}
                </Text>
              ) : null}

              {search.isSuccess && results.length === 0 ? (
                <Text style={[textStyles.caption, styles.stateText]}>
                  No matching places found.
                </Text>
              ) : null}

              {results.map((result) => (
                <Pressable
                  key={result.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${result.name}`}
                  onPress={() => handleSelect(result)}
                  style={({ pressed }) => [
                    styles.result,
                    pressed && styles.resultPressed,
                  ]}
                >
                  <Text style={styles.resultName} numberOfLines={2}>
                    {result.name}
                  </Text>
                  {result.description ? (
                    <Text style={textStyles.caption} numberOfLines={2}>
                      {result.description}
                    </Text>
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>

            <Text style={[textStyles.caption, styles.attribution]}>
              Search by Photon · © OpenStreetMap contributors
            </Text>
          </View>
        ) : null}
      </View>

      {value?.description ? (
        <Text style={textStyles.caption}>{value.description}</Text>
      ) : null}
    </View>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    field: {
      gap: spacing.xs,
    },
  fieldFocused: {
    zIndex: 20,
  },
  inputIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: spacing.xs,
    overflow: 'hidden',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    zIndex: 20,
  },
  results: {
    maxHeight: responsive.isLandscape ? 180 : 240,
  },
  stateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
  },
  stateText: {
    padding: spacing.md,
  },
  errorText: {
    padding: spacing.md,
    color: colors.error,
  },
  result: {
    minHeight: responsive.touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  resultPressed: {
    backgroundColor: colors.surfaceInset,
  },
  resultName: {
    fontSize: responsive.font(fontSizes.sm),
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  attribution: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    backgroundColor: colors.surfaceInset,
  },
});
