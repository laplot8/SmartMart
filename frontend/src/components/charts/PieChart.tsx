import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { useTheme, ThemeColors } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, getCategoricalColor } from '../../app/theme/design';

export interface PieDatum {
  label: string;
  value: number;
  color?: string;
}

interface PieChartProps {
  data: PieDatum[];
  size?: number;
  donut?: boolean;
  formatValue?: (value: number) => string;
  emptyLabel?: string;
  centerLabel?: string;
}

const DEFAULT_SIZE = 160;
// No gap between segments — they sit flush against each other.
const GAP = 0;

// Renders as a ring built from stacked <Circle> strokes with
// strokeDasharray/strokeDashoffset — a full "donut" when `donut` is true,
// or a near-solid ring (thick stroke) that reads as a filled pie when it's
// false. This avoids hand-rolled SVG arc-path math while still producing an
// accurate proportional chart.
const PieChart: React.FC<PieChartProps> = ({
  data,
  size,
  donut = true,
  formatValue = (v) => String(v),
  emptyLabel = 'No data yet.',
  centerLabel,
}) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [containerWidth, setContainerWidth] = useState(0);

  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.9);
  useEffect(() => {
    opacity.value = withTiming(1, { duration: 400, easing: Easing.out(Easing.cubic) });
    scale.value = withTiming(1, { duration: 400, easing: Easing.out(Easing.cubic) });
  }, [opacity, scale, data.length]);
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  const onLayout = (e: LayoutChangeEvent) => setContainerWidth(e.nativeEvent.layout.width);

  const total = data.reduce((sum, d) => sum + Math.max(0, d.value), 0);

  if (data.length === 0 || total <= 0) {
    return (
      <View style={styles.emptyContainer} onLayout={onLayout}>
        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{emptyLabel}</Text>
      </View>
    );
  }

  const resolvedSize = size ?? Math.max(120, Math.min(containerWidth || DEFAULT_SIZE, 220));
  const strokeWidth = donut ? Math.max(16, resolvedSize * 0.22) : resolvedSize / 2;
  const radius = (resolvedSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = resolvedSize / 2;

  let cumulative = 0;
  const arcs = data.map((d, index) => {
    const value = Math.max(0, d.value);
    const rawLength = (value / total) * circumference;
    const dash = Math.max(0, rawLength - GAP);
    const startOffset = cumulative;
    cumulative += rawLength;
    return {
      key: `${d.label}-${index}`,
      color: d.color ?? getCategoricalColor(index),
      dash,
      startOffset,
    };
  });

  return (
    <Animated.View style={animatedStyle} onLayout={onLayout}>
      <View style={styles.chartRow}>
        <View style={[styles.svgWrapper, { width: resolvedSize, height: resolvedSize }]}>
          <Svg width={resolvedSize} height={resolvedSize}>
            <G rotation={-90} origin={`${center}, ${center}`}>
              {!donut && (
                <Circle cx={center} cy={center} r={radius} fill="none" stroke={colors.border} strokeWidth={strokeWidth} />
              )}
              {donut && (
                <Circle cx={center} cy={center} r={radius} fill="none" stroke={colors.border} strokeWidth={strokeWidth} opacity={0.3} />
              )}
              {arcs.map((arc) => (
                <Circle
                  key={arc.key}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={arc.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${arc.dash} ${circumference - arc.dash}`}
                  strokeDashoffset={-arc.startOffset}
                  strokeLinecap="butt"
                />
              ))}
            </G>
          </Svg>
          {donut && (
            <View style={styles.centerLabelWrap} pointerEvents="none">
              <Text style={[styles.centerValue, { color: colors.text }]} numberOfLines={1}>
                {formatValue(total)}
              </Text>
              {centerLabel ? (
                <Text style={[styles.centerCaption, { color: colors.textSecondary }]} numberOfLines={1}>
                  {centerLabel}
                </Text>
              ) : null}
            </View>
          )}
        </View>
      </View>

      <View style={styles.legend}>
        {data.map((d, index) => {
          const value = Math.max(0, d.value);
          const pct = total > 0 ? Math.round((value / total) * 1000) / 10 : 0;
          const color = d.color ?? getCategoricalColor(index);
          return (
            <View key={`${d.label}-${index}`} style={styles.legendRow}>
              <View style={[styles.legendDot, { backgroundColor: color }]} />
              <Text style={[styles.legendLabel, { color: colors.text }]} numberOfLines={1}>
                {d.label}
              </Text>
              <Text style={[styles.legendValue, { color: colors.textSecondary }]} numberOfLines={1}>
                {formatValue(value)} ({pct}%)
              </Text>
            </View>
          );
        })}
      </View>
    </Animated.View>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    emptyContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 140,
    },
    emptyText: {
      fontSize: FONT_SIZE.md,
    },
    chartRow: {
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: SPACING.lg,
    },
    svgWrapper: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    centerLabelWrap: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
    },
    centerValue: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
    },
    centerCaption: {
      fontSize: FONT_SIZE.xs,
      marginTop: SPACING.xxs,
    },
    legend: {
      gap: SPACING.sm,
    },
    legendRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    legendDot: {
      width: 10,
      height: 10,
      borderRadius: RADIUS.pill / 2,
      marginRight: SPACING.sm,
    },
    legendLabel: {
      flex: 1,
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.medium,
      marginRight: SPACING.sm,
    },
    legendValue: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.semibold,
    },
  });

export default PieChart;
