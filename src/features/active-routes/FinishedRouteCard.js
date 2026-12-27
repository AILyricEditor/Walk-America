import { StyleSheet, Text, View } from 'react-native';

import { Badge, Card, ProgressBar } from '../../components';
import { useResponsiveThemedStyles, useTheme } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';
import { formatDistanceMiles } from '../route-planner/routeFormatting';
import { ACTIVE_ROUTE_STATUS } from './activeRouteMapping';
import { formatJourneyDate, getFinalProgress } from './journeyFormatting';

export function FinishedRouteCard({ journey }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const startedLabel = formatJourneyDate(journey.startedAt);
  const finishedLabel = formatJourneyDate(journey.completedAt);
  const finalProgress = getFinalProgress(journey);
  const isCompleted = journey.status === ACTIVE_ROUTE_STATUS.COMPLETED;

  return (
    <Card style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleWrap}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {journey.name}
          </Text>
          <Text style={textStyles.caption} numberOfLines={2}>
            {journey.startingLocation?.name ?? 'Unknown start'} →{' '}
            {journey.destinationLocation?.name ?? 'Unknown destination'}
          </Text>
        </View>
        <Badge
          label={journey.statusLabel}
          tone={isCompleted ? 'success' : 'warning'}
          dot
        />
      </View>

      <View style={styles.dateGrid}>
        <View style={styles.dateItem}>
          <Text style={textStyles.caption}>Started</Text>
          <Text style={styles.dateValue}>{startedLabel ?? 'Unknown'}</Text>
        </View>
        <View style={styles.dateItem}>
          <Text style={textStyles.caption}>Finished</Text>
          <Text style={styles.dateValue}>{finishedLabel ?? 'Unknown'}</Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <Badge
          label={formatDistanceMiles(journey.route.distanceMiles)}
          tone="neutral"
        />
      </View>

      <View style={styles.finalBlock}>
        <View style={styles.finalHeader}>
          <Text style={textStyles.label}>Final progress</Text>
          {finalProgress ? (
            <Badge
              label={`${Math.min(
                Math.floor(finalProgress.progress * 100),
                100,
              )}%`}
              tone="primary"
            />
          ) : null}
        </View>
        {finalProgress ? (
          <>
            <ProgressBar
              value={finalProgress.progress}
              accessibilityLabel="Final journey progress"
              height={6}
            />
            <View style={styles.finalStats}>
              <View style={styles.finalStat}>
                <Text style={styles.finalValue}>
                  {formatDistanceMiles(finalProgress.miles)}
                </Text>
                <Text style={textStyles.caption}>Travelled</Text>
              </View>
              <View style={styles.finalStat}>
                <Text style={styles.finalValue}>
                  {Math.min(Math.floor(finalProgress.progress * 100), 100)}%
                </Text>
                <Text style={textStyles.caption}>Complete</Text>
              </View>
            </View>
            <Text style={textStyles.caption}>
              of {formatDistanceMiles(journey.route.distanceMiles)} route
            </Text>
          </>
        ) : (
          <Text style={textStyles.caption}>
            No final distance was recorded for this journey.
          </Text>
        )}
      </View>
    </Card>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    card: {
      flexGrow: 1,
      minWidth: 0,
      gap: spacing.sm,
    },
    cardHeader: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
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
    dateGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.md,
    },
    dateItem: {
      flex: 1,
      minWidth: 110,
      gap: 2,
    },
    dateValue: {
      fontSize: responsive.font(fontSizes.sm),
      fontWeight: fontWeights.medium,
      color: colors.text,
    },
    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    finalBlock: {
      gap: spacing.xs,
      paddingTop: spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.divider,
    },
    finalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    finalStats: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.md,
    },
    finalStat: {
      flexGrow: 1,
      flexBasis: 90,
      gap: 2,
    },
    finalValue: {
      fontSize: responsive.font(fontSizes.md),
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
  });
