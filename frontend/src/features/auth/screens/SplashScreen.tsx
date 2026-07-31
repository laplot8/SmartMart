import React, {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import {
  AccessibilityInfo,
  Animated,
  Image,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Video from 'react-native-video';
import LottieView from 'lottie-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useTheme } from '../../../app/theme/ThemeContext';
import { logger } from '../../../utils/logger';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

const SPLASH_MAX_DURATION_MS = 3000;
const VIDEO_READY_TIMEOUT_MS = 1200;

const BACKGROUND_FADE_MS = 400;
const VIDEO_FADE_MS = 150;
const CURRENT_USER_KEY = '@current_user_id';

interface SequenceState {
  videoReady: boolean;
  videoFailed: boolean;
  videoEnded: boolean;
  lottieReady: boolean;
  lottieStarted: boolean;
}

type SequenceAction =
  | { type: 'VIDEO_LOADED' }
  | { type: 'VIDEO_ERRORED' }
  | { type: 'VIDEO_ENDED' }
  | { type: 'VIDEO_TIMED_OUT' }
  | { type: 'LOTTIE_LOADED' }
  | { type: 'LOTTIE_STARTED' };

const initialSequenceState: SequenceState = {
  videoReady: false,
  videoFailed: false,
  videoEnded: false,
  lottieReady: false,
  lottieStarted: false,
};

function sequenceReducer(
  state: SequenceState,
  action: SequenceAction,
): SequenceState {
  switch (action.type) {
    case 'VIDEO_LOADED':
      return state.videoReady ? state : { ...state, videoReady: true };
    case 'VIDEO_ERRORED':
      return {
        ...state,
        videoReady: true,
        videoFailed: true,
        videoEnded: true,
      };
    case 'VIDEO_ENDED':
      return state.videoEnded ? state : { ...state, videoEnded: true };
    case 'VIDEO_TIMED_OUT':
      return state.videoReady ? state : { ...state, videoReady: true };
    case 'LOTTIE_LOADED':
      return state.lottieReady ? state : { ...state, lottieReady: true };
    case 'LOTTIE_STARTED':
      return { ...state, lottieStarted: true };
    default:
      return state;
  }
}

function useSplashSequence() {
  const [state, dispatch] = useReducer(sequenceReducer, initialSequenceState);
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const dispatchIfMounted = useCallback((action: SequenceAction) => {
    if (isMountedRef.current) dispatch(action);
  }, []);

  useEffect(() => {
    if (state.videoReady) return;
    const timer = setTimeout(
      () => dispatchIfMounted({ type: 'VIDEO_TIMED_OUT' }),
      VIDEO_READY_TIMEOUT_MS,
    );
    return () => clearTimeout(timer);
  }, [state.videoReady, dispatchIfMounted]);

  const shouldStartLottie =
    state.videoReady && state.lottieReady && !state.lottieStarted;

  return { state, dispatch: dispatchIfMounted, shouldStartLottie };
}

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

    AsyncStorage.getItem(CURRENT_USER_KEY)
      .catch(e => {
        logger.error('SplashScreen: getCurrentUser error', e);
        return null;
      })
      .then(async userId => {
        if (!isMountedRef.current) return;
        if (userId) {
          let role: string | undefined;
          try {
            const { loadStoredAuth } = await import('../../../features/auth/api/authApi');
            role = (await loadStoredAuth())?.role;
          } catch (e) {
            logger.error('SplashScreen: loadStoredAuth error', e);
          }
          if (!isMountedRef.current) return;
          if (role === 'seller') {
            navigation.replace('Seller');
          } else if (role === 'admin') {
            navigation.replace('Admin');
          } else {
            navigation.replace('Main');
          }
        } else {
          navigation.replace('Login', {});
        }
      });
  }, [navigation]);
}

