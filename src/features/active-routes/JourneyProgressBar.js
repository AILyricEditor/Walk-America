import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { fontSizes, fontWeights } from '../../theme';
import { JOURNEY_PROGRESS_COLORS } from '../map/mapConfig';
import { formatDistanceMiles } from '../route-planner/routeFormatting';

/**
 * One compact bar: green for distance completed before today, blue for today,
 * and the neutral track for what is left. The travelled mileage sits at the
 * right edge of the completed portion, or just beside it when it cannot fit.
 */
export function JourneyProgressBar({
  progressState,
  showLabel = true,
  height = 24,
  trackColor,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const [trackWidth, setTrackWidth] = useState(0);

  const routeMeters = Math.max(Number(progressState.routeMeters) || 0, 0);
  const completedMeters =
    routeMeters > 0
      ? Math.min(
          Math.max(Number(progressState.distanceMeters) || 0, 0),
          routeMeters,
        )
      : 0;
  const todayMeters = Math.min(
    Math.max(Number(progressState.todayMeters) || 0, 0),
    completedMeters,
  );
  const greenMeters = Math.max(completedMeters - todayMeters, 0);
  const remainingMeters = Math.max(routeMeters - completedMeters, 0);
  const completedPercent = Math.min(
    Math.max(Number(progressState.progress) * 100 || 0, 0),
    100,
  );
  const label = formatDistanceMiles(progressState.distanceMiles);
  const labelFitsInside =
    trackWidth > 0 &&
    (completedPercent / 100) * trackWidth >= label.length * 6.2 + 16;
  // A long label on a nearly complete bar stays inside rather than being
  // clipped at the right edge.
  const placeInside = labelFitsInside || completedPercent >= 60;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Journey progress"
      accessibilityValue={{
        min: 0,
        max: 100,
        now: Math.floor(completedPercent),
      }}
      onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
      style={[
        styles.progressTrack,
        {
          height,
          borderRadius: height / 2,
          borderWidth: height <= 4 ? 0 : 1,
          backgroundColor: trackColor ?? colors.surfaceInset,
        },
      ]}
    >
      {greenMeters > 0 ? (
        <View
          style={[
            styles.progressSegment,
            {
              flexGrow: greenMeters,
              backgroundColor: JOURNEY_PROGRESS_COLORS.completed,
              minWidth: height <= 4 ? 1 : 3,
            },
          ]}
        />
      ) : null}
      {todayMeters > 0 ? (
        <View
          style={[
            styles.progressSegment,
            {
              flexGrow: todayMeters,
              backgroundColor: JOURNEY_PROGRESS_COLORS.today,
              minWidth: height <= 4 ? 1 : 3,
            },
          ]}
        />
      ) : null}
      <View style={{ flexGrow: remainingMeters }} />

      {showLabel && completedMeters > 0 ? (
        <View
          pointerEvents="none"
          style={[
            styles.progressLabelWrap,
            placeInside
              ? {
                  width: `${completedPercent}%`,
                  alignItems: 'flex-end',
                  paddingRight: 8,
                }
              : { left: `${completedPercent}%`, paddingLeft: 4 },
          ]}
        >
          <Text
            numberOfLines={1}
            style={[
              styles.progressLabel,
              { color: placeInside ? '#FFFFFF' : colors.text },
            ]}
          >
            {label}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    progressTrack: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceInset,
      overflow: 'hidden',
      flexDirection: 'row',
      alignItems: 'stretch',
    },
    progressSegment: {},
    progressLabelWrap: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      justifyContent: 'center',
    },
    progressLabel: {
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.semibold,
    },
  });
