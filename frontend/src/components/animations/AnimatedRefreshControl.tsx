import React, { useRef, useEffect } from 'react';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  withSequence,
  Easing,
  FadeIn,
  FadeOut,
} from 'react-native-reanimated';
import LottieView from 'lottie-react-native';

interface AnimatedRefreshOverlayProps {
  refreshing: boolean;
  lottieSource?: any;
}

export const AnimatedRefreshOverlay: React.FC<AnimatedRefreshOverlayProps> = ({
  refreshing,
  lottieSource,
}) => {
  const lottieRef = useRef<LottieView>(null);
  const rotate = useSharedValue(0);

  useEffect(() => {
    if (refreshing) {
      lottieRef.current?.play?.();
      rotate.value = withRepeat(
        withSequence(
          withTiming(360, { duration: 800, easing: Easing.linear }),
          withTiming(0, { duration: 0 }),
        ),
        -1,
      );
    } else {
      lottieRef.current?.reset?.();
      rotate.value = withTiming(0, { duration: 200 });
    }
  }, [refreshing, rotate]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotate.value}deg` }],
  }));

  if (!refreshing) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(200)}
      style={{ alignItems: 'center', paddingVertical: 12 }}
    >
      <Animated.View style={animatedStyle}>
        <LottieView
          ref={lottieRef}
          source={lottieSource || require('../assets/animations/nes0eQleDL.json')}
          style={{ width: 36, height: 36 }}
          loop
          speed={1.5}
        />
      </Animated.View>
    </Animated.View>
  );
};
