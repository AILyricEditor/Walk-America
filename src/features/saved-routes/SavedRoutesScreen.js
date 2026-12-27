import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FloatingInput } from '@/components/ui/floating-input';
import { StatefulButton } from '../../components/ui/stateful-button';

import {
  AppHeader,
  Badge,
  Button,
  Card,
  ContextMenu,
  EmptyState,
  LoadingState,
  SectionHeading,
} from '../../components';
import { useSectionBack } from '../../hooks/useSectionBack';
import { formatDate } from '../../lib/dateFormat';
import { useAuth } from '../../providers/AuthProvider';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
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
import { formatDistanceMiles } from '../route-planner/routeFormatting';
import { useDeleteRoute, useRenameRoute, useSavedRoutes } from './useSavedRoutes';

// Rename/delete editing for saved routes. It was temporarily disabled; the
// existing editing UI and handlers are enabled again.
const SAVED_ROUTE_EDITING_ENABLED = true;

function SavedRouteCard({
  item,
  onOpen,
  onStart,
  onRename,
  onDelete,
  isDeleting,
  isStarting = false,
  isCurrent = false,
}) {
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const [mode, setMode] = useState(null);
  const [draftName, setDraftName] = useState(item.name);

  const updatedLabel = formatDate(item.updatedAt);

  const submitRename = async () => {
    await onRename(item.id, draftName);
    setMode(null);
  };

  const submitDelete = () => {
    onDelete(item.id);
    setMode(null);
  };

  const header = (
    <>
      <View style={styles.cardTitleWrap}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {item.name}
        </Text>
        <View style={styles.updatedRow}>
          {updatedLabel ? (
            <Text style={textStyles.caption}>Updated {updatedLabel}</Text>
          ) : null}
          <Badge
            label={formatDistanceMiles(item.route.distanceMiles)}
            tone="primary"
          />
        </View>
      </View>
      {item.waypoints.length > 0 ? (
        <Badge
          label={`${item.waypoints.length} ${item.waypoints.length === 1 ? 'stop' : 'stops'}`}
          tone="neutral"
        />
      ) : null}
    </>
  );

  return (
    <Card style={styles.card}>
      <ContextMenu
        title={item.name}
        accessibilityLabel={`${item.name} actions`}
        ellipsis={{ accessibilityLabel: 'Route actions' }}
        groups={[
          [
            {
              key: 'open',
              label: 'Open route',
              icon: 'open-outline',
              onPress: () => onOpen(item.id),
            },
            ...(SAVED_ROUTE_EDITING_ENABLED
              ? [
                  {
                    key: 'rename',
                    label: 'Rename',
                    icon: 'create-outline',
                    onPress: () => {
                      if (mode === 'rename') {
                        setMode(null);
                      } else {
                        setDraftName(item.name);
                        setMode('rename');
                      }
                    },
                  },
                ]
              : []),
          ],
          ...(SAVED_ROUTE_EDITING_ENABLED
            ? [
                [
                  {
                    key: 'delete',
                    label: 'Delete',
                    icon: 'trash-outline',
                    destructive: true,
                    onPress: () =>
                      setMode((current) =>
                        current === 'delete' ? null : 'delete',
                      ),
                  },
                ],
              ]
            : []),
        ]}
        style={styles.cardHeader}
      >
        <View style={styles.cardTitleRow}>{header}</View>
      </ContextMenu>

      {isCurrent ? (
        <View style={styles.metaRow}>
          <Badge label="In progress" tone="primary" dot />
        </View>
      ) : null}

      {SAVED_ROUTE_EDITING_ENABLED && mode === 'rename' ? (
        <View style={styles.editBlock}>
          <FloatingInput
            label="Route name"
            value={draftName}
            onChangeText={setDraftName}
            autoFocus
            maxLength={120}
          />
          <View style={styles.editActions}>
            <StatefulButton
              size="sm"
              loadingText="Saving…"
              successText="Saved"
              errorText="Failed"
              onPress={submitRename}
            >
              Save name
            </StatefulButton>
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

      {SAVED_ROUTE_EDITING_ENABLED && mode === 'delete' ? (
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

      <View style={styles.cardActions}>
        <Button
          variant="secondary"
          label="Open route"
          icon="open-outline"
          onPress={() => onOpen(item.id)}
          style={styles.openRouteAction}
        />

        {typeof onStart === 'function' ? (
          <Button
            label={isCurrent ? 'Already in Current Routes' : 'Start'}
            icon={isCurrent ? 'walk-outline' : 'play-outline'}
            disabled={isCurrent}
            loading={isStarting}
            onPress={() => onStart(item)}
            style={styles.startAction}
          />
        ) : null}
      </View>
    </Card>
  );
}

export function SavedRoutesScreen() {
  const router = useRouter();
  const goBack = useSectionBack();
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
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

  // A route with an active journey already lives in Current Routes, so it is
  // not listed again under Saved Routes.
  const availableSavedRoutes = useMemo(
    () =>
      (routesQuery.data ?? []).filter(
        (item) => !currentSavedRouteIds.has(item.id),
      ),
    [routesQuery.data, currentSavedRouteIds],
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
    router.push({ pathname: '/route-creation', params: { routeId: id } });
  };

  const openJourney = (journey) => {
    router.push({ pathname: '/journey/[id]', params: { id: journey.id } });
  };

  const openJourneyMap = (journey) => {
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

  const renderContent = () => {
    if (isAuthLoading) {
      return <LoadingState message="Loading your account…" />;
    }

    if (!isConfigured) {
      return (
        <Card style={styles.stateCard}>
          <Text style={textStyles.subheading}>Supabase is not configured</Text>
          <Text style={textStyles.bodyMuted}>
            Add the public Supabase URL and publishable key to the app environment to
            use saved routes.
          </Text>
        </Card>
      );
    }

    if (!user) {
      return (
        <EmptyState
          icon="person-circle-outline"
          title="Sign in required"
          message="Sign in to save and manage your walking routes."
          actionLabel="Sign in"
          onAction={() => router.navigate('/profile')}
        />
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

    if (!availableSavedRoutes.length) {
      const hasSavedRoutes = Boolean(routesQuery.data?.length);

      return (
        <EmptyState
          icon="trail-sign-outline"
          title={
            hasSavedRoutes
              ? 'All saved routes are underway'
              : 'No saved routes yet'
          }
          message={
            hasSavedRoutes
              ? 'Current routes are not shown here.'
              : 'Plan a route and save it to see it here.'
          }
          actionLabel="Plan a route"
          onAction={() => router.push('/route-creation')}
        />
      );
    }

    return (
      <View style={styles.list}>
        {availableSavedRoutes.map((item) => (
          <SavedRouteCard
            key={item.id}
            item={item}
            onOpen={openRoute}
            onStart={(route) => startRouteMutation.mutate(route)}
            onRename={(id, name) => renameMutation.mutateAsync({ id, name })}
            onDelete={(id) => deleteMutation.mutate(id)}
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
      <View style={styles.cardGrid}>
        {finishedRoutesQuery.data.map((journey) => (
          <View key={journey.id} style={styles.gridItem}>
            <FinishedRouteCard journey={journey} />
          </View>
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <AppHeader onBack={goBack} style={styles.header} />

        {SAVED_ROUTE_EDITING_ENABLED && renameMutation.isError ? (
          <Text style={[textStyles.caption, styles.errorText]}>
            {renameMutation.error.message}
          </Text>
        ) : null}
        {SAVED_ROUTE_EDITING_ENABLED && deleteMutation.isError ? (
          <Text style={[textStyles.caption, styles.errorText]}>
            {deleteMutation.error.message}
          </Text>
        ) : null}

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
              onOpenMap={openJourneyMap}
            />
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionHeading
            title="Saved Routes"
            description="Current routes do not show up here."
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

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      paddingVertical: responsive.screenVerticalPadding,
    },
    content: {
      width: '100%',
      maxWidth: responsive.contentMaxWidth,
      alignSelf: 'center',
      paddingHorizontal: responsive.gutter,
      paddingBottom: spacing.xxl,
      gap: spacing.md,
    },
    section: {
      gap: spacing.md,
    },
    list: {
      gap: spacing.md,
    },
    cardGrid: {
      flexDirection: responsive.isTabletUp ? 'row' : 'column',
      flexWrap: responsive.isTabletUp ? 'wrap' : 'nowrap',
      gap: spacing.md,
    },
    gridItem: {
      flexGrow: 1,
      flexBasis: responsive.isTabletUp ? '47%' : '100%',
      minWidth: 0,
    },
    stateCard: {
      gap: spacing.sm,
      alignItems: 'flex-start',
    },
    stateAction: {
      marginTop: spacing.xs,
    },
    card: {
      flexGrow: 1,
      minWidth: 0,
      gap: spacing.sm,
      // The action buttons already carry their own height; keep only a small
      // inset instead of the full card padding below them.
      paddingBottom: spacing.xs,
    },
    cardHeader: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    cardTitleRow: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    cardTitleWrap: {
      flex: 1,
      minWidth: 160,
      gap: 2,
    },
    cardTitle: {
      fontSize: responsive.font(fontSizes.lg),
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
    updatedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    cardActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    openRouteAction: {
      flex: 65,
    },
    startAction: {
      flex: 35,
    },
    editBlock: {
      gap: spacing.sm,
      paddingTop: spacing.xs,
    },
    editActions: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    errorText: {
      color: colors.error,
    },
    inlineError: {
      color: colors.error,
    },
    successText: {
      color: colors.success,
    },
  });
