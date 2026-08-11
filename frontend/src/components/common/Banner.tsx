import React, { useState, useEffect } from 'react';
import { View, Image, StyleSheet, useWindowDimensions, ImageSourcePropType } from 'react-native';
import Carousel from 'react-native-reanimated-carousel';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS } from '../../app/theme/design';
import { bannerApi } from '../../features/banners/api/bannerApi';
import { logger } from '../../utils/logger';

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
  const [images, setImages] = useState<(ImageSourcePropType | { uri: string })[]>(fallbackBannerImages);

  useEffect(() => {
    bannerApi
      .list()
      .then(res => {
        const banners = res.data.banners;
        setImages(banners.length > 0 ? banners.map(b => ({ uri: b.imageUrl })) : fallbackBannerImages);
      })
      .catch(e => logger.error('Banner: fetch error', e));
  }, [refreshKey]);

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
});

export default Banner;