const SplashScreen = ({ navigation }: Props) => {
  const { isDark } = useTheme();
  const splashBackground = isDark ? '#000000' : '#FFFFFF';
  const styles = useMemo(
    () => createStyles(splashBackground),
    [splashBackground],
  );

  const lottieRef = useRef<LottieView>(null);
  const bgFade = useRef(new Animated.Value(0)).current;
  const videoOpacity = useRef(new Animated.Value(0)).current;

  const { state: seq, dispatch, shouldStartLottie } = useSplashSequence();
  const navigateNext = useSplashNavigation(navigation);

  const reduceMotionRef = useRef(false);
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then(enabled => {
        if (!cancelled) reduceMotionRef.current = enabled;
      })
      .catch(e => logger.error('SplashScreen: isReduceMotionEnabled error', e));
    return () => {
      cancelled = true;
    };
  }, []);

  const videoSource = useMemo(
    () =>
      isDark
        ? require('../../../../assets/animations/logo-dark.mp4')
        : require('../../../../assets/animations/logo-light.mp4'),
    [isDark],
  );
  const fallbackLogoSource = useMemo(
    () =>
      isDark
        ? require('../../../../assets/images/logo-square-dark.png')
        : require('../../../../assets/images/logo-square-light.png'),
    [isDark],
  );

  useEffect(() => {
    Animated.timing(bgFade, {
      toValue: 1,
      duration: BACKGROUND_FADE_MS,
      useNativeDriver: true,
    }).start();
  }, [bgFade]);

  useEffect(() => {
    const timer = setTimeout(navigateNext, SPLASH_MAX_DURATION_MS);
    return () => clearTimeout(timer);
  }, [navigateNext]);

  useEffect(() => {
    if (seq.videoEnded) navigateNext();
  }, [seq.videoEnded, navigateNext]);

  useEffect(() => {
    if (!shouldStartLottie) return;
    lottieRef.current?.play();
    dispatch({ type: 'LOTTIE_STARTED' });
  }, [shouldStartLottie, dispatch]);

  useEffect(() => {
    if (!seq.videoReady) return;
    Animated.timing(videoOpacity, {
      toValue: 1,
      duration: VIDEO_FADE_MS,
      useNativeDriver: true,
    }).start();
  }, [seq.videoReady, videoOpacity]);

  const handleVideoLoad = useCallback(
    () => dispatch({ type: 'VIDEO_LOADED' }),
    [dispatch],
  );
  const handleVideoError = useCallback(
    () => dispatch({ type: 'VIDEO_ERRORED' }),
    [dispatch],
  );
  const handleVideoEnd = useCallback(
    () => dispatch({ type: 'VIDEO_ENDED' }),
    [dispatch],
  );
  const handleLottieLoaded = useCallback(
    () => dispatch({ type: 'LOTTIE_LOADED' }),
    [dispatch],
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { opacity: bgFade, backgroundColor: splashBackground },
        ]}
        pointerEvents="none"
      />
      <View style={styles.inner}>
        <Animated.View style={[styles.videoWrapper, { opacity: videoOpacity }]}>
          {seq.videoFailed ? (
            <Image
              source={fallbackLogoSource}
              style={styles.fallbackLogo}
              resizeMode="contain"
            />
          ) : (
            <Video
              source={videoSource}
              style={styles.video}
              resizeMode="contain"
              muted
              repeat={false}
              paused={!seq.videoReady}
              playInBackground={false}
              ignoreSilentSwitch="ignore"
              onError={handleVideoError}
              onLoad={handleVideoLoad}
              onEnd={handleVideoEnd}
            />
          )}
        </Animated.View>
      </View>
      <LottieView
        ref={lottieRef}
        source={require('../../../../assets/animations/nes0eQleDL.json')}
        autoPlay={false}
        loop
        onAnimationLoaded={handleLottieLoaded}
        style={styles.lottie}
      />
    </SafeAreaView>
  );
};

const createStyles = (splashBackground: string) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: splashBackground },
    inner: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    videoWrapper: {
      width: '90%',
      height: 280,
      alignItems: 'center',
      justifyContent: 'center',
    },
    video: { width: '100%', height: '100%' },
    fallbackLogo: { width: 160, height: 160 },
    lottie: {
      position: 'absolute',
      bottom: 40,
      width: 110,
      height: 110,
      alignSelf: 'center',
    },
  });

export default SplashScreen;
