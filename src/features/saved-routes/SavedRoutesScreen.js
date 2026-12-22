import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingState,
  ScreenHeader,
  SectionHeading,
} from '../../components';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';
import { CurrentRoutesSection } from '../active-routes/CurrentRoutesSection';
import { FinishedRouteCard } from '../active-routes/FinishedRouteCard';
import { GiveUpDialog } from '../active-routes/GiveUpDialog';
import {
  useAbandonActiveRoute,
  useCurrentRoutes,
  useFinishedRoutes,
  useStartActiveRoute,
} from '../active-routes/useActiveRoutes';
import { formatDistanceMiles, formatDuration } from '../route-planner/routeFormatting';
import { DEFAULT_SAVED_ROUTE } from './defaultRoute';
import { useDeleteRoute, useRenameRoute, useSavedRoutes } from './useSavedRoutes';

function SavedRouteCard({
  item,
  onOpen,
  onStart,
  onRename,
  onDelete,
  isRenaming,
  isDeleting,
  isStarting = false,
  isCurrent = false,
  isDefault = false,
}) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useThemedStyles(createStyles);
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
    <Card style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleWrap}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.name}
          </Text>
          {updatedLabel ? (
            <Text style={textStyles.caption}>Updated {updatedLabel}</Text>
          ) : null}
        </View>
        {isDefault ? (
          <Badge label="Example route" tone="warning" />
        ) : item.waypoints.length > 0 ? (
          <Badge
            label={`${item.waypoints.length} ${item.waypoints.length === 1 ? 'stop' : 'stops'}`}
            tone="neutral"
          />
        ) : null}
      </View>

      <View style={styles.places}>
        <View style={styles.placeRow}>
          <View style={[styles.placeDot, styles.startDot]} />
          <Text style={styles.place} numberOfLines={1}>
            {item.startingLocation?.name ?? 'Unknown start'}
          </Text>
        </View>
        <View style={styles.placeRow}>
          <View style={[styles.placeDot, styles.endDot]} />
          <Text style={styles.place} numberOfLines={1}>
            {item.destinationLocation?.name ?? 'Unknown destination'}
          </Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <Badge label={formatDistanceMiles(item.route.distanceMiles)} tone="primary" />
        <Badge label={formatDuration(item.route.durationSeconds)} tone="neutral" />
        {isCurrent ? <Badge label="In progress" tone="primary" dot /> : null}
      </View>

      {mode === 'rename' ? (
        <View style={styles.editBlock}>
          <Input
            label="Route name"
            value={draftName}
            onChangeText={setDraftName}
            placeholder="Route name"
            autoFocus
            maxLength={120}
          />
          <View style={styles.editActions}>
            <Button
              size="sm"
              label="Save name"
              loading={isRenaming}
              onPress={submitRename}
            />
            <Button
              size="sm"
              variant="ghost"
              label="Cancel"
              onPress={() => {
                setMode(null);
                setDraftName(item.name);
              }}
            />
          </View>
        </View>
      ) : null}

      {mode === 'delete' ? (
        <View style={styles.editBlock}>
          <Text style={textStyles.caption}>Delete this saved route?</Text>
          <View style={styles.editActions}>
            <Button
              size="sm"
              variant="destructive"
              label="Delete"
              loading={isDeleting}
              onPress={submitDelete}
            />
            <Button
              size="sm"
              variant="ghost"
              label="Cancel"
              onPress={() => setMode(null)}
            />
          </View>
        </View>
      ) : null}

      <Button
        label="Open route"
        icon="open-outline"
        onPress={() => onOpen(item.id)}
      />

      {typeof onStart === 'function' ? (
        <Button
          variant="secondary"
          label={isCurrent ? 'Already in Current Routes' : 'Start route'}
          icon={isCurrent ? 'walk-outline' : 'play-outline'}
          disabled={isCurrent}
          loading={isStarting}
          onPress={() => onStart(item)}
        />
      ) : null}

      <View style={styles.cardActions}>
        {isDefault ? null : (
          <>
            <Button
              variant="ghost"
              size="sm"
              label="Rename"
              icon="create-outline"
              onPress={() => setMode(mode === 'rename' ? null : 'rename')}
            />
            <Button
              variant="ghost"
              size="sm"
              label="Delete"
              icon="trash-outline"
              textStyle={{ color: colors.destructiveText }}
              onPress={() => setMode(mode === 'delete' ? null : 'delete')}
            />
          </>
        )}
      </View>
    </Card>
  );
}

