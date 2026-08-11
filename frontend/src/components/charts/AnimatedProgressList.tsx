import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme, ThemeColors } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../app/theme/design';

export interface ProgressDatum {
  label: string;
  value: number;
}

interface AnimatedProgressListProps {
  data: ProgressDatum[];
  formatValue?: (value: number) => string;
  barColor?: string;
  emptyLabel?: string;
}

const AnimatedFill: React.FC<{ targetPct: number; delay: number; color: string }> = ({
  targetPct,
  delay,
  color,
}) => {
  const width = useSharedValue(0);

  useEffect(() => {
    width.value = withDelay(
      delay,
      withTiming(targetPct, { duration: 500, easing: Easing.out(Easing.cubic) }),
    );
  }, [targetPct, delay, width]);

  const animatedStyle = useAnimatedStyle(() => ({ width: `${width.value}%` }));

  return <Animated.View style={[fillStyle.fill, animatedStyle, { backgroundColor: color }]} />;
};

const AnimatedProgressList: React.FC<AnimatedProgressListProps> = ({
  data,
  formatValue = (v) => String(v),
  barColor,
  emptyLabel = 'No data yet.',
}) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const resolvedColor = barColor ?? colors.primary;
  const maxValue = Math.max(1, ...data.map((d) => d.value));

  if (data.length === 0) {
    return <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{emptyLabel}</Text>;
  }

  return (
    <View>
      {data.map((item, index) => (
        <View key={`${item.label}-${index}`} style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.rowHeader}>
            <Text style={[styles.label, { color: colors.text }]} numberOfLines={1}>{item.label}</Text>
            <Text style={[styles.value, { color: colors.textSecondary }]}>{formatValue(item.value)}</Text>
          </View>
          <View style={[styles.track, { backgroundColor: colors.border }]}>
            <AnimatedFill targetPct={(item.value / maxValue) * 100} delay={index * 60} color={resolvedColor} />
          </View>
        </View>
      ))}
    </View>
  );
};

const fillStyle = StyleSheet.create({
  fill: {
    height: '100%',
    borderRadius: RADIUS.pill,
  },
});

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    emptyText: { fontSize: FONT_SIZE.md, textAlign: 'center' },
    row: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, marginBottom: SPACING.sm, ...shadow(1) },
    rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.xs },
    label: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium, flex: 1, marginRight: SPACING.sm },
    value: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    track: { height: 8, borderRadius: RADIUS.pill, overflow: 'hidden' },
  });

export default AnimatedProgressList;
