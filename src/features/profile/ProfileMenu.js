import { Ionicons } from '@expo/vector-icons';
import { Children } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge, Card, Divider, SectionHeading } from '../../components';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { fontSizes, fontWeights, spacing } from '../../theme';

/** Titled group of settings rows rendered inside one rounded surface. */
export function MenuGroup({ title, description, children, style }) {
  const styles = useResponsiveThemedStyles(createStyles);
  const rows = Children.toArray(children).filter(Boolean);

  return (
    <View style={[styles.group, style]}>
      <SectionHeading title={title} description={description} />
      <Card style={styles.groupCard}>
        <View style={styles.groupRows}>
          {rows.map((row, index) => (
            <View key={index}>
              {index > 0 ? <Divider style={styles.divider} /> : null}
              {row}
            </View>
          ))}
        </View>
      </Card>
    </View>
  );
}

/**
 * A settings row: icon tile, title, optional supporting line, trailing value,
 * badge or navigation chevron. Without an `onPress` it is a static row.
 */
export function MenuRow({
  icon,
  title,
  detail,
  value,
  badge,
  onPress,
  disabled = false,
  destructive = false,
  showChevron,
  style,
}) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const canPress = typeof onPress === 'function' && !disabled;
  const hasChevron = showChevron ?? (canPress && !destructive);

  const content = (
    <>
      <View style={[styles.iconTile, { backgroundColor: colors.surfaceInset }]}>
        <Ionicons
          name={icon}
          size={18}
          color={destructive ? colors.destructiveText : colors.primary}
        />
      </View>

      <View style={styles.rowText}>
        <Text
          style={[
            styles.rowTitle,
            destructive && { color: colors.destructiveText },
          ]}
          numberOfLines={2}
        >
          {title}
        </Text>
        {detail ? (
          <Text style={textStyles.caption} numberOfLines={2}>
            {detail}
          </Text>
        ) : null}
      </View>

      {value ? (
        <Text style={styles.rowValue} numberOfLines={2}>
          {value}
        </Text>
      ) : null}
      {badge ? <Badge label={badge} tone="neutral" style={styles.badge} /> : null}
      {hasChevron ? (
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      ) : null}
    </>
  );

  if (!canPress) {
    return (
      <View
        accessibilityRole="text"
        style={[styles.row, disabled && styles.rowDisabled, style]}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={detail}
      onPress={onPress}
      style={[styles.row, style]}
    >
      {content}
    </Pressable>
  );
}

const createStyles = ({ colors }, responsive) => {
  const rowPadding = responsive.isCompact ? spacing.sm + 4 : spacing.md;
  const rowGap = responsive.isCompact ? spacing.sm : spacing.md;
  const iconTileSize = 36;

  return StyleSheet.create({
    group: {
      gap: spacing.md,
    },
    groupCard: {
      padding: 0,
      overflow: 'hidden',
    },
    // No vertical padding here so the first and last row's active background
    // reaches the exact top and bottom edges of the card.
    groupRows: {
      paddingVertical: 0,
    },
    // Lines the divider up with the start of each row's label text.
    divider: {
      marginLeft: rowPadding + iconTileSize + rowGap,
    },
    row: {
      minHeight: 58,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rowGap,
      paddingHorizontal: rowPadding,
      paddingVertical: spacing.sm + 2,
    },
    rowDisabled: {
      opacity: 0.5,
    },
    iconTile: {
      width: iconTileSize,
      height: iconTileSize,
      borderRadius: iconTileSize / 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    rowTitle: {
      fontSize: responsive.font(fontSizes.md),
      fontWeight: fontWeights.medium,
      color: colors.text,
    },
    rowValue: {
      maxWidth: responsive.isCompact ? 76 : responsive.isTabletUp ? 140 : 96,
      flexShrink: 1,
      fontSize: responsive.font(fontSizes.xs),
      color: colors.textMuted,
      textAlign: 'right',
    },
    // Badge defaults to flex-start; in a menu row it should sit centered.
    badge: {
      alignSelf: 'center',
    },
  });
};
