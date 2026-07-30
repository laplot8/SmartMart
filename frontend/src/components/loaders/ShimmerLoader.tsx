import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme, ThemeColors } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS } from '../../app/theme/design';

interface ShimmerLoaderProps {
  width?: string | number;
  height?: number;
  borderRadius?: number;
  flex?: number;
  style?: any;
}

const ShimmerLoader: React.FC<ShimmerLoaderProps> = ({
  width = '100%',
  height = 20,
  borderRadius = RADIUS.sm,
  style,
}) => {
  const { colors } = useTheme();
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.base,
        {
          width,
          height,
          backgroundColor: colors.border,
          borderRadius,
        },
        animatedStyle,
        style,
      ]}
    />
  );
};

export const ShimmerText = () => (
  <View style={styles.row}>
    <ShimmerLoader width="60%" height={14} />
    <ShimmerLoader width="40%" height={14} />
  </View>
);

export const ShimmerCard = () => (
  <View style={styles.card}>
    <ShimmerLoader width="100%" height={120} borderRadius={RADIUS.md} />
    <View style={styles.cardBody}>
      <ShimmerLoader width="80%" height={16} />
      <ShimmerLoader width="50%" height={12} style={{ marginTop: SPACING.sm }} />
      <ShimmerLoader width="30%" height={14} style={{ marginTop: SPACING.md }} />
    </View>
  </View>
);

export const ShimmerTable = ({ rows = 5 }: { rows?: number }) => (
  <View>
    {Array.from({ length: rows }).map((_, i) => (
      <View key={i} style={styles.tableRow}>
        <ShimmerLoader flex={1} height={12} style={{ marginRight: SPACING.sm }} />
        <ShimmerLoader flex={1} height={12} style={{ marginRight: SPACING.sm }} />
        <ShimmerLoader flex={1} height={12} style={{ marginRight: SPACING.sm }} />
        <ShimmerLoader width={60} height={12} />
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  base: {},
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  card: {
    borderRadius: RADIUS.md,
    marginBottom: SPACING.md,
    overflow: 'hidden',
  },
  cardBody: {
    padding: SPACING.md,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
});

export default ShimmerLoader;
