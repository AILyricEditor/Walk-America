import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Button, Card, LoadingState, Screen } from '../../components';
import { ErrorText } from '../../components/ErrorText';
import { Tabs } from '../../components/ui/tabs';
import { useSectionBack } from '../../hooks/useSectionBack';
import { useResponsiveThemedStyles, useTheme } from '../../providers/ThemeProvider';
import { fontWeights, radii, spacing } from '../../theme';
import { AdminOnlyGate } from './AdminOnlyGate';
import { useAdminRouteDraft } from './AdminRouteDraftContext';
import { fetchAchievementDrafts, fetchAchievements } from './achievementsApi';
import { TRIGGER_TYPES } from './achievementValidation';

const TRIGGER_LABELS = {
  [TRIGGER_TYPES.REACH_LANDMARK]: 'Reach a landmark',
  [TRIGGER_TYPES.STEPS_REACHED]: 'Steps reached',
  [TRIGGER_TYPES.MILEAGE_REACHED]: 'Mileage reached',
  [TRIGGER_TYPES.ACHIEVEMENTS_EARNED]: 'Achievements earned',
  [TRIGGER_TYPES.GOAL_MET]: 'Goal met',
};

function triggerSummary(item) {
  if (!item.triggerType) return 'No trigger';
  const label = TRIGGER_LABELS[item.triggerType] || 'Trigger';
  if (item.triggerType === TRIGGER_TYPES.REACH_LANDMARK) {
    return item.landmarkName ? `Reach "${item.landmarkName}"` : label;
  }
  if (item.triggerAmount == null || item.triggerAmount === '') return label;
  return `${label}: ${item.triggerAmount}`;
}

function AchievementListItem({ item, draft, onPress }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const imageUri = item.imageUrl || item.image?.uri || item.image?.url || null;
  const [thumbSize, setThumbSize] = useState(52);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${item.name || 'achievement'}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.thumb, { width: thumbSize, height: thumbSize }]}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.thumbImage} resizeMode="cover" />
        ) : (
          <View style={styles.thumbPlaceholder}>
            <Ionicons name="trophy-outline" size={22} color={colors.primary} />
          </View>
        )}
      </View>
      <View
        style={styles.rowBody}
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h > 0 && h !== thumbSize) setThumbSize(h);
        }}
      >
        <Text style={[textStyles.subheading, styles.rowTitle]} numberOfLines={1}>
          {item.name || 'Untitled achievement'}
        </Text>
        <Text style={[textStyles.caption, { color: colors.textMuted }]} numberOfLines={1}>
          {triggerSummary(item)}
        </Text>
      </View>
      <View style={styles.expPill}>
        <Ionicons name="flash" size={10} color={colors.success || '#22C55E'} />
        <Text style={styles.expPillText}>{item.expReward ?? 0}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

