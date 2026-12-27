import { StyleSheet, Text, View } from 'react-native';

import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';

/**
 * Start/destination row shared by the journey details page and the current
 * route preview card.
 */
export function JourneyPlaceRow({ kind, location }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const isStart = kind === 'start';

  return (
    <View style={styles.placeRow}>
      <View
        style={[
          styles.placeDot,
          { backgroundColor: isStart ? colors.primary : colors.error },
        ]}
      />
      <Text style={styles.placeKind}>{isStart ? 'Start' : 'Destination'}</Text>
      <Text style={[textStyles.body, styles.placeName]} numberOfLines={2}>
        {location?.name ?? 'Unknown'}
      </Text>
    </View>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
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
    placeKind: {
      width: responsive.isCompact ? 64 : 84,
      fontSize: responsive.font(fontSizes.xs),
      fontWeight: fontWeights.semibold,
      color: colors.textMuted,
      textTransform: 'uppercase',
    },
    placeName: {
      flex: 1,
    },
  });
