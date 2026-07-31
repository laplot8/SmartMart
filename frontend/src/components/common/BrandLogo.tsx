import React from 'react';
import { Image, StyleSheet } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';

interface BrandLogoProps {
  size?: number;
}


const BrandLogo = ({ size = 70 }: BrandLogoProps) => {
  const { isDark } = useTheme();
  return (
    <Image
      source={
        isDark
          ? require('../../../assets/images/logo-square-dark.png')
          : require('../../../assets/images/logo-square-light.png')
      }
      style={[styles.logo, { width: size, height: size }]}
      resizeMode="contain"
    />
  );
};

const styles = StyleSheet.create({
  logo: {
    width: 70,
    height: 70,
  },
});

export default BrandLogo;
