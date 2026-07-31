import React from 'react';
import { View, Image, StyleSheet, useWindowDimensions } from 'react-native';
import Carousel from 'react-native-reanimated-carousel';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS } from '../../app/theme/design';

const bannerImages = [
  require('../../../assets/images/banner-1.png'),
  require('../../../assets/images/banner-4.png'),
  require('../../../assets/images/banner-5.png'),
];

const Banner = () => {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();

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
        data={bannerImages}
        renderItem={({ item }: { item: any }) => (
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
