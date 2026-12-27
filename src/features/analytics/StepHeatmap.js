import { useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTheme, useResponsiveThemedStyles } from '../../providers/ThemeProvider';
import { useResponsive } from '../../responsive';
import { fontSizes, fontWeights, spacing } from '../../theme';
import {
  DAY_STATUS,
  buildMonthSegments,
  buildWeekColumns,
  formatDayLabel,
  formatMonthLabel,
  formatNumber,
  getCompletionPercent,
  getCompletionRate,
  getDayStatus,
} from './stepHistory';

/**
 * Calendar heatmap inspired by symbiotdev/react-native-heatmap (MIT, Symbiot
 * Development OU). Reimplemented with plain React Native views so it matches
 * Walk America's design system without adding date-fns.
 */

const CELL_SIZE = 13;
const CELL_GAP = 3;
const SIDEBAR_WIDTH = 30;
const MONTH_ROW_HEIGHT = 16;

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Six completion shades from white through yellow to green. The dark scheme
 * starts from the dark surface instead of white so low-progress days stay
 * legible on a dark background.
 */
const LIGHT_SHADES = ['#FFFFFF', '#F7EDA8', '#F0D264', '#C9C95F', '#8FBF66', '#2E7D4F'];
const DARK_SHADES = ['#222A24', '#4A4527', '#7A6A2E', '#A89A3F', '#7FA85A', '#3FA36B'];

const LIGHT_NO_DATA_COLOR = '#DAD5C9';
const DARK_NO_DATA_COLOR = '#3A423B';

function getCompletionShades(mode) {
  return mode === 'dark' ? DARK_SHADES : LIGHT_SHADES;
}

function getNoDataColor(mode) {
  return mode === 'dark' ? DARK_NO_DATA_COLOR : LIGHT_NO_DATA_COLOR;
}

function getCompletionShade(rate, shades) {
  if (rate === null) {
    return null;
  }

  if (rate >= 1) {
    return shades[shades.length - 1];
  }

  const index = Math.min(
    Math.floor(rate * (shades.length - 1)),
    shades.length - 2,
  );

  return shades[index];
}

function cellAccessibilityLabel(day, goal) {
  const status = getDayStatus(day, goal);
  const percent = getCompletionPercent(day, goal);
  const steps =
    day.steps === null || day.steps === undefined
      ? 'no step data'
      : `${formatNumber(day.steps)} steps, ${percent}% of goal`;
  const outcome =
    status === DAY_STATUS.ACHIEVED
      ? 'Goal met.'
      : status === DAY_STATUS.MISSED
        ? 'Goal not met.'
        : 'No Health Connect data.';

  return `${formatDayLabel(day.date)}: ${steps}. Daily goal ${formatNumber(goal)} steps. ${outcome}`;
}

function HeatmapLegend({ shades, noDataColor }) {
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.legend}>
      <View style={styles.legendScale}>
        <Text style={styles.legendLabel}>0%</Text>
        {shades.map((color, index) => (
          <View
            key={color}
            style={[
              styles.legendSwatch,
              { backgroundColor: color },
              index === 0 && styles.legendSwatchLightest,
            ]}
          />
        ))}
        <Text style={styles.legendLabel}>100%+</Text>
      </View>
      <View style={styles.legendItem}>
        <View style={[styles.legendSwatch, { backgroundColor: noDataColor }]} />
        <Text style={styles.legendLabel}>No data</Text>
      </View>
    </View>
  );
}

