import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, EmptyState, LoadingState } from '../../components';
import { useTheme, useResponsiveThemedStyles } from '../../providers/ThemeProvider';
import { spacing } from '../../theme';
import { WALKING_STATUS } from '../health/useWalkingStats';
import { openHealthConnectSettings } from '../health';
import { CurrentRouteCard } from './CurrentRouteCard';
import { useRenameActiveRoute } from './useActiveRoutes';
import { useAutoCompleteJourneys } from './useAutoCompleteJourneys';
import { useJourneyProgress } from './useJourneyProgress';

/**
 * Current Routes list plus per-journey Health Connect progress. Progress is
 * memory-only; this section never writes step totals to Supabase.
 */
export function CurrentRoutesSection({
  userId,
  journeys = [],
  isLoading = false,
  isError = false,
  error = null,
  onRetry,
  onGiveUp,
  onOpenDetails,
  onOpenMap,
}) {
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const progressEnabled = Boolean(userId) && journeys.length > 0;
  const progress = useJourneyProgress(journeys, { enabled: progressEnabled });
  const completion = useAutoCompleteJourneys({
    userId,
    journeys,
    progressById: progress.progressById,
    enabled: progressEnabled,
  });
  const renameMutation = useRenameActiveRoute(userId);

  if (isLoading) {
    return <LoadingState message="Loading current routes…" />;
  }

  if (isError) {
    return (
      <Card style={styles.stateCard}>
        <Text style={textStyles.subheading}>Couldn’t load current routes</Text>
        <Text style={textStyles.bodyMuted}>{error?.message}</Text>
        <Button
          variant="secondary"
          label="Try again"
          icon="refresh"
          onPress={onRetry}
          style={styles.stateAction}
        />
      </Card>
    );
  }

  if (!journeys.length) {
    return (
      <EmptyState
        icon="walk-outline"
        title="No journeys underway"
        message="Start a route to begin your adventure."
      />
    );
  }

  return (
    <View style={styles.container}>
      {progress.status === WALKING_STATUS.PERMISSION_REQUIRED ? (
        <Card style={styles.stateCard}>
          <Text style={textStyles.subheading}>Connect Health Connect</Text>
          <Text style={textStyles.bodyMuted}>
            Journey progress is calculated from your Health Connect steps.
            Grant step access to track each current route.
          </Text>
          <Button
            label={progress.connecting ? 'Connecting…' : 'Connect Health Connect'}
            icon="link-outline"
            loading={progress.connecting}
            onPress={() => progress.requestPermission()}
            style={styles.stateAction}
          />
          <Button
            variant="secondary"
            label="Open Health Connect settings"
            icon="settings-outline"
            onPress={() => openHealthConnectSettings().catch(() => {})}
            style={styles.stateAction}
          />
          {progress.connectError ? (
            <Text style={[textStyles.caption, styles.errorText]}>
              {progress.connectError}
            </Text>
          ) : null}
        </Card>
      ) : null}

      {progress.status === WALKING_STATUS.UNAVAILABLE ? (
        <Card style={styles.stateCard}>
          <Text style={textStyles.subheading}>Health Connect unavailable</Text>
          <Text style={textStyles.bodyMuted}>
            {progress.message ??
              'Health Connect is not available on this device, so route progress cannot be read.'}
          </Text>
          <Button
            variant="secondary"
            label="Try again"
            icon="refresh"
            onPress={() => progress.refresh()}
            style={styles.stateAction}
          />
        </Card>
      ) : null}

      {progress.status === WALKING_STATUS.CHECKING ? (
        <Text style={textStyles.caption}>Checking Health Connect…</Text>
      ) : null}

      {progress.hasReadError ? (
        <Card style={styles.stateCard}>
          <Text style={textStyles.subheading}>
            Couldn’t read some step ranges
          </Text>
          <Text style={textStyles.bodyMuted}>
            Health Connect returned an error for one or more routes. Missing
            data is never replaced with zero.
          </Text>
          <Button
            variant="secondary"
            label="Try again"
            icon="refresh"
            onPress={() => progress.refresh()}
            style={styles.stateAction}
          />
        </Card>
      ) : null}

      {completion.error ? (
        <Text style={[textStyles.caption, styles.errorText]}>
          Couldn’t complete a route automatically: {completion.error.message}
        </Text>
      ) : null}

      {renameMutation.isError ? (
        <Text style={[textStyles.caption, styles.errorText]}>
          {renameMutation.error.message}
        </Text>
      ) : null}

      <View style={styles.list}>
        {journeys.map((journey) => (
          <CurrentRouteCard
            key={journey.id}
            journey={journey}
            progressState={progress.progressById[journey.id]}
            onGiveUp={() => onGiveUp(journey)}
            onOpenDetails={() => onOpenDetails(journey)}
            onOpenMap={
              onOpenMap ? () => onOpenMap(journey) : undefined
            }
            onRename={(id, name) => renameMutation.mutateAsync({ id, name })}
          />
        ))}
      </View>
    </View>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    container: {
      gap: spacing.md,
    },
    list: {
      flexDirection: responsive.isTabletUp ? 'row' : 'column',
      flexWrap: 'wrap',
      // Cards keep their own height; an expanded card never stretches its row.
      alignItems: 'flex-start',
      gap: spacing.md,
    },
    stateCard: {
      gap: spacing.sm,
      alignItems: 'flex-start',
    },
    stateAction: {
      marginTop: spacing.xs,
    },
    errorText: {
      color: colors.error,
    },
  });
