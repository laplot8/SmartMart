import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  runOnJS,
  Easing,
} from 'react-native-reanimated';
import LottieView from 'lottie-react-native';
import { useTheme, ThemeColors } from '../../app/theme/ThemeContext';
import { FONT_SIZE, FONT_WEIGHT, SPACING } from '../../app/theme/design';

interface AddToCartAnimationProps {
  visible: boolean;
  productName?: string;
  onFinish: () => void;
}

const AddToCartAnimation: React.FC<AddToCartAnimationProps> = ({
  visible,
  productName,
  onFinish,
}) => {
  const { colors } = useTheme();
  const lottieRef = useRef<LottieView>(null);
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      lottieRef.current?.play();
      scale.value = withSequence(
        withTiming(1.2, { duration: 300 }),
        withTiming(1, { duration: 200 }),
      );
      opacity.value = withTiming(1, { duration: 300 });
    } else {
      opacity.value = withTiming(0, { duration: 200 });
      scale.value = withTiming(0, { duration: 200 });
    }
  }, [visible, scale, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  if (!visible) return null;

  return (
    <Animated.View style={[styles.overlay, animatedStyle]}>
      <LottieView
        ref={lottieRef}
        source={require('../assets/animations/nes0eQleDL.json')}
        style={styles.lottie}
        loop={false}
        speed={1.5}
        onAnimationFinish={() => runOnJS(onFinish)()}
      />
      {productName ? (
        <Text style={[styles.label, { color: colors.text }]}>
          {productName}
        </Text>
      ) : null}
      <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
        Added to cart
      </Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
    elevation: 9999,
  },
  lottie: {
    width: 160,
    height: 160,
  },
  label: {
    fontSize: FONT_SIZE.xl,
    fontWeight: FONT_WEIGHT.bold,
    marginTop: SPACING.sm,
    textAlign: 'center',
  },
  subLabel: {
    fontSize: FONT_SIZE.md,
    marginTop: SPACING.xxs,
    textAlign: 'center',
  },
});

export default AddToCartAnimation;