export function StepHeatmap({ days, goal, selectedDate, onSelectDay }) {
  const { theme } = useTheme();
  const responsive = useResponsive();
  const styles = useResponsiveThemedStyles(createStyles);
  const shades = getCompletionShades(theme.mode);
  const noDataColor = getNoDataColor(theme.mode);
  const scrollRef = useRef(null);
  const hasAutoScrolled = useRef(false);
  const columnWidth =
    (responsive.isTabletUp ? 16 : responsive.isCompact ? 12 : CELL_SIZE) +
    CELL_GAP;

  const columns = useMemo(() => buildWeekColumns(days), [days]);
  const monthSegments = useMemo(() => buildMonthSegments(columns), [columns]);

  const handleContentSizeChange = () => {
    if (hasAutoScrolled.current) {
      return;
    }

    hasAutoScrolled.current = true;
    // Start at the most recent weeks; older weeks are one swipe away.
    scrollRef.current?.scrollToEnd({ animated: false });
  };

  return (
    <View>
      <View style={styles.body}>
        <View style={styles.weekdayColumn}>
          {WEEKDAY_LABELS.map((label, index) => (
            <View key={`${label}-${index}`} style={styles.weekdayCell}>
              {index % 2 === 1 ? (
                <Text style={styles.weekdayLabel}>{label}</Text>
              ) : null}
            </View>
          ))}
        </View>

        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          onContentSizeChange={handleContentSizeChange}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
        >
          <View>
            <View style={styles.monthRow}>
              {monthSegments.map((segment) => (
                <Text
                  key={`${segment.month}-${segment.start}`}
                  numberOfLines={1}
                  style={[styles.monthLabel, { width: segment.weeks * columnWidth }]}
                >
                  {formatMonthLabel(segment.month)}
                </Text>
              ))}
            </View>

            <View style={styles.grid}>
              {columns.map((column, columnIndex) => (
                <View key={`week-${columnIndex}`} style={styles.weekColumn}>
                  {column.map((day, rowIndex) => {
                    if (!day) {
                      return (
                        <View
                          key={`empty-${columnIndex}-${rowIndex}`}
                          style={[styles.cell, styles.cellEmpty]}
                        />
                      );
                    }

                    const shade = getCompletionShade(getCompletionRate(day, goal), shades);
                    const isSelected = day.date === selectedDate;

                    return (
                      <Pressable
                        key={day.date}
                        accessibilityRole="button"
                        accessibilityLabel={cellAccessibilityLabel(day, goal)}
                        accessibilityState={{ selected: isSelected }}
                        hitSlop={4}
                        onPress={() => onSelectDay?.(day)}
                        style={({ pressed }) => [
                          styles.cell,
                          shade === null
                            ? { backgroundColor: noDataColor }
                            : [
                                { backgroundColor: shade },
                                shade === shades[0] && styles.cellLightest,
                              ],
                          isSelected && styles.cellSelected,
                          pressed && styles.cellPressed,
                        ]}
                      />
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>

      <HeatmapLegend shades={shades} noDataColor={noDataColor} />
    </View>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    body: {
      flexDirection: 'row',
    },
    weekdayColumn: {
      width: responsive.isTabletUp ? 34 : SIDEBAR_WIDTH,
      paddingTop: MONTH_ROW_HEIGHT,
    },
    weekdayCell: {
      height: (responsive.isTabletUp ? 16 : CELL_SIZE) + CELL_GAP,
      justifyContent: 'center',
    },
    weekdayLabel: {
      paddingRight: spacing.xs,
      fontSize: 10,
      textAlign: 'right',
      color: colors.textMuted,
    },
    scrollContent: {
      paddingRight: spacing.xs,
    },
    scroll: {
      flex: 1,
    },
    monthRow: {
      flexDirection: 'row',
      height: MONTH_ROW_HEIGHT,
    },
    monthLabel: {
      fontSize: 10,
      lineHeight: 14,
      color: colors.textMuted,
    },
    grid: {
      flexDirection: 'row',
    },
    weekColumn: {
      marginRight: CELL_GAP,
    },
    cell: {
      width: responsive.isTabletUp ? 16 : responsive.isCompact ? 12 : CELL_SIZE,
      height: responsive.isTabletUp ? 16 : responsive.isCompact ? 12 : CELL_SIZE,
      marginBottom: CELL_GAP,
      borderRadius: 3,
    },
    cellEmpty: {
      backgroundColor: 'transparent',
    },
    cellLightest: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    cellSelected: {
      borderWidth: 2,
      borderColor: colors.text,
      borderRadius: 4,
    },
    cellPressed: {
      opacity: 0.6,
    },
    legend: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      marginTop: spacing.md,
    },
    legendScale: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    legendSwatch: {
      width: 10,
      height: 10,
      borderRadius: 2,
    },
    legendSwatchLightest: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    legendLabel: {
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.regular,
      color: colors.textMuted,
    },
  });
