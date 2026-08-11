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
                {item.value > 0 ? (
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
            {item.label}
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