export function SavedRoutesScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useThemedStyles(createStyles);
  const { user, isLoading: isAuthLoading, isConfigured } = useAuth();
  const routesQuery = useSavedRoutes(user?.id);
  const renameMutation = useRenameRoute(user?.id);
  const deleteMutation = useDeleteRoute(user?.id);
  const currentRoutesQuery = useCurrentRoutes(user?.id);
  const finishedRoutesQuery = useFinishedRoutes(user?.id);
  const startRouteMutation = useStartActiveRoute(user?.id);
  const abandonRouteMutation = useAbandonActiveRoute(user?.id);
  const [giveUpJourney, setGiveUpJourney] = useState(null);

  const showJourneySections = Boolean(user) && isConfigured && !isAuthLoading;

  const currentSavedRouteIds = useMemo(
    () =>
      new Set(
        (currentRoutesQuery.data ?? [])
          .map((journey) => journey.savedRouteId)
          .filter(Boolean),
      ),
    [currentRoutesQuery.data],
  );

  // Refresh Current and Finished when this screen regains focus, so a
  // journey completed on another device disappears from Current promptly.
  useFocusEffect(
    useCallback(() => {
      if (!user?.id) {
        return;
      }

      currentRoutesQuery.refetch();
      finishedRoutesQuery.refetch();
    }, [user?.id, currentRoutesQuery.refetch, finishedRoutesQuery.refetch]),
  );

  const openRoute = (id) => {
    router.push({ pathname: '/route-planner', params: { routeId: id } });
  };

  const openJourney = (journey) => {
    router.push({ pathname: '/journey/[id]', params: { id: journey.id } });
  };

  const openGiveUp = (journey) => {
    abandonRouteMutation.reset();
    setGiveUpJourney(journey);
  };

  const closeGiveUp = () => {
    if (abandonRouteMutation.isPending) {
      return;
    }

    setGiveUpJourney(null);
    abandonRouteMutation.reset();
  };

  const confirmGiveUp = () => {
    if (!giveUpJourney) {
      return;
    }

    abandonRouteMutation.mutate(
      {
        id: giveUpJourney.id,
        finalDistanceMeters: giveUpJourney.finalDistanceMeters ?? null,
      },
      { onSuccess: () => setGiveUpJourney(null) },
    );
  };

  // If Health Connect completes the journey while the dialog is open, close it
  // instead of leaving a stale confirmation behind.
  useEffect(() => {
    if (!giveUpJourney || !currentRoutesQuery.isSuccess) {
      return;
    }

    const stillCurrent = currentRoutesQuery.data.some(
      (journey) => journey.id === giveUpJourney.id,
    );

    if (!stillCurrent) {
      setGiveUpJourney(null);
      abandonRouteMutation.reset();
    }
  }, [giveUpJourney, currentRoutesQuery.isSuccess, currentRoutesQuery.data]);

  // Shown whenever there are no saved routes to list, so the screen always
  // offers something to open.
  const defaultRouteCard = (
    <SavedRouteCard
      item={DEFAULT_SAVED_ROUTE}
      isDefault
      onOpen={openRoute}
      onRename={() => {}}
      onDelete={() => {}}
      isRenaming={false}
      isDeleting={false}
    />
  );

  const renderContent = () => {
    if (isAuthLoading) {
      return <LoadingState message="Loading your account…" />;
    }

    if (!isConfigured) {
      return (
        <>
          <Card style={styles.stateCard}>
            <Text style={textStyles.subheading}>Supabase is not configured</Text>
            <Text style={textStyles.bodyMuted}>
              Add the public Supabase URL and publishable key to the app environment to
              use saved routes.
            </Text>
          </Card>
          {defaultRouteCard}
        </>
      );
    }

    if (!user) {
      return (
        <>
          {defaultRouteCard}
          <EmptyState
            icon="person-circle-outline"
            title="Sign in required"
            message="Sign in to save and manage your walking routes."
            actionLabel="Sign in"
            onAction={() => router.navigate('/profile')}
          />
        </>
      );
    }

    if (routesQuery.isLoading) {
      return <LoadingState message="Loading saved routes…" />;
    }

    if (routesQuery.isError) {
      return (
        <Card style={styles.stateCard}>
          <Text style={textStyles.subheading}>Couldn’t load saved routes</Text>
          <Text style={textStyles.bodyMuted}>{routesQuery.error.message}</Text>
          <Button
            variant="secondary"
            label="Try again"
            icon="refresh"
            onPress={() => routesQuery.refetch()}
            style={styles.stateAction}
          />
        </Card>
      );
    }

    if (!routesQuery.data?.length) {
      return (
        <View style={styles.list}>
          <Text style={textStyles.bodyMuted}>
            No saved routes yet. Open the built-in example, or plan a route and save it.
          </Text>
          {defaultRouteCard}
          <Button
            variant="secondary"
            label="Plan a route"
            icon="trail-sign-outline"
            onPress={() => router.push('/route-planner')}
            style={styles.stateAction}
          />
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
            onStart={(route) => startRouteMutation.mutate(route)}
            onRename={(id, name) => renameMutation.mutate({ id, name })}
            onDelete={(id) => deleteMutation.mutate(id)}
            isRenaming={renameMutation.isPending}
            isDeleting={deleteMutation.isPending}
            isStarting={
              startRouteMutation.isPending &&
              startRouteMutation.variables?.id === item.id
            }
            isCurrent={currentSavedRouteIds.has(item.id)}
          />
        ))}
      </View>
    );
  };

  const renderFinishedRoutes = () => {
    if (finishedRoutesQuery.isLoading) {
      return <LoadingState message="Loading finished routes…" />;
    }

    if (finishedRoutesQuery.isError) {
      return (
        <Card style={styles.stateCard}>
          <Text style={textStyles.subheading}>Couldn’t load finished routes</Text>
          <Text style={textStyles.bodyMuted}>
            {finishedRoutesQuery.error.message}
          </Text>
          <Button
            variant="secondary"
            label="Try again"
            icon="refresh"
            onPress={() => finishedRoutesQuery.refetch()}
            style={styles.stateAction}
          />
        </Card>
      );
    }

    if (!finishedRoutesQuery.data?.length) {
      return (
        <EmptyState
          icon="flag-outline"
          title="No finished journeys yet"
          message="Your finished journeys will appear here."
        />
      );
    }

    return (
      <View style={styles.list}>
        {finishedRoutesQuery.data.map((journey) => (
          <FinishedRouteCard key={journey.id} journey={journey} />
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.headerWrap}>
        <ScreenHeader onBack={() => router.back()} />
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
        {showJourneySections ? (
          <View style={styles.section}>
            <SectionHeading
              title="Current Routes"
              description="Journeys in progress."
            />
            <CurrentRoutesSection
              userId={user?.id}
              journeys={currentRoutesQuery.data ?? []}
              isLoading={currentRoutesQuery.isLoading}
              isError={currentRoutesQuery.isError}
              error={currentRoutesQuery.error}
              onRetry={() => currentRoutesQuery.refetch()}
              onGiveUp={openGiveUp}
              onOpenDetails={openJourney}
            />
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionHeading
            title="Saved Routes"
            description="Plan, reopen, or start a route."
          />
          {startRouteMutation.isError ? (
            <Text style={[textStyles.caption, styles.inlineError]}>
              {startRouteMutation.error.message}
            </Text>
          ) : null}
          {startRouteMutation.isSuccess && startRouteMutation.data ? (
            <Text style={[textStyles.caption, styles.successText]}>
              Started “{startRouteMutation.data.name}”. It is now in Current
              Routes.
            </Text>
          ) : null}
          {renderContent()}
        </View>

        {showJourneySections ? (
          <View style={styles.section}>
            <SectionHeading
              title="Finished Routes"
              description="Completed and given-up journeys."
            />
            {renderFinishedRoutes()}
          </View>
        ) : null}
      </ScrollView>

      <GiveUpDialog
        visible={Boolean(giveUpJourney)}
        journey={giveUpJourney}
        isPending={abandonRouteMutation.isPending}
        error={
          abandonRouteMutation.isError
            ? abandonRouteMutation.error.message
            : null
        }
        onCancel={closeGiveUp}
        onConfirm={confirmGiveUp}
      />
    </SafeAreaView>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    headerWrap: {
      padding: spacing.md,
    },
    content: {
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.xxl,
      gap: spacing.md,
    },
    section: {
      gap: spacing.md,
    },
    list: {
      gap: spacing.md,
    },
    stateCard: {
      gap: spacing.sm,
      alignItems: 'flex-start',
    },
    stateAction: {
      marginTop: spacing.xs,
    },
    card: {
      gap: spacing.sm,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    cardTitleWrap: {
      flex: 1,
      gap: 2,
    },
    cardTitle: {
      fontSize: fontSizes.lg,
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
    places: {
      gap: spacing.xs,
    },
    placeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    placeDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    startDot: {
      backgroundColor: colors.primary,
    },
    endDot: {
      backgroundColor: colors.error,
    },
    place: {
      flex: 1,
      fontSize: fontSizes.sm,
      color: colors.text,
    },
    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    editBlock: {
      gap: spacing.sm,
      paddingTop: spacing.xs,
    },
    editActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    cardActions: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    errorText: {
      color: colors.error,
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.xs,
    },
    inlineError: {
      color: colors.error,
    },
    successText: {
      color: colors.success,
    },
  });
