import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { useCart } from '../../../context/CartContext';
import ScreenHeader from '../../../components/common/ScreenHeader';
import Button from '../../../components/buttons/Button';
import QuantitySelector from '../../../components/forms/QuantitySelector';
import AddToCartAnimation from '../../../components/animations/AddToCartAnimation';
import AnimatedScreenWrapper from '../../../components/animations/AnimatedScreenWrapper';
import { showToast } from '../../../utils/toast';
import { formatPrice } from '../../../utils/format';
import Ionicons from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  FONT_LINE_HEIGHT,
  SEMANTIC,
} from '../../../app/theme/design';
import { logger } from '../../../utils/logger';

type Props = NativeStackScreenProps<RootStackParamList, 'ProductDetail'>;

const ProductDetailScreen = ({ navigation, route }: Props) => {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { addToCart } = useCart();
  const product = route.params?.product;
  const [quantity, setQuantity] = useState(1);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [currentStock, setCurrentStock] = useState(product?.stock || 0);
  const [showCartAnim, setShowCartAnim] = useState(false);
  const [animProductName, setAnimProductName] = useState('');
  const imageListRef = useRef<FlatList | null>(null);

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

  useEffect(() => {
    const loadStock = async () => {
      if (!product) return;
      try {
        const stockJson = await AsyncStorage.getItem('@product_stock');
        if (stockJson) {
          const stockOverrides = JSON.parse(stockJson);
          if (stockOverrides[product.id] !== undefined) {
            setCurrentStock(stockOverrides[product.id]);
          } else {
            setCurrentStock(product.stock);
          }
        }
      } catch (e) {
        logger.error('ProductDetailScreen: loadStock error', e);
        setCurrentStock(product.stock);
      }
    };
    loadStock();
  }, [product]);

  if (!product) {
    return (
      <SafeAreaView style={[styles.container, styles.centerContent]} edges={['top', 'left', 'right']}>
        <Text style={[styles.errorText, { color: colors.textSecondary }]}>
          Product not found
        </Text>
        <TouchableOpacity
          style={[styles.backButton, { backgroundColor: colors.primary }]}
          onPress={() => navigation.goBack()}
        >
          <Text style={[styles.backButtonText, { color: colors.primaryText }]}>
            Go Back
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const images =
    product.images && product.images.length > 0
      ? product.images
      : [product.image];
  const isOutOfStock = currentStock <= 0;
  const subtotal = product.priceNum * quantity;

  const handleAddToCart = () => {
    if (isOutOfStock) {
      showToast.error('This product is out of stock.');
      return;
    }
    addToCart(product, quantity);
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
      product,
      quantity,
    });
  };

  const renderStars = (rating: number) => {
    const fullStars = Math.floor(rating);
    const hasHalf = rating - fullStars >= 0.5;
    const emptyStars = 5 - fullStars - (hasHalf ? 1 : 0);
    return (
      <View style={styles.starRow}>
        {Array(fullStars)
          .fill(null)
          .map((_, i) => (
            <Ionicons
              key={`full-${i}`}
              name="star"
              size={16}
              color={SEMANTIC.star}
              style={{ marginRight: SPACING.xxs }}
            />
          ))}
        {hasHalf && (
          <Ionicons
            name="star-half"
            size={16}
            color={SEMANTIC.star}
            style={{ marginRight: SPACING.xxs }}
          />
        )}
        {Array(emptyStars)
          .fill(null)
          .map((_, i) => (
            <Ionicons
              key={`empty-${i}`}
              name="star-outline"
              size={16}
              color={SEMANTIC.star}
              style={{ marginRight: SPACING.xxs }}
            />
          ))}
        <Text style={[styles.ratingText, { color: colors.textSecondary }]}>
          {rating.toFixed(1)}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScreenHeader title={product.name} />

      <AddToCartAnimation
        visible={showCartAnim}
        productName={animProductName}
        onFinish={() => setShowCartAnim(false)}
      />

      <AnimatedScreenWrapper delay={100} duration={400}>
      <ModalScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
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

          {renderStars(product.rating)}

          <Text style={[styles.price, { color: colors.primary }]}>
            {formatPrice(product.priceNum)}
          </Text>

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
      justifyContent: 'center',
      alignItems: 'center',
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
    starRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: SPACING.md,
    },
    ratingText: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
      marginLeft: SPACING.sm,
    },
    price: {
      fontSize: FONT_SIZE['3xl'],
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.xs,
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
