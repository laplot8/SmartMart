import React, { useMemo } from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  FadeInDown,
  Layout,
} from 'react-native-reanimated';

interface AnimatedScreenWrapperProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
  staggerChildren?: boolean;
}

const AnimatedScreenWrapper: React.FC<AnimatedScreenWrapperProps> = ({
  children,
  delay = 150,
  duration = 400,
  style,
}) => {
  const entering = useMemo(
    () =>
      FadeInDown
        .duration(duration)
        .delay(delay)
        .withInitialValues({ transform: [{ translateY: 20 }] }),
    [delay, duration],
  );

  return (
    <Animated.View
      entering={entering}
      layout={Layout.duration(duration)}
      style={[styles.flex1, style]}
    >
      {children}
    </Animated.View>
  );
};

export const StaggeredItem: React.FC<{
  children: React.ReactNode;
  index: number;
  style?: StyleProp<ViewStyle>;
}> = ({ children, index, style }) => {
  const entering = useMemo(
    () =>
      FadeInDown
        .duration(350)
        .delay(100 + index * 80)
        .withInitialValues({ transform: [{ translateY: 16 }] }),
    [index],
  );

  return (
    <Animated.View entering={entering} layout={Layout.springify()} style={style}>
      {children}
    </Animated.View>
  );
};

export const AnimatedHeader: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ children, style }) => {
  const offset = useSharedValue(-60);
  const opacity = useSharedValue(0);

  React.useEffect(() => {
    offset.value = withTiming(0, { duration: 300, easing: Easing.out(Easing.ease) });
    opacity.value = withTiming(1, { duration: 300 });
  }, [offset, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.value }],
    opacity: opacity.value,
  }));

  return <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>;
};

const styles = StyleSheet.create({
  flex1: { flex: 1 },
});

export default AnimatedScreenWrapper;
