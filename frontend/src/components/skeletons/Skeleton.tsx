import React, { useEffect } from 'react';
import { StyleSheet, ViewStyle, StyleProp, DimensionValue } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '../../app/theme/ThemeContext';
import { RADIUS } from '../../app/theme/design';

interface SkeletonProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Base shimmering placeholder block. Layout-specific skeletons (list rows,
 * cards, stat cards, detail screens) compose several of these to mirror the
 * real content's shape, so the loading state never jumps/reflows once data
 * arrives.
 */
const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height = 16,
  borderRadius = RADIUS.xs,
  style,
}) => {
  const { colors, isDark } = useTheme();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(1, { duration: 700, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const baseColor = isDark ? colors.border : colors.surface;

  return (
    <Animated.View
      style={[
        styles.base,
        { width, height, borderRadius, backgroundColor: baseColor },
        animatedStyle,
        style,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
});

export default Skeleton;
