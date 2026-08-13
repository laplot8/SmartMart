import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';

export interface BarDatum {
  label: string;
  value: number;
}

interface AnimatedBarChartProps {
  data: BarDatum[];
  formatValue?: (value: number) => string;
  height?: number;
  barColor?: string;
  emptyLabel?: string;
}

const GRIDLINE_STEPS = [0, 0.25, 0.5, 0.75, 1];
const BAR_MAX_WIDTH = 24;
const LABEL_ROW_HEIGHT = 18;
// Caps how many bars actually get a value/axis label — a "day" bucket
// period can span a full month (up to 31 bars), and with that many
// flex-column bars each gets so narrow that a value like "$259.98" no
// longer fits inside its own column and spills horizontally into its
// neighbor's. Every bar still renders; this only thins out which ones get
// labeled.
const MAX_LABELS = 7;

/**
 * Evenly-spaced index selection with one refinement: if the natural last
 * pick already lands close enough to the true final index, replace it
 * instead of adding a second, near-duplicate label right next to it (which
 * would otherwise crowd two labels into adjacent — sometimes visually
 * touching — columns for no benefit, since both would say almost the same
 * thing). The true last index is always shown either way.
 */
const selectVisibleLabels = (count: number): Set<number> => {
  const step = Math.max(1, Math.ceil(count / MAX_LABELS));
  const chosen: number[] = [];
  for (let i = 0; i < count; i += step) chosen.push(i);
  const lastIndex = count - 1;
  const lastChosen = chosen[chosen.length - 1];
  if (lastChosen !== lastIndex) {
    if (lastIndex - lastChosen < step) chosen[chosen.length - 1] = lastIndex;
    else chosen.push(lastIndex);
  }
  return new Set(chosen);
};

// A day-bucket label from the backend is "D MMM" (e.g. "13 Aug") — needed
// there so a range spanning more than one month never shows two different
// dates as identical numbers. Here, each label still lives in its own
// flex:1 column sized for however many bars are in the chart (up to 31 for
// a month view), which is nowhere near wide enough for "13 Aug" even once
// thinned down to MAX_LABELS — it just clips to "13…". A bare day number
// always fits, and a "month" period is by construction never more than one
// calendar month, so there's no dates-collide risk here the way there would
// be for a longer custom range. Month/year-bucket labels ("Jan", "2026")
// have no leading-digit-plus-space to strip, so they pass through as-is.
const shortAxisLabel = (label: string): string => label.match(/^(\d+)\s/)?.[1] ?? label;

const AnimatedBar: React.FC<{ targetHeight: number; delay: number; color: string }> = ({
  targetHeight,
  delay,
  color,
}) => {
  const height = useSharedValue(0);

  useEffect(() => {
    height.value = withDelay(
      delay,
      withTiming(targetHeight, { duration: 500, easing: Easing.out(Easing.cubic) }),
    );
  }, [targetHeight, delay, height]);

  const animatedStyle = useAnimatedStyle(() => ({ height: height.value }));

  return <Animated.View style={[styles.bar, animatedStyle, { backgroundColor: color }]} />;
};

const AnimatedBarChart: React.FC<AnimatedBarChartProps> = ({
  data,
  formatValue = (v) => String(v),
  height = 140,
  barColor,
  emptyLabel = 'No data yet.',
}) => {
  const { colors } = useTheme();
  const resolvedBarColor = barColor ?? colors.primary;
  const maxValue = Math.max(1, ...data.map((d) => d.value));
  const plotHeight = height - LABEL_ROW_HEIGHT;

  if (data.length === 0) {
    return (
      <View style={[styles.emptyContainer, { height }]}>
        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{emptyLabel}</Text>
      </View>
    );
  }

  const visibleLabels = selectVisibleLabels(data.length);

  return (
    <View>
      <View style={[styles.chartArea, { height: plotHeight }]}>
        <View style={styles.gridlines} pointerEvents="none">
          {GRIDLINE_STEPS.map((step) => (
            <View
              key={step}
              style={[styles.gridline, { backgroundColor: colors.border, bottom: `${step * 100}%` }]}
            />
          ))}
        </View>
        <View style={styles.barsRow}>
          {data.map((item, index) => {
            const barHeight = item.value > 0 ? Math.max(4, (item.value / maxValue) * plotHeight) : 0;
            return (
              <View key={`${item.label}-${index}`} style={styles.barColumn}>
                {item.value > 0 && visibleLabels.has(index) ? (
                  <Text style={[styles.valueLabel, { color: colors.text }]} numberOfLines={1}>
                    {formatValue(item.value)}
                  </Text>
                ) : null}
                <AnimatedBar targetHeight={barHeight} delay={index * 60} color={resolvedBarColor} />
              </View>
            );
          })}
        </View>
      </View>
      <View style={styles.labelsRow}>
        {data.map((item, index) => (
          <Text
            key={`${item.label}-${index}`}
            style={[styles.axisLabel, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {visibleLabels.has(index) ? shortAxisLabel(item.label) : ''}
          </Text>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: FONT_SIZE.md,
  },
  chartArea: {
    position: 'relative',
  },
  gridlines: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  gridline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    opacity: 0.6,
  },
  barsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    gap: SPACING.xs,
  },
  barColumn: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  valueLabel: {
    fontSize: FONT_SIZE.xs,
    fontWeight: FONT_WEIGHT.semibold,
    marginBottom: SPACING.xxs,
  },
  bar: {
    width: '100%',
    maxWidth: BAR_MAX_WIDTH,
    borderTopLeftRadius: RADIUS.xs,
    borderTopRightRadius: RADIUS.xs,
    minHeight: 2,
  },
  labelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: SPACING.xs,
    marginTop: SPACING.sm,
  },
  axisLabel: {
    flex: 1,
    fontSize: FONT_SIZE.xs,
    fontWeight: FONT_WEIGHT.medium,
    textAlign: 'center',
  },
});

export default AnimatedBarChart;
