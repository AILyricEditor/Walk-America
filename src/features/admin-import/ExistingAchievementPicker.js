import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppBottomSheet, Button, Card, Input, LoadingState } from '../../components';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, radii, spacing } from '../../theme';
import { fetchAchievements } from './achievementsApi';
import { triggerSummary } from './achievementValidation';

/**
 * Searchable picker for existing achievement definitions. Selecting one
 * associates it with the current route (and optionally landmark) without
 * creating a duplicate definition.
 */
function PickerAchievementRow({ achievement, onSelect }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const [thumbSize, setThumbSize] = useState(52);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Use ${achievement.name}`}
      onPress={() => onSelect(achievement)}
      style={({ pressed }) => [
        styles.row,
        pressed && styles.rowPressed,
      ]}
    >
      {achievement.imageUrl ? (
        <Image
          source={{ uri: achievement.imageUrl }}
          style={[styles.thumb, { width: thumbSize, height: thumbSize }]}
          resizeMode="cover"
        />
      ) : (
        <View style={[styles.thumb, styles.thumbPlaceholder, { width: thumbSize, height: thumbSize }]}>
          <Ionicons name="trophy-outline" size={20} color={colors.primary} />
        </View>
      )}
      <View
        style={styles.rowText}
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h > 0 && h !== thumbSize) setThumbSize(h);
        }}
      >
        <Text style={textStyles.body} numberOfLines={1}>
          {achievement.name}
        </Text>
        <Text style={textStyles.caption} numberOfLines={1}>
          {triggerSummary(achievement, achievement.landmarkName)}
        </Text>
      </View>
      <View style={styles.expChip}>
        <Ionicons name="flash" size={10} color={colors.success || '#22C55E'} />
        <Text style={styles.expChipLabel}>{achievement.expReward ?? 0}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export function ExistingAchievementPicker({ open, onClose, onSelect, onCreate }) {
  const { theme } = useTheme();
  const { textStyles, colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const [search, setSearch] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const results = await fetchAchievements(search);
        if (!cancelled) {
          setItems(results);
        }
      } catch (fetchError) {
        if (!cancelled) {
          setError(fetchError.message);
          setItems([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, search ? 300 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, search]);

  return (
    <AppBottomSheet
      open={open}
      onClose={onClose}
      scrollable
      title="Add an achievement"
    >
      <View style={styles.block}>
        <Input
          label="Search achievements"
          placeholder="Search by name..."
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
        />
        {loading ? (
          <LoadingState message="Loading achievements..." />
        ) : error ? (
          <Card style={styles.stateCard}>
            <Text style={[textStyles.caption, styles.errorText]}>{error}</Text>
          </Card>
        ) : !items.length ? (
          <Card style={styles.stateCard}>
            <Text style={textStyles.bodyMuted}>
              {search
                ? `No achievements match "${search}".`
                : 'No achievements in the catalog yet. Create the first one instead.'}
            </Text>
          </Card>
        ) : (
          items.map((achievement) => (
            <PickerAchievementRow
              key={achievement.id}
              achievement={achievement}
              onSelect={onSelect}
            />
          ))
        )}
        {onCreate ? (
          <Button
            variant="primary"
            label="Create achievement"
            icon="trophy-outline"
            onPress={onCreate}
          />
        ) : null}
      </View>
    </AppBottomSheet>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    block: {
      gap: spacing.md,
      paddingBottom: spacing.lg,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    headerText: {
      flex: 1,
      minWidth: 0,
      gap: spacing.xs,
    },
    closeButton: {
      padding: spacing.xs,
    },
    stateCard: {
      gap: spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.md,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    rowPressed: {
      borderColor: colors.primary,
      backgroundColor: colors.surfaceInset,
    },
    expChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: radii.pill,
      backgroundColor: colors.surfaceInset,
      borderWidth: 1,
      borderColor: colors.border,
    },
    expChipLabel: {
      fontSize: 10,
      fontWeight: fontWeights.semibold,
      color: colors.success || '#22C55E',
    },
    thumb: {
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    thumbPlaceholder: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    errorText: {
      color: colors.error,
    },
    pressed: {
      opacity: 0.85,
    },
  });
