import React, { useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { useCart, CartItem } from '../../../context/CartContext';
import QuantitySelector from '../../../components/forms/QuantitySelector';
import Button from '../../../components/buttons/Button';
import EmptyState from '../../../components/common/EmptyState';
import { showToast } from '../../../utils/toast';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { ModalFlatList } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';
import { formatPrice } from '../../../utils/format';

const CartScreen = () => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const navigation = useNavigation<any>();
  const {
    items,
    loading,
    refreshCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    getTotalItems,
    getSubtotal,
    getGrandTotal,
  } = useCart();

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await refreshCart();
    }, [refreshCart]),
  );

  const totalItems = getTotalItems();
  const subtotal = getSubtotal();
  const grandTotal = getGrandTotal();
  const hasItems = items.length > 0;

  const handleQuantityChange = useCallback(
    (productId: string, newQuantity: number) => {
      updateQuantity(productId, newQuantity);
      showToast.info('Quantity updated.');
    },
    [updateQuantity],
  );

  const handleRemove = useCallback(
    (item: CartItem) => {
      showAlert({
        title: 'Remove Item',
        message: `Remove "${item.product.name}" from cart?`,
        variant: 'warning',
        actions: [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: () => {
              removeFromCart(item.product.id);
              showToast.success(`${item.product.name} removed from cart.`);
            },
          },
        ],
      });
    },
    [removeFromCart],
  );

  const handleCheckout = () => {
    navigation.navigate('Checkout', { mode: 'cart', cartItems: items });
  };

  const handleContinueShopping = () => {
    navigation.navigate('Main' as any);
  };

  const handleClearCart = () => {
    if (items.length === 0) return;
    showAlert({
      title: 'Delete All Items',
      message:
        'Are you sure you want to delete all items from your cart? This cannot be undone.',
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: () => {
            clearCart();
            showToast.success('All items removed from cart.');
          },
        },
      ],
    });
  };

  const handleProductPress = useCallback(
    (product: any) => {
      navigation.navigate('ProductDetail', { productId: product.id || product._id });
    },
    [navigation],
  );

  const renderItem = useCallback(
    ({ item }: { item: CartItem }) => {
      const itemSubtotal = item.product.priceNum * item.quantity;
      return (
        <TouchableOpacity
          style={[styles.itemCard, { backgroundColor: colors.card }]}
          onPress={() => handleProductPress(item.product)}
          activeOpacity={0.8}
        >
          <View
            style={[styles.itemImageWrap, { backgroundColor: colors.surface }]}
          >
            <Image
              source={item.product.image}
              style={styles.itemImage}
              resizeMode="cover"
            />
          </View>
          <View style={styles.itemInfo}>
            <Text
              style={[styles.itemName, { color: colors.text }]}
              numberOfLines={1}
            >
              {item.product.name}
            </Text>
            <Text style={[styles.itemPrice, { color: colors.primary }]}>
              {formatPrice(item.product.priceNum)}
            </Text>
            <View style={styles.itemControls}>
              <QuantitySelector
                quantity={item.quantity}
                min={1}
                max={item.product.stock}
                onChange={qty => handleQuantityChange(item.product.id, qty)}
              />
              <TouchableOpacity
                style={[
                  styles.removeButton,
                  { backgroundColor: colors.background },
                ]}
                onPress={() => handleRemove(item)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons
                  name="trash-outline"
                  size={16}
                  color={SEMANTIC.danger}
                />
              </TouchableOpacity>
            </View>
            <View
              style={[styles.itemDivider, { backgroundColor: colors.border }]}
            />
            <Text
              style={[styles.itemSubtotal, { color: colors.textSecondary }]}
            >
              Subtotal{' '}
              <Text style={[styles.itemSubtotalValue, { color: colors.text }]}>
                {formatPrice(itemSubtotal)}
              </Text>
            </Text>
          </View>
        </TouchableOpacity>
      );
    },
    [colors, styles, handleProductPress, handleRemove, handleQuantityChange],
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, styles.centerContent]} edges={['top', 'left', 'right']}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>
            Shopping Cart
          </Text>
        </View>
        {hasItems ? (
          <TouchableOpacity
            onPress={handleClearCart}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.clearButton}
          >
            <Ionicons name="trash-outline" size={14} color={SEMANTIC.danger} />
            <Text
              numberOfLines={1}
              style={[styles.headerActionText, { color: SEMANTIC.danger }]}
            >
              Delete All
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {hasItems ? (
        <>
          {}
          <ModalFlatList
            data={items}
            keyExtractor={item => item.product.id}
            renderItem={renderItem}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            initialNumToRender={6}
            removeClippedSubviews={true}
            showsVerticalScrollIndicator={false}
            scrollIndicatorRight={-6}
            refreshControl={
              <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          />

          <View
            style={[
              styles.summaryContainer,
              { backgroundColor: colors.card, borderColor: colors.border },
              shadow(2),
            ]}
          >
            <View style={styles.summaryRow}>
              <Text
                style={[styles.summaryLabel, { color: colors.textSecondary }]}
              >
                Total Items
              </Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>
                {totalItems}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text
                style={[styles.summaryLabel, { color: colors.textSecondary }]}
              >
                Subtotal
              </Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>
                {formatPrice(subtotal)}
              </Text>
            </View>
            <View
              style={[
                styles.summaryDivider,
                { backgroundColor: colors.border },
              ]}
            />
            <View style={styles.summaryRowTotal}>
              <Text style={[styles.summaryLabelBold, { color: colors.text }]}>
                Grand Total
              </Text>
              <Text
                style={[styles.summaryValueBold, { color: colors.primary }]}
              >
                {formatPrice(grandTotal)}
              </Text>
            </View>
            <View style={styles.checkoutButtonWrap}>
              <Button title="Proceed to Checkout" onPress={handleCheckout} />
            </View>
          </View>
        </>
      ) : (
        <EmptyState
          icon="cart-outline"
          title="No Products Added"
          action={
            <Button
              title="Continue Shopping"
              onPress={handleContinueShopping}
            />
          }
        />
      )}
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingHorizontal: SPACING.screen,
      paddingTop: SPACING.screen,
    },
    centerContent: {
      justifyContent: 'center',
      alignItems: 'center',
    },

    headerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: SPACING.sm,
    },
    title: {
      fontSize: FONT_SIZE['4xl'],
      fontWeight: FONT_WEIGHT.bold,
    },
    clearButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xxs,
      paddingVertical: SPACING.xxs,
      paddingHorizontal: SPACING.xs,
    },
    headerActionText: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.semibold,
      textAlign: 'right',
      flexShrink: 0,
    },
    list: {
      flex: 1,
    },
    listContent: {
      paddingBottom: SPACING.md,
    },

    itemCard: {
      flexDirection: 'row',
      borderRadius: RADIUS.lg,
      marginTop: 1,
      marginBottom: SPACING.md,
      marginHorizontal: SPACING.xxs,
      padding: SPACING.md,
      ...shadow(1),
    },
    itemImageWrap: {
      width: 84,
      height: 84,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    itemImage: {
      width: '78%',
      height: '78%',
    },
    itemInfo: {
      flex: 1,
      marginLeft: SPACING.md,
      justifyContent: 'space-between',
    },
    itemName: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
      marginBottom: SPACING.xxs,
    },
    itemPrice: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.sm,
    },
    itemControls: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: SPACING.sm,
    },
    removeButton: {
      width: 30,
      height: 30,
      borderRadius: RADIUS.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    itemDivider: {
      height: 1,
      marginBottom: SPACING.xs,
    },
    itemSubtotal: {
      fontSize: FONT_SIZE.sm,
    },
    itemSubtotalValue: {
      fontWeight: FONT_WEIGHT.bold,
    },

    summaryContainer: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      paddingTop: SPACING.lg,
      paddingHorizontal: SPACING.lg,
      paddingBottom: SPACING.lg,
      alignItems: 'stretch',
      marginBottom: SPACING.sm,
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.sm,
    },
    summaryRowTotal: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.lg,
    },
    summaryLabel: {
      fontSize: FONT_SIZE.md,
    },
    summaryValue: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    summaryLabelBold: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
    },
    summaryValueBold: {
      fontSize: FONT_SIZE['2xl'],
      fontWeight: FONT_WEIGHT.bold,
    },
    summaryDivider: {
      height: 1,
      marginVertical: SPACING.sm,
    },
    checkoutButtonWrap: {
      marginTop: SPACING.xxs,
    },
  });

export default CartScreen;
