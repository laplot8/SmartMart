import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { useCart } from '../../../context/CartContext';
import { useWishlist } from '../../../context/WishlistContext';
import { useAuth } from '../../../context/AuthContext';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import ScreenHeader from '../../../components/common/ScreenHeader';
import ErrorState from '../../../components/common/ErrorState';
import RatingStars from '../../../components/common/RatingStars';
import Button from '../../../components/buttons/Button';
import QuantitySelector from '../../../components/forms/QuantitySelector';
import AddToCartAnimation from '../../../components/animations/AddToCartAnimation';
import AnimatedScreenWrapper from '../../../components/animations/AnimatedScreenWrapper';
import { showToast } from '../../../utils/toast';
import { formatPrice } from '../../../utils/format';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  FONT_LINE_HEIGHT,
  SEMANTIC,
} from '../../../app/theme/design';
import { logger } from '../../../utils/logger';
import { productApi, mapProduct, MappedProduct } from '../api/productApi';

type Props = NativeStackScreenProps<RootStackParamList, 'ProductDetail'>;

const ProductDetailScreen = ({ navigation, route }: Props) => {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { isAuthenticated } = useAuth();
  const productId = route.params?.productId;
  const [product, setProduct] = useState<MappedProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedColor, setSelectedColor] = useState<string | undefined>(undefined);
  const [showCartAnim, setShowCartAnim] = useState(false);
  const [animProductName, setAnimProductName] = useState('');
  const imageListRef = useRef<FlatList | null>(null);

  const fetchProduct = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    setError(false);
    try {
      const res = await productApi.getById(productId);
      setProduct(mapProduct(res.data.product));
    } catch (e) {
      logger.error('ProductDetailScreen: fetch product error', e);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    fetchProduct();
  }, [fetchProduct]);

  // Default to the first color once the product loads (or when its variant
  // list actually changes, e.g. pull-to-refresh returning a different set of
  // colors) — keyed on the joined color list rather than the `variants`
  // array reference itself, since that's a new object on every fetch even
  // when the colors are unchanged, which would otherwise reset the user's
  // manually-selected color on every pull-to-refresh.
  const variantColorsKey = product?.variants?.map((v) => v.color).join('|');
  useEffect(() => {
    setSelectedColor(product?.variants?.[0]?.color);
    setActiveImageIndex(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, variantColorsKey]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchProduct();
    }, [fetchProduct]),
  );

  const renderImageItem = useCallback(
    ({ item, index }: { item: any; index: number }) => (
      <TouchableOpacity
        style={[
          styles.thumbnail,
          {
            borderColor:
              index === activeImageIndex ? colors.primary : colors.border,
            backgroundColor: colors.surface,
          },
        ]}
        onPress={() => {
          setActiveImageIndex(index);
          imageListRef.current?.scrollToIndex({ index, animated: true });
        }}
        activeOpacity={0.7}
      >
        <Image source={item} style={styles.thumbnailImage} resizeMode="contain" />
      </TouchableOpacity>
    ),
    [colors, styles, activeImageIndex, imageListRef, setActiveImageIndex],
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, styles.centerContent]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Product" />
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
      </SafeAreaView>
    );
  }

  if (error || !product) {
    return (
      <SafeAreaView style={[styles.container, styles.centerContent]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Product" />
        <ErrorState
          title="Could not load product"
          message="Something went wrong while loading this product. Please try again."
          onRetry={fetchProduct}
        />
      </SafeAreaView>
    );
  }

  const activeVariant = product.variants?.find((v) => v.color === selectedColor);
  const images =
    activeVariant?.images.length
      ? activeVariant.images
      : product.images && product.images.length > 0
      ? product.images
      : [product.image];
  const effectivePriceNum =
    activeVariant && product.hasVariantPricing && activeVariant.priceOverride != null
      ? activeVariant.priceOverride
      : product.priceNum;
  const currentStock = activeVariant?.stock ?? product.stock ?? 0;
  const isOutOfStock = currentStock <= 0;
  const subtotal = effectivePriceNum * quantity;
  // The retail/discount styling only applies to the product's own base
  // price — a variant with its own priceOverride is shown flat, without a
  // "% off" badge that would otherwise be comparing against the wrong base.
  const hasDiscount =
    !activeVariant?.priceOverride &&
    (product.discountPercent ?? 0) > 0 &&
    product.retailPrice !== undefined;

  // Carries the selected color (and the variant-resolved price/image) into
  // the cart/checkout product snapshot — orderService re-derives the real
  // price server-side from the product+color regardless, this is just what
  // the cart/checkout UI displays before that happens.
  const productForCart = selectedColor
    ? { ...product, selectedColor, priceNum: effectivePriceNum, price: formatPrice(effectivePriceNum), image: images[0] }
    : product;

  const handleAddToCart = () => {
    if (isOutOfStock) {
      showToast.error('This product is out of stock.');
      return;
    }
    addToCart(productForCart, quantity);
    setAnimProductName(product.name);
    setShowCartAnim(true);
  };

  const handleBuyNow = () => {
    if (isOutOfStock) {
      showToast.error('This product is out of stock.');
      return;
    }
    navigation.navigate('Checkout', {
      mode: 'buynow',
      product: productForCart,
      quantity,
    });
  };

  const handleViewReviews = () => {
    navigation.navigate('Reviews', {
      productId,
      productName: product.name,
    });
  };

  const handleReportProduct = () => {
    if (!isAuthenticated) {
      showAlert({
        title: 'Login Required',
        message: 'Please login or create an account to report a product.',
        variant: 'default',
        actions: [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Sign In',
            onPress: () => navigation.navigate('Login', { from: 'ReportProduct', returnTo: 'ProductDetail' }),
          },
        ],
      });
      return;
    }
    navigation.navigate('ReportProduct', {
      productId,
      productName: product.name,
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScreenHeader
        title={product.name}
        right={
          <TouchableOpacity
            onPress={() => toggleWishlist(product)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons
              name={isWishlisted(product.id) ? 'heart' : 'heart-outline'}
              size={24}
              color={isWishlisted(product.id) ? SEMANTIC.danger : colors.primary}
            />
          </TouchableOpacity>
        }
      />

      <AddToCartAnimation
        visible={showCartAnim}
        productName={animProductName}
        onFinish={() => setShowCartAnim(false)}
      />

      <AnimatedScreenWrapper delay={0} duration={200}>
      <ModalScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View
          style={[
            styles.mainImageContainer,
            { backgroundColor: colors.surface },
          ]}
        >
          <Image
            source={images[activeImageIndex]}
            style={styles.mainImage}
            resizeMode="cover"
          />
          {isOutOfStock && (
            <View style={styles.outOfStockOverlay}>
              <Text style={styles.outOfStockText}>Out of Stock</Text>
            </View>
          )}
        </View>

        {images.length > 1 && (
          <View style={styles.thumbnailRow}>
            <FlatList
              ref={imageListRef}
              data={images}
              horizontal
              keyExtractor={(_, index) => `thumb-${index}`}
              renderItem={renderImageItem}
              initialNumToRender={images.length}
              removeClippedSubviews={true}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbnailList}
            />
          </View>
        )}

        <View style={styles.infoSection}>
          <View style={styles.categoryRow}>
            <View
              style={[
                styles.categoryBadge,
                { backgroundColor: colors.surface },
              ]}
            >
              <Text style={[styles.categoryText, { color: colors.primary }]}>
                {product.category}
              </Text>
            </View>
            {isOutOfStock ? (
              <View
                style={[
                  styles.stockBadge,
                  {
                    backgroundColor: isDark
                      ? SEMANTIC.danger + '1A'
                      : SEMANTIC.dangerBg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.stockText,
                    { color: isDark ? SEMANTIC.danger : SEMANTIC.dangerText },
                  ]}
                >
                  Out of Stock
                </Text>
              </View>
            ) : currentStock <= 10 ? (
              <View
                style={[
                  styles.stockBadge,
                  {
                    backgroundColor: isDark
                      ? SEMANTIC.warning + '1A'
                      : SEMANTIC.warningBg,
                  },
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
            ) : (
              <View
                style={[
                  styles.stockBadge,
                  {
                    backgroundColor: isDark
                      ? SEMANTIC.success + '1A'
                      : SEMANTIC.successBg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.stockText,
                    { color: isDark ? SEMANTIC.success : SEMANTIC.successText },
                  ]}
                >
                  In Stock
                </Text>
              </View>
            )}
          </View>

          <Text style={[styles.name, { color: colors.text }]}>
            {product.name}
          </Text>

          <Text style={[styles.brand, { color: colors.textSecondary }]}>
            by {product.brand}
          </Text>

          {product.variants && product.variants.length > 0 ? (
            <View style={styles.colorSection}>
              <Text style={[styles.sectionLabel, { color: colors.text }]}>
                Color{selectedColor ? `: ${selectedColor}` : ''}
              </Text>
              <View style={styles.colorRow}>
                {product.variants.map((variant) => {
                  const selected = variant.color === selectedColor;
                  const variantOutOfStock = (variant.stock ?? product.stock ?? 0) <= 0;
                  const chipOpacity = variantOutOfStock ? 0.5 : 1;
                  return (
                    <TouchableOpacity
                      key={variant.color}
                      style={[
                        styles.colorChip,
                        {
                          borderColor: selected ? colors.primary : colors.border,
                          backgroundColor: selected ? colors.primary + '1A' : colors.surface,
                          opacity: chipOpacity,
                        },
                      ]}
                      onPress={() => {
                        setSelectedColor(variant.color);
                        setActiveImageIndex(0);
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.colorChipText, { color: selected ? colors.primary : colors.text }]}>
                        {variant.color}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.starRow}>
            <RatingStars rating={product.rating} reviewCount={product.reviewCount} size={16} />
          </View>

          <TouchableOpacity onPress={handleViewReviews} activeOpacity={0.7} style={styles.reviewsLinkRow}>
            <Text style={[styles.reviewsLink, { color: colors.primary }]}>
              {product.reviewCount ? 'View All Reviews' : 'Be the First to Review'}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.primary} />
          </TouchableOpacity>

          <TouchableOpacity onPress={handleReportProduct} activeOpacity={0.7} style={styles.reviewsLinkRow}>
            <Text style={[styles.reviewsLink, { color: colors.textSecondary }]}>
              Report this product
            </Text>
            <Ionicons name="flag-outline" size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          {hasDiscount ? (
            <View style={styles.priceRow}>
              <Text style={[styles.price, { color: colors.primary }]}>
                {formatPrice(effectivePriceNum)}
              </Text>
              <Text style={[styles.oldPrice, { color: colors.textSecondary }]}>
                {formatPrice(product.retailPrice ?? effectivePriceNum)}
              </Text>
              <View
                style={[
                  styles.discountBadge,
                  { backgroundColor: isDark ? SEMANTIC.danger + '1A' : SEMANTIC.dangerBg },
                ]}
              >
                <Text
                  style={[
                    styles.discountBadgeText,
                    { color: isDark ? SEMANTIC.danger : SEMANTIC.dangerText },
                  ]}
                >
                  {product.discountPercent}% OFF
                </Text>
              </View>
            </View>
          ) : (
            <Text style={[styles.price, { color: colors.primary }]}>
              {formatPrice(effectivePriceNum)}
            </Text>
          )}

          {product.refundPeriodDays ? (
            <View style={styles.refundRow}>
              <Ionicons name="refresh-outline" size={14} color={colors.textSecondary} />
              <Text style={[styles.refundText, { color: colors.textSecondary }]}>
                {product.refundPeriodDays}-day refund window after delivery
              </Text>
            </View>
          ) : null}

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <Text style={[styles.sectionLabel, { color: colors.text }]}>
            Description
          </Text>
          <Text style={[styles.description, { color: colors.textSecondary }]}>
            {product.description}
          </Text>
        </View>

        {!isOutOfStock && (
          <View style={styles.actionSection}>
            <View style={styles.quantityRow}>
              <Text style={[styles.quantityLabel, { color: colors.text }]}>
                Quantity
              </Text>
              <QuantitySelector
                quantity={quantity}
                min={1}
                max={currentStock}
                onChange={setQuantity}
              />
            </View>

            <View style={styles.subtotalRow}>
              <Text
                style={[styles.subtotalLabel, { color: colors.textSecondary }]}
              >
                Subtotal
              </Text>
              <Text style={[styles.subtotalValue, { color: colors.text }]}>
                {formatPrice(subtotal)}
              </Text>
            </View>

            <View style={styles.buttonsRow}>
              <Button
                title="Add to Cart"
                onPress={handleAddToCart}
                fullWidth={false}
                style={styles.actionButton}
              />
              <Button
                title="Buy Now"
                variant="outline"
                onPress={handleBuyNow}
                fullWidth={false}
                style={styles.actionButton}
              />
            </View>
          </View>
        )}

        <View style={styles.bottomSpacing} />
      </ModalScrollView>
      </AnimatedScreenWrapper>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    centerContent: {
      justifyContent: 'flex-start',
    },
    errorText: {
      fontSize: FONT_SIZE.lg,
      marginBottom: SPACING.xl,
    },
    backButton: {
      paddingHorizontal: SPACING.xl,
      paddingVertical: SPACING.md,
      borderRadius: RADIUS.md,
    },
    backButtonText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    mainImageContainer: {
      height: 300,
      borderRadius: RADIUS.lg,
      overflow: 'hidden',
      position: 'relative',
      marginHorizontal: SPACING.screen,
      marginTop: SPACING.md,
    },
    mainImage: {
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
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
    },
    thumbnailRow: {
      paddingHorizontal: SPACING.screen,
      marginTop: SPACING.md,
    },
    thumbnailList: {
      gap: SPACING.sm,
    },
    thumbnail: {
      width: 64,
      height: 64,
      borderRadius: RADIUS.sm,
      borderWidth: 2,
      overflow: 'hidden',
      justifyContent: 'center',
      alignItems: 'center',
    },
    thumbnailImage: {
      width: 48,
      height: 48,
    },
    infoSection: {
      paddingHorizontal: SPACING.screen,
      paddingTop: SPACING.xl,
    },
    categoryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: SPACING.md,
      gap: SPACING.sm,
    },
    categoryBadge: {
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xxs,
      borderRadius: RADIUS.xs,
    },
    categoryText: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.semibold,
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
    name: {
      fontSize: FONT_SIZE['4xl'],
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.xs,
    },
    brand: {
      fontSize: FONT_SIZE.md,
      marginBottom: SPACING.sm,
    },
    colorSection: {
      marginBottom: SPACING.md,
    },
    colorRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.sm,
      marginTop: SPACING.xs,
    },
    colorChip: {
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
    },
    colorChipText: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.semibold,
    },
    refundRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xs,
      marginTop: SPACING.xs,
    },
    refundText: {
      fontSize: FONT_SIZE.sm,
    },
    starRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: SPACING.xs,
    },
    ratingText: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
      marginLeft: SPACING.sm,
    },
    reviewsLinkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      marginBottom: SPACING.md,
      paddingVertical: SPACING.xxs,
    },
    reviewsLink: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    price: {
      fontSize: FONT_SIZE['3xl'],
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.xs,
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      marginBottom: SPACING.xs,
    },
    oldPrice: {
      fontSize: FONT_SIZE.lg,
      textDecorationLine: 'line-through',
    },
    discountBadge: {
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xxs,
      borderRadius: RADIUS.xs,
    },
    discountBadgeText: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.bold,
    },
    divider: {
      height: 1,
      marginVertical: SPACING.lg,
    },
    sectionLabel: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.sm,
    },
    description: {
      fontSize: FONT_SIZE.lg,
      lineHeight: FONT_LINE_HEIGHT.normal,
    },
    actionSection: {
      paddingHorizontal: SPACING.screen,
      paddingTop: SPACING.xl,
    },
    quantityRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.lg,
    },
    quantityLabel: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.semibold,
    },
    subtotalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: SPACING.md,
      paddingHorizontal: SPACING.md,
      backgroundColor: colors.surface,
      borderRadius: RADIUS.md,
      marginBottom: SPACING.lg,
    },
    subtotalLabel: {
      fontSize: FONT_SIZE.lg,
    },
    subtotalValue: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
    },
    buttonsRow: {
      flexDirection: 'row',
      gap: SPACING.md,
    },
    actionButton: {
      flex: 1,
    },
    bottomSpacing: {
      height: SPACING.xl,
    },
  });

export default ProductDetailScreen;
