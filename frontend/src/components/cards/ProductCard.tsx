import React, { useEffect, useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../app/theme/ThemeContext';
import { useWishlist } from '../../context/WishlistContext';
import { Product } from '../../constants/Products';
import { formatPrice } from '../../utils/format';
import RatingStars from '../common/RatingStars';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../app/theme/design';
import { logger } from '../../utils/logger';

type Props = {
  product: Product;
  compact?: boolean;
  // Fired right before navigating to the product's detail screen — lets a
  // caller (e.g. Search) record a side-effect (like "this search led to an
  // open") without owning navigation itself.
  onOpen?: () => void;
};

const ProductCard = ({ product, compact = false, onOpen }: Props) => {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation<any>();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const wishlisted = isWishlisted(product.id);
  const [currentStock, setCurrentStock] = useState(product.stock);

  useEffect(() => {
    setCurrentStock(product.stock);
    // Guest-only local stock override (see utils/stock.ts) — applied
    // non-blockingly so the card never has to wait on it to render.
    const loadStockOverride = async () => {
      try {
        const stockJson = await AsyncStorage.getItem('@product_stock');
        if (stockJson) {
          const stockOverrides = JSON.parse(stockJson);
          if (stockOverrides[product.id] !== undefined) {
            setCurrentStock(stockOverrides[product.id]);
          }
        }
      } catch (error) {
        logger.error('Error loading stock override:', error);
      }
    };
    loadStockOverride();
  }, [product.id, product.stock]);

  const isOutOfStock = currentStock <= 0;
  const isLowStock = currentStock > 0 && currentStock <= 5;
  const hasDiscount = !!product.discountPercent && product.discountPercent > 0 && product.retailPrice !== undefined;

  const handleToggleWishlist = (e: any) => {
    e.stopPropagation();
    toggleWishlist(product);
  };

  const handleNavigateToDetail = () => {
    onOpen?.();
    navigation.navigate('ProductDetail', { productId: product.id });
  };

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card }]}
      activeOpacity={0.9}
      onPress={handleNavigateToDetail}
    >
      <View
        style={[
          styles.imageContainer,
          { backgroundColor: colors.surface },
          compact && styles.imageContainerCompact,
        ]}
      >
        <Image source={product.image} style={styles.image} resizeMode="cover" />
        <TouchableOpacity
          style={styles.wishlistButton}
          onPress={handleToggleWishlist}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons
            name={wishlisted ? 'heart' : 'heart-outline'}
            size={18}
            color={wishlisted ? SEMANTIC.danger : '#FFFFFF'}
          />
        </TouchableOpacity>
        <View style={styles.topLeftBadges}>
          {hasDiscount && (
            <View style={[styles.discountBadge, { backgroundColor: SEMANTIC.danger }]}>
              <Text style={styles.discountBadgeText}>-{product.discountPercent}%</Text>
            </View>
          )}
          {!compact && isLowStock && !isOutOfStock && (
            <View
              style={[
                styles.stockBadge,
                { backgroundColor: isDark ? SEMANTIC.warning + '1A' : SEMANTIC.warningBg },
              ]}
            >
              <Text
                style={[
                  styles.stockText,
                  { color: isDark ? SEMANTIC.warning : SEMANTIC.warningText },
                ]}
              >
                Only {currentStock} left
              </Text>
            </View>
          )}
        </View>
        {isOutOfStock && (
          <View style={styles.outOfStockOverlay}>
            <Text style={styles.outOfStockText}>Out of Stock</Text>
          </View>
        )}
      </View>
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {product.name}
        </Text>
        <View style={styles.ratingRow}>
          <RatingStars rating={product.rating} reviewCount={product.reviewCount} size={13} />
        </View>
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
    width: '100%',
    borderRadius: RADIUS.md,
    marginVertical: SPACING.xs,
    overflow: 'hidden',
    ...shadow(2),
  },
  imageContainer: {
    width: '100%',
    height: 160,
    position: 'relative',
  },
  imageContainerCompact: {
    height: 132,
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
    fontSize: FONT_SIZE.lg,
    fontWeight: FONT_WEIGHT.bold,
  },
  wishlistButton: {
    position: 'absolute',
    top: SPACING.sm,
    right: SPACING.sm,
    zIndex: 2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    padding: SPACING.md,
  },
  name: {
    fontSize: FONT_SIZE.lg,
    fontWeight: FONT_WEIGHT.semibold,
    marginBottom: SPACING.xs,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACING.xs,
  },
  price: {
    fontSize: FONT_SIZE.xl,
    fontWeight: FONT_WEIGHT.bold,
  },
  oldPrice: {
    fontSize: FONT_SIZE.sm,
    textDecorationLine: 'line-through',
  },
  topLeftBadges: {
    position: 'absolute',
    top: SPACING.sm,
    left: SPACING.sm,
    zIndex: 2,
    gap: SPACING.xxs,
    alignItems: 'flex-start',
  },
  discountBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xxs,
    borderRadius: RADIUS.xs,
  },
  discountBadgeText: {
    fontSize: FONT_SIZE.sm,
    fontWeight: FONT_WEIGHT.bold,
    color: '#FFFFFF',
  },
  stockBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xxs,
    borderRadius: RADIUS.xs,
  },
  stockText: {
    fontSize: FONT_SIZE.sm,
    fontWeight: FONT_WEIGHT.semibold,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
});

export default React.memo(ProductCard);
