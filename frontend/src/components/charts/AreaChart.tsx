import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, LayoutChangeEvent } from 'react-native';
import Svg, { Path, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { useTheme, ThemeColors } from '../../app/theme/ThemeContext';
import { SPACING, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';
import { ChartDatum, scaleToPoints, buildLinePath, buildAreaPath } from './chartUtils';

export type AreaDatum = ChartDatum;

interface AreaChartProps {
  data: AreaDatum[];
  height?: number;
  formatValue?: (value: number) => string;
  color?: string;
  emptyLabel?: string;
}

const GRIDLINE_STEPS = [0, 0.25, 0.5, 0.75, 1];
const LABEL_ROW_HEIGHT = 18;
const DOT_RADIUS = 4;

// Same line-chart layout as LineChart, plus a low-opacity gradient fill
// under the line down to the zero baseline.
const AreaChart: React.FC<AreaChartProps> = ({
  data,
  height = 140,
  formatValue = (v) => String(v),
  color,
  emptyLabel = 'No data yet.',
}) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const resolvedColor = color ?? colors.primary;
  const gradientId = `areaGradient-${resolvedColor.replace('#', '')}`;
  const [containerWidth, setContainerWidth] = useState(0);
  const plotHeight = height - LABEL_ROW_HEIGHT;

  const opacity = useSharedValue(0);
  const scaleY = useSharedValue(0.92);
  useEffect(() => {
    opacity.value = withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic) });
    scaleY.value = withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic) });
  }, [opacity, scaleY, data.length]);
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scaleY: scaleY.value }],
  }));

  const onLayout = (e: LayoutChangeEvent) => setContainerWidth(e.nativeEvent.layout.width);

  if (data.length === 0) {
    return (
      <View style={[styles.emptyContainer, { height }]} onLayout={onLayout}>
        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{emptyLabel}</Text>
      </View>
    );
  }

  const width = Math.max(1, containerWidth);
  const points = scaleToPoints(data, width, plotHeight);
  const linePath = buildLinePath(points);
  const areaPath = buildAreaPath(points, plotHeight);

  return (
    <View onLayout={onLayout}>
      <Animated.View style={[styles.chartArea, { height: plotHeight }, animatedStyle]}>
        <View style={styles.gridlines} pointerEvents="none">
          {GRIDLINE_STEPS.map((step) => (
            <View
              key={step}
              style={[styles.gridline, { backgroundColor: colors.border, bottom: `${step * 100}%` }]}
            />
          ))}
        </View>
        {containerWidth > 0 && (
          <Svg width={width} height={plotHeight} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={resolvedColor} stopOpacity={0.35} />
                <Stop offset="1" stopColor={resolvedColor} stopOpacity={0.02} />
              </LinearGradient>
            </Defs>
            {areaPath ? <Path d={areaPath} fill={`url(#${gradientId})`} stroke="none" /> : null}
            {linePath ? (
              <Path d={linePath} stroke={resolvedColor} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            ) : null}
            {points.map((p, i) => (
              <Circle
                key={`${p.label}-${i}`}
                cx={p.x}
                cy={p.y}
                r={DOT_RADIUS}
                fill={colors.card}
                stroke={resolvedColor}
                strokeWidth={2}
              />
            ))}
          </Svg>
        )}
        {[points[0], points.length > 1 ? points[points.length - 1] : null]
          .filter((p): p is (typeof points)[number] => !!p)
          .map((p, i) => (
            <Text
              key={`endpoint-${i}`}
              style={[
                styles.pointValueLabel,
                { color: colors.text, left: p.x - 24, top: Math.max(0, p.y - 20) },
              ]}
              numberOfLines={1}
            >
              {formatValue(p.value)}
            </Text>
          ))}
      </Animated.View>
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

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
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
    pointValueLabel: {
      position: 'absolute',
      width: 48,
      fontSize: FONT_SIZE.xs,
      fontWeight: FONT_WEIGHT.semibold,
      textAlign: 'center',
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

export default AreaChart;
