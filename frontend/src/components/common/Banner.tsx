import React, { useState, useEffect } from 'react';
import { View, Text, Image, StyleSheet, useWindowDimensions, ImageSourcePropType } from 'react-native';
import Carousel from 'react-native-reanimated-carousel';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';
import { useLanguage } from '../../context/LanguageContext';
import { useConnectivity } from '../../context/ConnectivityContext';
import { bannerApi } from '../../features/banners/api/bannerApi';
import { logger, isNetworkError } from '../../utils/logger';

// Shown only when the admin hasn't uploaded any banners yet, so the home
// screen never shows an empty carousel.
const fallbackBannerImages: ImageSourcePropType[] = [
  require('../../../assets/images/banner-1.png'),
  require('../../../assets/images/banner-4.png'),
  require('../../../assets/images/banner-5.png'),
];

interface BannerProps {
  // Bump this (e.g. from the Home screen's pull-to-refresh) to force a
  // re-fetch — banners otherwise only load once on mount, so a newly
  // admin-uploaded banner wouldn't appear on an already-open Home screen
  // (tab screens stay mounted) without this.
  refreshKey?: number;
}

const Banner = ({ refreshKey }: BannerProps = {}) => {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const { t } = useLanguage();
  const { status } = useConnectivity();
  const [images, setImages] = useState<(ImageSourcePropType | { uri: string })[]>(fallbackBannerImages);
  // True only when banners genuinely couldn't be fetched because of
  // connectivity (device offline / server unreachable) — never for "the
  // admin hasn't configured any banners", which is a legitimate empty state
  // handled by fallbackBannerImages above.
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let cancelled = false;
    bannerApi
      .list()
      .then(res => {
        if (cancelled) return;
        const banners = res.data.banners;
        setImages(banners.length > 0 ? banners.map(b => ({ uri: b.imageUrl })) : fallbackBannerImages);
        setOffline(false);
      })
      .catch(e => {
        logger.error('Banner: fetch error', e);
        if (cancelled) return;
        // A network-level failure (no response at all — offline, server
        // unreachable, host switched) must never be disguised as real
        // content: the bundled marketing images are indistinguishable from
        // genuine admin-uploaded banners, so showing them here would make
        // "can't reach the server" look identical to "here are today's
        // banners." Any other failure (e.g. a genuine 500 from a reachable
        // server) keeps the previous behavior of falling back to the
        // marketing images, since that isn't a connectivity problem.
        if (isNetworkError(e)) {
          setOffline(true);
        } else {
          setImages(fallbackBannerImages);
          setOffline(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  // The shared HTTP client parks a failed GET while offline and can hold it
  // pending for up to ~30s waiting to auto-replay it, so waiting on that
  // promise alone would leave the carousel showing nothing wrong (or a
  // pending fallback) for a long time. ConnectivityContext already knows the
  // device/server state independently and continuously, so use it directly
  // to flip to the offline placeholder immediately, and clear it as soon as
  // connectivity is reported healthy again (the in-flight fetch above will
  // then resolve normally and replace it with real content).
  useEffect(() => {
    if (status !== 'online') {
      setOffline(true);
    } else {
      setOffline(false);
    }
  }, [status]);

  if (offline) {
    return (
      <View
        style={[
          styles.container,
          styles.offlineContainer,
          {
            marginHorizontal: SPACING.screen,
            marginTop: SPACING.sm,
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <Ionicons name="cloud-offline-outline" size={28} color={colors.textSecondary} />
        <Text style={[styles.offlineText, { color: colors.textSecondary }]}>
          {t('connectivity.loadFailed')}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        { marginHorizontal: SPACING.screen, marginTop: SPACING.sm },
      ]}
    >
      <Carousel
        loop
        width={width - SPACING.screen * 2}
        height={150}
        autoPlay
        autoPlayInterval={3000}
        scrollAnimationDuration={1000}
        data={images}
        renderItem={({ item }: { item: ImageSourcePropType | { uri: string } }) => (
          <View style={[styles.bannerWrapper, { backgroundColor: colors.surface }]}>
            <Image
              source={item}
              style={styles.banner}
              resizeMode="cover"
            />
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: SPACING.xs,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  bannerWrapper: {
    width: '100%',
    height: '100%',
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  banner: {
    width: '100%',
    height: 150,
    borderRadius: RADIUS.md,
  },
  offlineContainer: {
    height: 150,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  offlineText: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.medium,
    textAlign: 'center',
    paddingHorizontal: SPACING.xl,
  },
});

export default Banner;
