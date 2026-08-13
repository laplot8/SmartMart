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
const VALUE_LABEL_WIDTH = 48;
const VALUE_LABEL_HEIGHT = 16;
// Reserved above the plot so a first/last point near the top of the chart
// (where its value label clamps to the very top edge) never crowds the
// chart's own title, and below/beside so it never hangs off screen.
const VALUE_LABEL_TOP_SPACE = 20;
const AXIS_LABEL_WIDTH = 44;
// Minimum breathing room enforced between two adjacent axis labels' boxes —
// part of what guarantees they can never visually overlap.
const AXIS_LABEL_GAP = 4;

/**
 * Chooses which points get an x-axis label, guaranteeing by construction
 * that no two rendered label boxes ever overlap — a "day" bucket period can
 * span a full month (up to 31 points), so labeling every one of them is
 * both unreadable and, once boxes start clamping at the chart edges, prone
 * to actually colliding.
 *
 * Walks left to right and only keeps a point once its (edge-clamped) box
 * would land fully clear of the previously kept box, plus a fixed gap. The
 * last point is always kept — replacing, not appending to, the previous
 * pick if it would otherwise collide — so the range's end date is never
 * silently dropped, and (since clamped-left is non-decreasing in x) that
 * replacement can only widen the gap from whatever came before it, never
 * introduce a new collision.
 */
const selectVisibleAxisLabels = (points: { x: number }[], width: number): Set<number> => {
  const clampedLeft = (x: number) => Math.min(Math.max(0, x - AXIS_LABEL_WIDTH / 2), width - AXIS_LABEL_WIDTH);
  const chosen: number[] = [];
  let nextAllowedLeft = -Infinity;
  points.forEach((p, i) => {
    const left = clampedLeft(p.x);
    const isLast = i === points.length - 1;
    if (left >= nextAllowedLeft) {
      chosen.push(i);
      nextAllowedLeft = left + AXIS_LABEL_WIDTH + AXIS_LABEL_GAP;
    } else if (isLast && chosen.length > 0) {
      chosen[chosen.length - 1] = i;
    }
  });
  return new Set(chosen);
};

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
  const visibleAxisIndices = selectVisibleAxisLabels(points, width);

  return (
    <View onLayout={onLayout} style={{ paddingTop: VALUE_LABEL_TOP_SPACE }}>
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
            {/* A dot per day (up to 31 for a month view) packed into one
                narrow chart, with the line weaving between them, reads as
                cluttered rather than a clean trend — especially wherever
                the data zigzags. Only dotting the same points that already
                get an axis label below them (see selectVisibleAxisLabels)
                keeps dot density sane and ties each visible dot to a
                visible label, instead of marking every single point.
                Solid fill (not a hollow card-colored ring stroked in the
                line color) — a hollow dot punches a visible gap in the
                line exactly where it passes through, and at a sharp peak
                or a tight local bump that gap reads as the line crossing
                itself in a little knot. A solid dot in the same color as
                the line leaves no gap for that illusion to happen in. */}
            {points.map((p, i) =>
              visibleAxisIndices.has(i) ? (
                <Circle
                  key={`${p.label}-${i}`}
                  cx={p.x}
                  cy={p.y}
                  r={DOT_RADIUS - 1}
                  fill={resolvedColor}
                />
              ) : null,
            )}
          </Svg>
        )}
        {[points[0], points.length > 1 ? points[points.length - 1] : null]
          .filter((p): p is (typeof points)[number] => !!p)
          .map((p, i) => (
            <Text
              key={`endpoint-${i}`}
              style={[
                styles.pointValueLabel,
                {
                  color: colors.text,
                  left: Math.min(Math.max(0, p.x - VALUE_LABEL_WIDTH / 2), width - VALUE_LABEL_WIDTH),
                  // Clamped at both ends — for a point near the top, this
                  // keeps the label from clamping to 0 and sitting right on
                  // top of the dot; for a point near the bottom (a low
                  // value), this stops it from sinking low enough to crowd
                  // the axis-label row directly below.
                  top: Math.max(0, Math.min(p.y - 20, plotHeight - VALUE_LABEL_HEIGHT - 6)),
                },
              ]}
              numberOfLines={1}
            >
              {formatValue(p.value)}
            </Text>
          ))}
      </Animated.View>
      <View style={styles.labelsRow}>
        {points.map((p, i) =>
          visibleAxisIndices.has(i) ? (
            <Text
              key={`${p.label}-${i}`}
              style={[
                styles.axisLabel,
                {
                  color: colors.textSecondary,
                  // Positioned at this point's own x — not flexbox
                  // space-around, which distributes labels evenly across
                  // the row with no relation to where the dots actually
                  // are, so a label drifted further from its dot the
                  // closer that dot was to either edge.
                  left: Math.min(Math.max(0, p.x - AXIS_LABEL_WIDTH / 2), width - AXIS_LABEL_WIDTH),
                },
              ]}
              numberOfLines={1}
            >
              {p.label}
            </Text>
          ) : null,
        )}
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
      width: VALUE_LABEL_WIDTH,
      fontSize: FONT_SIZE.xs,
      fontWeight: FONT_WEIGHT.semibold,
      textAlign: 'center',
    },
    labelsRow: {
      height: LABEL_ROW_HEIGHT,
      marginTop: SPACING.sm,
    },
    axisLabel: {
      position: 'absolute',
      width: AXIS_LABEL_WIDTH,
      fontSize: FONT_SIZE.xs,
      fontWeight: FONT_WEIGHT.medium,
      textAlign: 'center',
    },
  });

export default AreaChart;
