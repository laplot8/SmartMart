import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, shadow } from '../../app/theme/design';
import Skeleton from './Skeleton';

interface ProductCardSkeletonProps {
  width?: number;
  imageHeight?: number;
}

/** Mirrors ProductCard/BestSellerCard's shape: image block + name/price lines. */
const ProductCardSkeleton: React.FC<ProductCardSkeletonProps> = ({ width, imageHeight = 160 }) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card }, width ? { width } : null]}>
      <Skeleton height={imageHeight} borderRadius={0} />
      <View style={styles.info}>
        <Skeleton width="85%" height={13} />
        <Skeleton width="50%" height={11} style={{ marginTop: SPACING.xs }} />
        <Skeleton width="35%" height={15} style={{ marginTop: SPACING.sm }} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.md,
    marginVertical: SPACING.xs,
    overflow: 'hidden',
    ...shadow(2),
  },
  info: {
    padding: SPACING.sm,
  },
});

export default ProductCardSkeleton;
