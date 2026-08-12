import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../app/theme/ThemeContext';
import { useWishlist } from '../../context/WishlistContext';
import { MappedProduct } from '../../features/products/api/productApi';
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

const DEFAULT_WIDTH = 140;

type Props = {
  product: MappedProduct;
  rank: number;
  width?: number;
};

const formatSoldCount = (count: number): string => {
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k sold`;
  return `${count} sold`;
};

// Purpose-built for the Home screen's horizontal "Best Selling Products"
// row (and the "Best Sellers" grid screen) — deliberately not
// ProductCard(compact): that component is a vertical-grid card (image
// height, name/price row, buttons) and doesn't shrink cleanly to a
// ~140px-wide horizontal tile. This one is sized and laid out for that
// context specifically (rank badge, wishlist, sold count, 2-line name — no
// add-to-cart/buy-now actions, tapping goes straight to product detail).
const BestSellerCard = ({ product, rank, width = DEFAULT_WIDTH }: Props) => {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const wishlisted = isWishlisted(product.id);
  const hasDiscount = !!product.discountPercent && product.discountPercent > 0 && product.retailPrice !== undefined;
  const isOutOfStock = product.stock <= 0;

  const handleToggleWishlist = (e: any) => {
    e.stopPropagation();
    toggleWishlist(product);
  };

  return (
    <TouchableOpacity
      style={[styles.card, { width, backgroundColor: colors.card }]}
      activeOpacity={0.9}
      onPress={() => navigation.navigate('ProductDetail', { productId: product.id })}
    >
      <View style={[styles.imageBox, { width, height: width, backgroundColor: colors.surface }]}>
        <Image source={product.image} style={styles.image} resizeMode="cover" />
        <View style={styles.topLeftBadges}>
          <View style={[styles.rankBadge, { backgroundColor: colors.primary }]}>
            <Text style={styles.rankBadgeText}>#{rank}</Text>
          </View>
          {hasDiscount && (
            <View style={[styles.discountBadge, { backgroundColor: SEMANTIC.danger }]}>
              <Text style={styles.discountBadgeText}>-{product.discountPercent}%</Text>
            </View>
          )}
        </View>
        <TouchableOpacity
          style={styles.wishlistButton}
          onPress={handleToggleWishlist}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons
            name={wishlisted ? 'heart' : 'heart-outline'}
            size={16}
            color={wishlisted ? SEMANTIC.danger : '#FFFFFF'}
          />
        </TouchableOpacity>
        {isOutOfStock && (
          <View style={styles.outOfStockOverlay}>
            <Text style={styles.outOfStockText}>Out of Stock</Text>
          </View>
        )}
      </View>
      <View style={styles.info}>
        <View style={styles.nameBox}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
            {product.name}
          </Text>
        </View>
        <RatingStars rating={product.rating} reviewCount={product.reviewCount} size={11} showCount={false} />
        {product.totalSold > 0 && (
          <Text style={[styles.soldText, { color: colors.textSecondary }]} numberOfLines={1}>
            {formatSoldCount(product.totalSold)}
          </Text>
        )}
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
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    ...shadow(1),
  },
  imageBox: {
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  outOfStockOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  outOfStockText: {
    color: '#FFFFFF',
    fontSize: FONT_SIZE.sm,
    fontWeight: FONT_WEIGHT.bold,
  },
  topLeftBadges: {
    position: 'absolute',
    top: SPACING.xs,
    left: SPACING.xs,
    gap: SPACING.xxs,
    alignItems: 'flex-start',
  },
  rankBadge: {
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
    paddingHorizontal: SPACING.xs,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
  },
  discountBadgeText: {
    color: '#FFFFFF',
    fontSize: FONT_SIZE.xs,
    fontWeight: FONT_WEIGHT.bold,
  },
  wishlistButton: {
    position: 'absolute',
    top: SPACING.xs,
    right: SPACING.xs,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    padding: SPACING.sm,
    gap: SPACING.xxs,
  },
  nameBox: {
    // Reserve exactly 2 lines of height so every card in the horizontal
    // row is the same total height regardless of name length, but
    // bottom-align the text within that box so a short 1-line name sits
    // directly above the rating row instead of leaving a gap beneath it
    // (any slack collapses to padding between the image and the name
    // instead, which reads as intentional rather than a layout bug).
    height: FONT_SIZE.sm * 2.6,
    justifyContent: 'flex-end',
  },
  name: {
    fontSize: FONT_SIZE.sm,
    fontWeight: FONT_WEIGHT.semibold,
  },
  soldText: {
    fontSize: FONT_SIZE.xs,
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
