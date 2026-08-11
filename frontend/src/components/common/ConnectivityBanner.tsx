import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useConnectivity } from '../../context/ConnectivityContext';
import { useLanguage } from '../../context/LanguageContext';
import { FONT_SIZE, FONT_WEIGHT, SPACING, SEMANTIC } from '../../app/theme/design';

/**
 * Global connectivity banner, the production-standard way to tell the user
 * why their screen is empty/loading: "No internet connection" when the
 * device is offline, "Can't reach server" when the device is online but the
 * API is unreachable. Slides in/out smoothly, sits above every screen, and
 * never blocks touches.
 */
const ConnectivityBanner = () => {
  const { status } = useConnectivity();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const bannerHeight = insets.top + 44;
  const translateY = useRef(new Animated.Value(-bannerHeight)).current;

  const isOffline = status !== 'online';

  useEffect(() => {
    Animated.timing(translateY, {
      toValue: isOffline ? 0 : -bannerHeight,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [isOffline, translateY, bannerHeight]);

  if (!isOffline) return null;

  const isServerUnreachable = status === 'server-unreachable';
  const backgroundColor = isServerUnreachable ? SEMANTIC.warning : SEMANTIC.danger;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.banner,
        { transform: [{ translateY }], backgroundColor },
        { paddingTop: insets.top + SPACING.sm },
      ]}
    >
      <Text style={styles.text}>
        {isServerUnreachable ? t('connectivity.serverUnreachable') : t('connectivity.deviceOffline')}
      </Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    paddingBottom: SPACING.sm,
    alignItems: 'center',
  },
  text: {
    color: '#FFFFFF',
    fontSize: FONT_SIZE.sm,
    fontWeight: FONT_WEIGHT.semibold,
  },
});

export default ConnectivityBanner;
