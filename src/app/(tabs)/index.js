import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { ProgressBar } from '../../components/ProgressBar';
import { QuickAction } from '../../components/QuickAction';
import { Screen } from '../../components/Screen';
import { StatCard } from '../../components/StatCard';
import { HealthConnectCard } from '../../features/health/HealthConnectCard';
import {
  colors,
  fontSizes,
  fontWeights,
  radii,
  spacing,
  textStyles,
} from '../../theme';

// Placeholder data - replaced once walking tracking exists.
const JOURNEY = {
  totalMiles: 3400,
  completedMiles: 1240,
  start: 'San Francisco, CA',
  destination: 'New York, NY',
};

const JOURNEY_PERCENT = Math.round((JOURNEY.completedMiles / JOURNEY.totalMiles) * 100);

function formatNumber(value) {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export default function HomeScreen() {
  const router = useRouter();

  return (
    <Screen scrollable contentContainerStyle={styles.dashboard}>
      <View style={styles.header}>
        <Text style={textStyles.overline}>Walk Across America</Text>
        <Text style={textStyles.title}>Welcome back, walker</Text>
        <Text style={[textStyles.bodyMuted, styles.intro]}>
          Every step brings you closer to the other coast. Here is where your journey stands today.
        </Text>
      </View>

      <View style={styles.journeyCard}>
        <View style={styles.journeyHeader}>
          <Text style={styles.journeyEyebrow}>Your journey</Text>
          <View style={styles.sampleBadge}>
            <Text style={styles.sampleBadgeText}>Sample</Text>
          </View>
        </View>

        <Text style={styles.journeyPercent}>{JOURNEY_PERCENT}%</Text>
        <Text style={styles.journeyMiles}>
          {formatNumber(JOURNEY.completedMiles)} of {formatNumber(JOURNEY.totalMiles)} miles
          completed
        </Text>

        <ProgressBar
          value={JOURNEY_PERCENT / 100}
          color={colors.secondary}
          trackColor={colors.primaryDark}
          height={10}
        />

        <View style={styles.route}>
          <View style={styles.routeStop}>
            <Text style={styles.routeLabel}>Start</Text>
            <Text style={styles.routePlace}>{JOURNEY.start}</Text>
          </View>
          <Ionicons name="arrow-forward" size={16} color={colors.primaryLight} />
          <View style={[styles.routeStop, styles.routeStopEnd]}>
            <Text style={styles.routeLabel}>Destination</Text>
            <Text style={styles.routePlace}>{JOURNEY.destination}</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={textStyles.heading}>Walking stats</Text>
        <View style={styles.statGrid}>
          <StatCard icon="navigate-outline" label="Total distance" value="1,240 mi" />
          <StatCard icon="footsteps-outline" label="Total steps" value="2.6M" />
          <StatCard icon="time-outline" label="Walking time" value="412 h" />
          <StatCard
            icon="flame-outline"
            label="Current streak"
            value="12 days"
            accent="secondary"
          />
        </View>
        <Text style={textStyles.caption}>Sample values for preview.</Text>
      </View>

      <View style={styles.section}>
        <Text style={textStyles.heading}>Today</Text>
        <HealthConnectCard />
      </View>

      <View style={styles.section}>
        <Text style={textStyles.heading}>Quick actions</Text>
        <QuickAction
          icon="walk"
          label="Start Walking"
          variant="primary"
          onPress={() => router.navigate('/progress')}
        />
        <View style={styles.actionRow}>
          <QuickAction
            icon="map-outline"
            label="View Map"
            onPress={() => router.navigate('/map')}
            style={styles.action}
          />
          <QuickAction
            icon="stats-chart-outline"
            label="View Progress"
            onPress={() => router.navigate('/progress')}
            style={styles.action}
          />
        </View>
        <QuickAction
          icon="trail-sign-outline"
          label="Plan Route"
          onPress={() => router.push('/route-planner')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dashboard: {
    paddingBottom: spacing.xxl,
  },
  header: {
    gap: spacing.sm,
  },
  intro: {
    maxWidth: 480,
  },
  journeyCard: {
    marginTop: spacing.xl,
    backgroundColor: colors.primary,
    borderRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  journeyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  journeyEyebrow: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.primaryLight,
  },
  sampleBadge: {
    backgroundColor: colors.primaryDark,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  sampleBadgeText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.medium,
    color: colors.primaryLight,
  },
  journeyPercent: {
    fontSize: fontSizes.display,
    fontWeight: fontWeights.bold,
    color: colors.textInverse,
  },
  journeyMiles: {
    fontSize: fontSizes.sm,
    color: colors.primaryLight,
    marginBottom: spacing.xs,
  },
  route: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  routeStop: {
    flex: 1,
  },
  routeStopEnd: {
    alignItems: 'flex-end',
  },
  routeLabel: {
    fontSize: fontSizes.xs,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.primaryLight,
  },
  routePlace: {
    marginTop: 2,
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.textInverse,
  },
  section: {
    marginTop: spacing.xl,
    gap: spacing.md,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  action: {
    flexBasis: 140,
    flexGrow: 1,
  },
});
