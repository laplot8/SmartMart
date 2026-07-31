import React, { useEffect, useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../app/theme/ThemeContext';
import { useCart } from '../../context/CartContext';
import { Product } from '../../constants/Products';
import { showToast } from '../../utils/toast';
import { formatPrice } from '../../utils/format';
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
};

const ProductCard = ({ product, compact = false }: Props) => {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation<any>();
  const { addToCart } = useCart();
  const [stockLoaded, setStockLoaded] = useState(false);
  const [currentStock, setCurrentStock] = useState(product.stock);

  useEffect(() => {
    const loadStock = async () => {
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
      } finally {
        setStockLoaded(true);
      }
    };
    loadStock();
  }, [product.id]);

  if (!stockLoaded) return null;

  const isOutOfStock = currentStock <= 0;
  const isLowStock = currentStock > 0 && currentStock <= 5;

  const handleAddToCart = (e: any) => {
    e.stopPropagation();
    if (isOutOfStock) {
      showToast.error('This product is out of stock.');
      return;
    }
    addToCart(product, 1);
    showToast.success(`${product.name} added to cart.`);
  };

  const handleBuyNow = (e: any) => {
    e.stopPropagation();
    if (isOutOfStock) {
      showToast.error('This product is out of stock.');
      return;
    }
    navigation.navigate('Checkout', {
      mode: 'buynow',
      product,
      quantity: 1,
    });
  };

  const handleNavigateToDetail = () => {
    navigation.navigate('ProductDetail', { productId: product.id });
  };

  const renderStars = (rating: number) => {
    const fullStars = Math.floor(rating);
    const hasHalf = rating - fullStars >= 0.5;
    const emptyStars = 5 - fullStars - (hasHalf ? 1 : 0);
    return (
      <View style={styles.ratingRow}>
        {Array(fullStars)
          .fill(null)
          .map((_, i) => (
            <Ionicons
              key={`full-${i}`}
              name="star"
              size={14}
              color={SEMANTIC.star}
              style={styles.ratingIcon}
            />
          ))}
        {hasHalf && (
          <Ionicons
            name="star-half"
            size={14}
            color={SEMANTIC.star}
            style={styles.ratingIcon}
          />
        )}
        {Array(emptyStars)
          .fill(null)
          .map((_, i) => (
            <Ionicons
              key={`empty-${i}`}
              name="star-outline"
              size={14}
              color={SEMANTIC.star}
              style={styles.ratingIcon}
            />
          ))}
        <Text style={[styles.ratingText, { color: colors.textSecondary }]}>
          {rating.toFixed(1)}
        </Text>
      </View>
    );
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
        {isOutOfStock && (
          <View style={styles.outOfStockOverlay}>
            <Text style={styles.outOfStockText}>Out of Stock</Text>
          </View>
        )}
      </View>
      <View style={styles.info}>
        <View style={styles.namePriceRow}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {product.name}
          </Text>
          <Text style={[styles.price, { color: colors.primary }]}>
            {formatPrice(product.priceNum)}
          </Text>
        </View>
        {renderStars(product.rating)}
        {!compact && (
          <View style={styles.buttonsRow}>
            <TouchableOpacity
              style={[
                styles.addToCartButton,
                {
                  backgroundColor: isOutOfStock
                    ? colors.border
                    : colors.primary,
                },
              ]}
              onPress={handleAddToCart}
              disabled={isOutOfStock}
              activeOpacity={0.8}
            >
              <Text style={[styles.buttonText, { color: colors.primaryText }]}>
                {isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
              </Text>
            </TouchableOpacity>
            {!isOutOfStock && (
              <TouchableOpacity
                style={[styles.buyNowButton, { borderColor: colors.primary }]}
                onPress={handleBuyNow}
                activeOpacity={0.8}
              >
                <Text style={[styles.buyNowText, { color: colors.primary }]}>
                  Buy Now
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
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
  info: {
    padding: SPACING.md,
  },
  namePriceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  name: {
    flex: 1,
    fontSize: FONT_SIZE.lg,
    fontWeight: FONT_WEIGHT.semibold,
    marginRight: SPACING.sm,
  },
  price: {
    fontSize: FONT_SIZE.xl,
    fontWeight: FONT_WEIGHT.bold,
  },
  stockBadge: {
    position: 'absolute',
    top: SPACING.sm,
    left: SPACING.sm,
    zIndex: 2,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xxs,
    borderRadius: RADIUS.xs,
  },
  stockText: {
    fontSize: FONT_SIZE.sm,
    fontWeight: FONT_WEIGHT.semibold,
  },
  buttonsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  addToCartButton: {
    flex: 1,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  buyNowButton: {
    flex: 1,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    borderWidth: 1.5,
  },
  buttonText: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.semibold,
  },
  buyNowText: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.semibold,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  ratingIcon: {
    marginRight: SPACING.xxs,
  },
  ratingText: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.semibold,
    marginLeft: SPACING.sm,
    
  },
});

export default React.memo(ProductCard);