function AchievementList({ items, draft, emptyTitle, emptyBody, onItemPress }) {
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  if (!items.length) {
    return (
      <View style={styles.emptyState}>
        <Ionicons name="trophy-outline" size={28} color={theme.colors.textMuted} />
        <Text style={[textStyles.subheading, { textAlign: 'center' }]}>{emptyTitle}</Text>
        <Text style={[textStyles.caption, { textAlign: 'center' }]}>{emptyBody}</Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {items.map((item, index) => (
        <View key={item.id || `item-${index}`}>
          {index > 0 ? <View style={styles.divider} /> : null}
          <AchievementListItem item={item} draft={draft} onPress={() => onItemPress?.(item)} />
        </View>
      ))}
    </View>
  );
}

export function AchievementsScreen() {
  const router = useRouter();
  const goBack = useSectionBack();
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const { draft } = useAdminRouteDraft();

  const [published, setPublished] = useState([]);
  const [savedDrafts, setSavedDrafts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [items, drafts] = await Promise.all([
        fetchAchievements(''),
        fetchAchievementDrafts(),
      ]);
      setPublished(items);
      setSavedDrafts(drafts);
    } catch (e) {
      setError(e?.message || 'Could not load achievements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const routeDrafts = (draft?.achievements ?? []).map((item) => ({
    ...item,
    _draftKind: 'route',
  }));
  const dbDrafts = savedDrafts.map((item) => ({ ...item, _draftKind: 'saved' }));
  const drafts = [...dbDrafts, ...routeDrafts];

  const tabs = useMemo(
    () => [
      {
        value: 'published',
        label: 'Published',
        badge: published.length,
        content: loading ? (
          <LoadingState message="Loading achievements." />
        ) : error ? (
          <View style={[styles.tabContent, styles.tabContentInner]}>
            <ErrorText message={error} />
            <Button size="sm" variant="secondary" label="Try again" onPress={load} />
          </View>
        ) : (
          <ScrollView
            style={styles.tabContent}
            contentContainerStyle={styles.tabContentInner}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            <AchievementList
              items={published}
              draft={false}
              emptyTitle="No published achievements"
              emptyBody="Create an achievement to add it to the catalog."
              onItemPress={(item) =>
                router.push({ pathname: '/create-achievement', params: { source: 'standalone', achievementId: item.id } })
              }
            />
          </ScrollView>
        ),
      },
      {
        value: 'drafts',
        label: 'Drafts',
        badge: drafts.length,
        content: loading ? (
          <LoadingState message="Loading drafts." />
        ) : (
          <ScrollView
            style={styles.tabContent}
            contentContainerStyle={styles.tabContentInner}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            <AchievementList
              items={drafts}
              draft
              emptyTitle="No draft achievements"
              emptyBody="Save an in-progress achievement as a draft, or add one to a route import draft."
              onItemPress={(item) =>
                router.push({
                  pathname: '/create-achievement',
                  params:
                    item._draftKind === 'route'
                      ? { source: 'draft', draftAchievementId: item.id }
                      : { source: 'standalone', draftId: item.id },
                })
              }
            />
          </ScrollView>
        ),
      },
    ],
    [published, drafts, loading, error, load, router]
  );

  return (
    <AdminOnlyGate>
      <Screen
        contentContainerStyle={styles.screen}
        header={<AppHeader onBack={goBack} />}
      >
        <View style={styles.headerBlock}>
          <Text style={textStyles.title}>Achievements</Text>
          <Text style={textStyles.bodyMuted}>
            Manage reusable achievements and review drafts.
          </Text>
        </View>

        <Card style={styles.card}>
          <Tabs items={tabs} defaultValue="published" />
        </Card>

        <View style={styles.footer}>
          <Button
            label="Create achievement"
            icon="add"
            onPress={() =>
              router.push({
                pathname: '/create-achievement',
                params: { source: 'standalone' },
              })
            }
          />
        </View>
      </Screen>
    </AdminOnlyGate>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
      paddingBottom: spacing.lg,
      gap: spacing.lg,
    },
    headerBlock: {
      gap: 2,
      marginTop: 0,
    },
    card: {
      gap: spacing.md,
      flex: 1,
      minHeight: 0,
    },
    tabContent: {
      flex: 1,
      minHeight: 360,
    },
    tabContentInner: {
      paddingTop: spacing.md,
      gap: spacing.md,
      paddingBottom: spacing.xs,
      flexGrow: 1,
    },
    list: {
      gap: 0,
      paddingBottom: spacing.xs,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: spacing.xs,
    },
    thumb: {
      borderRadius: radii.md,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'transparent',
    },
    thumbImage: {
      width: '100%',
      height: '100%',
      backgroundColor: 'transparent',
    },
    thumbPlaceholder: {
      flex: 1,
      width: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'transparent',
    },
    rowBody: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    rowTop: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    rowTitle: {
      flex: 1,
      minWidth: 0,
    },
    expPill: {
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
    expPillText: {
      fontSize: 10,
      fontWeight: fontWeights.semibold,
      color: colors.success || '#22C55E',
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.divider,
      marginVertical: spacing.sm,
    },
    emptyState: {
      alignItems: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.lg,
    },
    footer: {
      gap: spacing.md,
      marginTop: 'auto',
    },
    pressed: {
      opacity: 0.84,
    },
  });
