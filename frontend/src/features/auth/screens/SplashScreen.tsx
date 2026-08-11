import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Image, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import LottieView from 'lottie-react-native';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useTheme } from '../../../app/theme/ThemeContext';
import { logger } from '../../../utils/logger';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

const SPLASH_DURATION_MS = 1500;

function useSplashNavigation(navigation: Props['navigation']) {
  const hasNavigatedRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  return useCallback(() => {
    if (hasNavigatedRef.current) return;
    hasNavigatedRef.current = true;

    (async () => {
      let user = null;
      try {
        const { loadStoredAuth } = await import('../../../features/auth/api/authApi');
        user = await loadStoredAuth();
      } catch (e) {
        logger.error('SplashScreen: loadStoredAuth error', e);
      }
      if (!isMountedRef.current) return;
      if (user) {
        navigation.replace('Main');
      } else {
        navigation.replace('Login', {});
      }
    })();
  }, [navigation]);
}

const SplashScreen = ({ navigation }: Props) => {
  const { isDark } = useTheme();
  const splashBackground = isDark ? '#000000' : '#FFFFFF';
  const styles = useMemo(() => createStyles(splashBackground), [splashBackground]);

  const navigateNext = useSplashNavigation(navigation);

  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((enabled) => {
        if (!cancelled) setReduceMotion(enabled);
      })
      .catch((e) => {
        logger.error('SplashScreen: isReduceMotionEnabled error', e);
        if (!cancelled) setReduceMotion(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const logoSource = useMemo(
    () =>
      isDark
        ? require('../../../../assets/images/logo-dark.png')
        : require('../../../../assets/images/logo-light.png'),
    [isDark],
  );

  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.85);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion === null) return;

    if (reduceMotion) {
      opacity.value = withTiming(1, { duration: 250, easing: Easing.out(Easing.ease) });
      scale.value = 1;
    } else {
      opacity.value = withTiming(1, { duration: 500, easing: Easing.out(Easing.ease) });
      scale.value = withSpring(1, { damping: 12, stiffness: 120 }, (finished) => {
        if (finished) {
          pulse.value = withSequence(
            withTiming(1.04, { duration: 700, easing: Easing.inOut(Easing.ease) }),
            withTiming(1, { duration: 700, easing: Easing.inOut(Easing.ease) }),
          );
        }
      });
    }
  }, [reduceMotion, opacity, scale, pulse]);

  useEffect(() => {
    const timer = setTimeout(navigateNext, SPLASH_DURATION_MS);
    return () => clearTimeout(timer);
  }, [navigateNext]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value * pulse.value }],
  }));

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.inner}>
        <Animated.View style={[styles.logoWrapper, logoStyle]}>
          <Image source={logoSource} style={styles.logo} resizeMode="contain" />
        </Animated.View>
      </View>
      <LottieView
        source={require('../../../../assets/animations/nes0eQleDL.json')}
        autoPlay
        loop
        style={styles.lottie}
      />
    </SafeAreaView>
  );
};

const createStyles = (splashBackground: string) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: splashBackground },
    inner: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    logoWrapper: {
      width: '65%',
      aspectRatio: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    logo: { width: '100%', height: '100%' },
    lottie: {
      position: 'absolute',
      bottom: 40,
      width: 90,
      height: 90,
      alignSelf: 'center',
    },
  });

export default SplashScreen;
