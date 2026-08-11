import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../app/theme/ThemeContext';
import { Product } from '../../constants/Products';
import { formatPrice } from '../../utils/format';
import RatingStars from '../common/RatingStars';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../app/theme/design';

const CARD_WIDTH = 140;

type Props = {
  product: Product;
  rank: number;
};

// Purpose-built for the Home screen's horizontal "Best Selling Products"
// row — deliberately not ProductCard(compact): that component is a
// vertical-grid card (image height, name/price row, buttons) and doesn't
// shrink cleanly to a ~140px-wide horizontal tile. This one is sized and
// laid out for that context specifically (rank badge, 2-line name, no
// add-to-cart/wishlist actions — tapping goes straight to product detail).
const BestSellerCard = ({ product, rank }: Props) => {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const hasDiscount = !!product.discountPercent && product.discountPercent > 0 && product.retailPrice !== undefined;

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card }]}
      activeOpacity={0.9}
      onPress={() => navigation.navigate('ProductDetail', { productId: product.id })}
    >
      <View style={[styles.imageBox, { backgroundColor: colors.surface }]}>
        <Image source={product.image} style={styles.image} resizeMode="cover" />
        <View style={[styles.rankBadge, { backgroundColor: colors.primary }]}>
          <Text style={styles.rankBadgeText}>#{rank}</Text>
        </View>
        {hasDiscount && (
          <View style={[styles.discountBadge, { backgroundColor: SEMANTIC.danger }]}>
            <Text style={styles.discountBadgeText}>-{product.discountPercent}%</Text>
          </View>
        )}
      </View>
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
          {product.name}
        </Text>
        <RatingStars rating={product.rating} reviewCount={product.reviewCount} size={11} showCount={false} />
        <View style={styles.priceRow}>
          <Text style={[styles.price, { color: colors.primary }]} numberOfLines={1}>
            {formatPrice(product.priceNum)}
          </Text>
          {hasDiscount && (
            <Text style={[styles.oldPrice, { color: colors.textSecondary }]} numberOfLines={1}>
              {formatPrice(product.retailPrice!)}
            </Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    ...shadow(1),
  },
  imageBox: {
    width: CARD_WIDTH,
    height: CARD_WIDTH,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  rankBadge: {
    position: 'absolute',
    top: SPACING.xs,
    left: SPACING.xs,
    paddingHorizontal: SPACING.xs,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
  },
  rankBadgeText: {
    color: '#FFFFFF',
    fontSize: FONT_SIZE.xs,
    fontWeight: FONT_WEIGHT.bold,
  },
  discountBadge: {
    position: 'absolute',
    top: SPACING.xs,
    right: SPACING.xs,
    paddingHorizontal: SPACING.xs,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
  },
  discountBadgeText: {
    color: '#FFFFFF',
    fontSize: FONT_SIZE.xs,
    fontWeight: FONT_WEIGHT.bold,
  },
  info: {
    padding: SPACING.sm,
    gap: SPACING.xxs,
  },
  name: {
    fontSize: FONT_SIZE.sm,
    fontWeight: FONT_WEIGHT.semibold,
    minHeight: FONT_SIZE.sm * 2.6,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACING.xs,
    marginTop: SPACING.xxs,
  },
  price: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.bold,
  },
  oldPrice: {
    fontSize: FONT_SIZE.xs,
    textDecorationLine: 'line-through',
  },
});

export default React.memo(BestSellerCard);
