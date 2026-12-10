import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../../providers/AuthProvider';
import {
  buttons,
  colors,
  fontSizes,
  fontWeights,
  inputs,
  layout,
  spacing,
  surfaces,
  textStyles,
} from '../../theme';
import { formatDistanceMiles, formatDuration } from '../route-planner/routeFormatting';
import { useDeleteRoute, useRenameRoute, useSavedRoutes } from './useSavedRoutes';

function SavedRouteCard({
  item,
  onOpen,
  onRename,
  onDelete,
  isRenaming,
  isDeleting,
}) {
  const [mode, setMode] = useState(null);
  const [draftName, setDraftName] = useState(item.name);

  const updatedLabel = item.updatedAt
    ? new Date(item.updatedAt).toLocaleDateString()
    : null;

  const submitRename = () => {
    onRename(item.id, draftName);
    setMode(null);
  };

  const submitDelete = () => {
    onDelete(item.id);
    setMode(null);
  };

  return (
    <View style={[surfaces.card, styles.card]}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {item.name}
        </Text>
        {updatedLabel ? (
          <Text style={textStyles.caption}>{updatedLabel}</Text>
        ) : null}
      </View>

      <View style={styles.places}>
        <Text style={styles.place} numberOfLines={1}>
          <Text style={styles.placeKind}>From · </Text>
          {item.startingLocation?.name ?? 'Unknown start'}
        </Text>
        <Text style={styles.place} numberOfLines={1}>
          <Text style={styles.placeKind}>To · </Text>
          {item.destinationLocation?.name ?? 'Unknown destination'}
        </Text>
        {item.waypoints.length > 0 ? (
          <Text style={textStyles.caption}>
            {item.waypoints.length} intermediate {item.waypoints.length === 1 ? 'stop' : 'stops'}
          </Text>
        ) : null}
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.meta}>{formatDistanceMiles(item.route.distanceMiles)}</Text>
        <Text style={styles.metaDivider}>·</Text>
        <Text style={styles.meta}>{formatDuration(item.route.durationSeconds)}</Text>
      </View>

      {mode === 'rename' ? (
        <View style={styles.editBlock}>
          <TextInput
            accessibilityLabel="Route name"
            value={draftName}
            onChangeText={setDraftName}
            placeholder="Route name"
            placeholderTextColor={colors.textMuted}
            style={inputs.base}
            autoFocus
          />
          <View style={styles.editActions}>
            <Pressable
              accessibilityRole="button"
              disabled={isRenaming}
              onPress={submitRename}
              style={styles.textAction}
            >
              {isRenaming ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={styles.actionText}>Save name</Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMode(null);
                setDraftName(item.name);
              }}
              style={styles.textAction}
            >
              <Text style={styles.mutedActionText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {mode === 'delete' ? (
        <View style={styles.editBlock}>
          <Text style={textStyles.caption}>Delete this saved route?</Text>
          <View style={styles.editActions}>
            <Pressable
              accessibilityRole="button"
              disabled={isDeleting}
              onPress={submitDelete}
              style={styles.textAction}
            >
              {isDeleting ? (
                <ActivityIndicator size="small" color={colors.error} />
              ) : (
                <Text style={styles.dangerActionText}>Delete</Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setMode(null)}
              style={styles.textAction}
            >
              <Text style={styles.mutedActionText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={() => onOpen(item.id)}
        style={({ pressed }) => [
          buttons.base,
          buttons.primary,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name="open-outline" size={18} color={colors.textInverse} />
        <Text style={buttons.label}>Open route</Text>
      </Pressable>

      <View style={styles.cardActions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setMode(mode === 'rename' ? null : 'rename')}
          style={styles.textAction}
        >
          <Ionicons name="create-outline" size={16} color={colors.primary} />
          <Text style={styles.actionText}>Rename</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setMode(mode === 'delete' ? null : 'delete')}
          style={styles.textAction}
        >
          <Ionicons name="trash-outline" size={16} color={colors.error} />
          <Text style={styles.dangerActionText}>Delete</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function SavedRoutesScreen() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading, isConfigured } = useAuth();
  const routesQuery = useSavedRoutes(user?.id);
  const renameMutation = useRenameRoute(user?.id);
  const deleteMutation = useDeleteRoute(user?.id);

  const openRoute = (id) => {
    router.push({ pathname: '/route-planner', params: { routeId: id } });
  };

  const renderContent = () => {
    if (isAuthLoading) {
      return (
        <View style={styles.stateBlock}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={textStyles.bodyMuted}>Loading your account…</Text>
        </View>
      );
    }

    if (!isConfigured) {
      return (
        <View style={[surfaces.card, styles.stateCard]}>
          <Ionicons name="cloud-offline-outline" size={24} color={colors.textMuted} />
          <Text style={textStyles.subheading}>Supabase is not configured</Text>
          <Text style={textStyles.bodyMuted}>
            Add the public Supabase URL and publishable key to the app environment to
            use saved routes.
          </Text>
        </View>
      );
    }

    if (!user) {
      return (
        <View style={[surfaces.card, styles.stateCard]}>
          <Ionicons name="person-circle-outline" size={24} color={colors.textMuted} />
          <Text style={textStyles.subheading}>Sign in required</Text>
          <Text style={textStyles.bodyMuted}>
            Sign in to save and manage your walking routes.
          </Text>
        </View>
      );
    }

    if (routesQuery.isLoading) {
      return (
        <View style={styles.stateBlock}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={textStyles.bodyMuted}>Loading saved routes…</Text>
        </View>
      );
    }

    if (routesQuery.isError) {
      return (
        <View style={[surfaces.card, styles.stateCard]}>
          <Ionicons name="alert-circle-outline" size={24} color={colors.error} />
          <Text style={textStyles.subheading}>Couldn’t load saved routes</Text>
          <Text style={textStyles.bodyMuted}>{routesQuery.error.message}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => routesQuery.refetch()}
            style={[buttons.base, buttons.outline]}
          >
            <Text style={buttons.outlineLabel}>Try again</Text>
          </Pressable>
        </View>
      );
    }

    if (!routesQuery.data?.length) {
      return (
        <View style={[surfaces.card, styles.stateCard]}>
          <Ionicons name="trail-sign-outline" size={24} color={colors.textMuted} />
          <Text style={textStyles.subheading}>No saved routes yet</Text>
          <Text style={textStyles.bodyMuted}>
            Plan a walking route, then save it from the Route Planner.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/route-planner')}
            style={[buttons.base, buttons.primary]}
          >
            <Text style={buttons.label}>Plan a route</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={styles.list}>
        {routesQuery.data.map((item) => (
          <SavedRouteCard
            key={item.id}
            item={item}
            onOpen={openRoute}
            onRename={(id, name) => renameMutation.mutate({ id, name })}
            onDelete={(id) => deleteMutation.mutate(id)}
            isRenaming={renameMutation.isPending}
            isDeleting={deleteMutation.isPending}
          />
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView style={layout.screen} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={textStyles.title}>Saved Routes</Text>
          <Text style={textStyles.bodyMuted}>Reopen a journey without recalculating it.</Text>
        </View>
      </View>

      {renameMutation.isError ? (
        <Text style={[textStyles.caption, styles.errorText]}>
          {renameMutation.error.message}
        </Text>
      ) : null}
      {deleteMutation.isError ? (
        <Text style={[textStyles.caption, styles.errorText]}>
          {deleteMutation.error.message}
        </Text>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {renderContent()}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  content: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  list: {
    gap: spacing.md,
  },
  stateBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  stateCard: {
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  card: {
    gap: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardTitle: {
    flex: 1,
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.bold,
    color: colors.text,
  },
  places: {
    gap: 2,
  },
  place: {
    fontSize: fontSizes.sm,
    color: colors.text,
  },
  placeKind: {
    color: colors.textMuted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  meta: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  metaDivider: {
    color: colors.textMuted,
  },
  editBlock: {
    gap: spacing.xs,
  },
  editActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  cardActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  textAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  actionText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.primary,
  },
  mutedActionText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.textMuted,
  },
  dangerActionText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.error,
  },
  pressed: {
    opacity: 0.85,
  },
  errorText: {
    color: colors.error,
    paddingHorizontal: spacing.md,
  },
});
