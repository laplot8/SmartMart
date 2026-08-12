import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import ScreenHeader from '../../../components/common/ScreenHeader';
import Button from '../../../components/buttons/Button';
import OrderSuccess from '../../../components/common/OrderSuccess';
import { useCart, CartItem } from '../../../context/CartContext';
import { useNotifications } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { formatPrice } from '../../../utils/format';
import { Product } from '../../../constants/Products';
import { showToast } from '../../../utils/toast';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ModalSheet from '../../../components/layouts/ModalSheet';
import { addressApi, ApiAddress } from '../../addresses/api/addressApi';
import { orderApi, CouponPreview } from '../../orders/api/orderApi';
import { productApi, mapProduct, MappedProduct } from '../../products/api/productApi';
import ProductCard from '../../../components/cards/ProductCard';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '../../../utils/logger';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'Checkout'>;

interface CheckoutItem {
  product: Product;
  quantity: number;
  subtotal: number;
}

type PaymentMethod = 'cod' | 'card';

const PAYMENT_OPTIONS: {
  id: PaymentMethod;
  title: string;
  subtitle: string;
  icon: string;
}[] = [
  {
    id: 'cod',
    title: 'Cash on Delivery',
    subtitle: 'Pay when your order arrives at your door',
    icon: 'cash-outline',
  },
  {
    id: 'card',
    title: 'Simulated Card Payment',
    subtitle: 'Demo payment only — no real charge is made',
    icon: 'card-outline',
  },
];

const CheckoutScreen = ({ navigation, route }: Props) => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { items: cartItemsFromContext, clearCart, placeOrder } = useCart();
  const { addNotification } = useNotifications();
  const { currentUserId, isAuthenticated } = useAuth();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [addresses, setAddresses] = useState<ApiAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [showAddressPicker, setShowAddressPicker] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponPreview | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<{
    id: string;
    date: string;
    time: string;
    customerName?: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const isRealAccount = isAuthenticated && !!currentUserId && currentUserId !== 'guest';

  const loadAddresses = useCallback(async () => {
    if (!isRealAccount) return;
    setLoadingAddresses(true);
    try {
      const res = await addressApi.list();
      const list = res.data.addresses;
      setAddresses(list);
      setSelectedAddressId(prev => {
        if (prev && list.some(a => a.id === prev)) return prev;
        return list.find(a => a.isDefault)?.id || list[0]?.id || null;
      });
    } catch (e) {
      logger.error('CheckoutScreen: loadAddresses error', e);
    } finally {
      setLoadingAddresses(false);
    }
  }, [isRealAccount]);

  useFocusEffect(
    useCallback(() => {
      loadAddresses();
    }, [loadAddresses]),
  );

  const selectedAddress = addresses.find(a => a.id === selectedAddressId) || null;

  const params = route.params;

  const checkoutItems: CheckoutItem[] = useMemo(() => {
    if (params?.mode === 'buynow' && params.product) {
      return [
        {
          product: params.product,
          quantity: params.quantity,
          subtotal: params.product.priceNum * params.quantity,
        },
      ];
    }
    const source = (params?.mode === 'cart' ? params.cartItems : cartItemsFromContext) ?? [];
    return source.map((item: CartItem) => ({
      product: item.product,
      quantity: item.quantity,
      subtotal: item.product.priceNum * item.quantity,
    }));
  }, [params, cartItemsFromContext]);

  // "Suggested Products" — ranked by category overlap with what's already in
  // the cart (plus the user's own interests, blended server-side), excluding
  // anything already being bought and anything out-of-stock. Fetched once
  // per distinct cart contents, not on every render.
  const [suggestedProducts, setSuggestedProducts] = useState<MappedProduct[]>([]);
  const cartCategoriesKey = useMemo(
    () => [...new Set(checkoutItems.map(i => i.product.category).filter(Boolean))].join(','),
    [checkoutItems],
  );
  const cartProductIdsKey = useMemo(
    () => checkoutItems.map(i => i.product.id).filter(Boolean).join(','),
    [checkoutItems],
  );

  useEffect(() => {
    let cancelled = false;
    if (!cartCategoriesKey && !cartProductIdsKey) {
      setSuggestedProducts([]);
      return;
    }
    productApi
      .suggested({
        categories: cartCategoriesKey ? cartCategoriesKey.split(',') : [],
        excludeIds: cartProductIdsKey ? cartProductIdsKey.split(',') : [],
        limit: 8,
      })
      .then(res => {
        if (!cancelled) setSuggestedProducts(res.data.products.map(mapProduct));
      })
      .catch(e => logger.error('CheckoutScreen: suggested products fetch error', e));
    return () => {
      cancelled = true;
    };
  }, [cartCategoriesKey, cartProductIdsKey]);

  const totalQuantity = checkoutItems.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
  const totalBill = checkoutItems.reduce((sum, item) => sum + item.subtotal, 0);
  const discount = appliedCoupon?.discount ?? 0;
  const grandTotal = Math.max(0, totalBill - discount);

  // A coupon applied against one subtotal (e.g. the buy-now item) is no
  // longer meaningful if the checkout target changes under it — clear it
  // rather than silently keep charging a stale discount.
  useEffect(() => {
    setAppliedCoupon(null);
    setCouponError(null);
  }, [params?.mode]);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) return;
    setCouponLoading(true);
    setCouponError(null);
    try {
      const res = await orderApi.validateCoupon(code, totalBill);
      setAppliedCoupon(res.data);
      showToast.success(`Coupon applied: ${res.data.code}`);
    } catch (e: any) {
      logger.error('CheckoutScreen: validateCoupon error', e);
      const message = e?.response?.data?.error?.message || 'Invalid coupon code';
      setCouponError(message);
      setAppliedCoupon(null);
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError(null);
  };

  const checkGuestAndProceed = () => {
    const userId = currentUserId;
    if (!userId || userId === 'guest') {
      showAlert({
        title: 'Login Required',
        message:
          'Please login or create an account to complete your purchase.',
        variant: 'default',
        actions: [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Sign In',
            onPress: () => {
              AsyncStorage.setItem(
                '@pending_checkout',
                JSON.stringify(params),
              );
              navigation.navigate('Login', {
                from: 'checkout',
                returnTo: 'Checkout',
              });
            },
          },
        ],
      });
    } else {
      handlePlaceOrder();
    }
  };

  const handlePlaceOrder = async () => {
    if (isRealAccount && !selectedAddress) {
      showAlert({
        title: 'Shipping Address Required',
        message: 'Please add a shipping address before placing your order.',
        variant: 'warning',
        actions: [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Add Address',
            onPress: () => navigation.navigate('ShippingAddress'),
          },
        ],
      });
      return;
    }

    const paymentLabel =
      paymentMethod === 'cod' ? 'Cash on Delivery' : 'Simulated Card Payment';
    showAlert({
      title: 'Confirm Order',
      message: `Place order for ${formatPrice(grandTotal)} via ${paymentLabel}?`,
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: () => processOrder(),
        },
      ],
    });
  };

  const processOrder = async () => {
    if (checkoutItems.length === 0) {
      setIsProcessing(false);
      showAlert({
        title: 'Empty Cart',
        message: 'Add items to your cart before checking out.',
        variant: 'warning',
      });
      return;
    }

    setIsProcessing(true);

    timerRef.current = setTimeout(async () => {
      try {
        const shippingAddress = selectedAddress
          ? {
              fullName: selectedAddress.fullName,
              phone: selectedAddress.phone,
              line1: selectedAddress.line1,
              line2: selectedAddress.line2,
              city: selectedAddress.city,
              state: selectedAddress.state,
              postalCode: selectedAddress.postalCode,
              country: selectedAddress.country,
            }
          : undefined;
        const orderId = await placeOrder(
          checkoutItems.map(ci => ({ product: ci.product, quantity: ci.quantity })),
          grandTotal,
          shippingAddress,
          paymentMethod,
          appliedCoupon?.code,
        );

        // Authenticated orders are backed by a real DB order, so the backend's
        // own notifyOrderPlaced already creates the "Order Confirmed"
        // notification (with a working Track Order action). Guest orders are
        // local-only (see CartContext.placeOrder) and never reach the
        // backend, so this is the only place that can tell the guest their
        // order was placed.
        if (!isAuthenticated || currentUserId === 'guest') {
          addNotification({
            title: 'Order Placed',
            message: `Order #${orderId.slice(-6)} was placed successfully.`,
            category: params?.mode === 'buynow' ? 'Buy Now' : 'Checkout',
            // No "Track Order" here — this order is local-only (never
            // reaches the backend), so the tracking API would 404 for it.
            actions: [{ label: 'View Order', screen: 'MyOrders', params: { orderId } }],
          });
        }

        clearCart();

        const now = new Date();
        const orderDate = now.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });
        const orderTime = now.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        });

        let customerName: string | undefined;
        try {
          const userId = await AsyncStorage.getItem('@current_user_id');
          if (userId && userId !== 'guest') {
            const allUsersJson = await AsyncStorage.getItem('@all_users');
            const allUsers = allUsersJson ? JSON.parse(allUsersJson) : {};
            customerName = allUsers[userId]?.name;
          }
        } catch (e) {
          logger.error('CheckoutScreen: loadCustomerName error', e);
        }

        showToast.success('Order placed successfully.');
        setIsProcessing(false);
        setPlacedOrder({
          id: orderId,
          date: orderDate,
          time: orderTime,
          customerName,
        });
        setOrderPlaced(true);
      } catch (e: any) {
        logger.error('CheckoutScreen: placeOrder error', e);
        setIsProcessing(false);
        const message = e?.response?.data?.error?.message;
        // A coupon that stopped being valid between "Apply" and this final,
        // authoritative re-check (e.g. someone else just used the last
        // redemption) needs to come off the order before retrying, or the
        // exact same request would just fail again.
        if (message && /coupon/i.test(message)) {
          setAppliedCoupon(null);
        }
        showToast.error(message || 'Failed to place order. Please try again.');
      }
    }, 1200);
  };

  const handleContinueShopping = () => {
    navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
  };

  const renderItem = useCallback(
    ({ item }: { item: CheckoutItem; index: number }) => (
      <View style={[styles.orderItem, { backgroundColor: colors.surface }]}>
      <Image
        source={item.product.image}
        style={styles.orderItemImage}
        resizeMode="cover"
      />
      <View style={styles.orderItemInfo}>
        <Text
          style={[styles.orderItemName, { color: colors.text }]}
          numberOfLines={1}
        >
          {item.product.name}
        </Text>
        <Text style={[styles.orderItemMeta, { color: colors.textSecondary }]}>
          Qty: {item.quantity} x {formatPrice(item.product.priceNum)}
        </Text>
        <Text style={[styles.orderItemSubtotal, { color: colors.primary }]}>
          {formatPrice(item.subtotal)}
        </Text>
      </View>
    </View>
    ),
    [colors, styles],
  );

  if (orderPlaced && placedOrder) {
    return (
      <OrderSuccess
        orderId={placedOrder.id}
        date={placedOrder.date}
        time={placedOrder.time}
        customerName={placedOrder.customerName}
        paymentMethod={paymentMethod}
        orderType={params?.mode === 'buynow' ? 'Buy Now' : 'Checkout'}
        items={checkoutItems.map(item => ({
          name: item.product.name,
          quantity: item.quantity,
          price: item.product.priceNum,
          lineTotal: item.subtotal,
          color: (item.product as any).selectedColor,
        }))}
        subtotal={totalBill}
        discounts={appliedCoupon ? [{ label: `Coupon ${appliedCoupon.code}`, amount: discount }] : []}
        grandTotal={grandTotal}
        message={
          params?.mode === 'buynow'
            ? `Your purchase of ${checkoutItems[0]?.product.name} has been completed. Payment method: ${paymentMethod === 'cod' ? 'Cash on Delivery' : 'Simulated Card Payment'}.`
            : `Your order of ${totalQuantity} item${
                totalQuantity > 1 ? 's' : ''
              } has been placed. Payment method: ${paymentMethod === 'cod' ? 'Cash on Delivery' : 'Simulated Card Payment'}.`
        }
        onContinue={handleContinueShopping}
        autoRedirectMs={30000}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Checkout" />
      <ModalScrollView showsVerticalScrollIndicator={false} style={styles.body}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Order Summary
        </Text>

        <FlatList
          data={checkoutItems}
          keyExtractor={item => item.product.id}
          renderItem={renderItem}
          scrollEnabled={false}
          contentContainerStyle={styles.orderList}
        />

        <View
          style={[
            styles.totalsContainer,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
              Total Items
            </Text>
            <Text style={[styles.totalValue, { color: colors.text }]}>
              {totalQuantity}
            </Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
              Subtotal
              </Text>
              <Text style={[styles.totalValue, { color: colors.text }]}>
                {formatPrice(totalBill)}
            </Text>
          </View>
          {appliedCoupon && (
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: SEMANTIC.success }]}>
                Discount ({appliedCoupon.code})
              </Text>
              <Text style={[styles.totalValue, { color: SEMANTIC.success }]}>
                −{formatPrice(discount)}
              </Text>
            </View>
          )}
          <View
            style={[styles.totalDivider, { backgroundColor: colors.border }]}
          />
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabelBold, { color: colors.text }]}>
              Grand Total
              </Text>
              <Text style={[styles.totalValueBold, { color: colors.primary }]}>
                {formatPrice(grandTotal)}
            </Text>
          </View>
        </View>

        {isRealAccount && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Coupon Code
            </Text>
            {appliedCoupon ? (
              <View style={[styles.couponAppliedCard, { backgroundColor: colors.surface, borderColor: SEMANTIC.success }]}>
                <View style={styles.couponAppliedIconBox}>
                  <Ionicons name="pricetag" size={18} color={SEMANTIC.success} />
                </View>
                <View style={styles.couponAppliedInfo}>
                  <Text style={[styles.couponAppliedCode, { color: colors.text }]}>{appliedCoupon.code}</Text>
                  <Text style={[styles.couponAppliedDetail, { color: colors.textSecondary }]}>
                    {appliedCoupon.discountType === 'percentage'
                      ? `${appliedCoupon.discountValue}% off — you save ${formatPrice(discount)}`
                      : `${formatPrice(appliedCoupon.discountValue)} off — you save ${formatPrice(discount)}`}
                  </Text>
                </View>
                <TouchableOpacity onPress={handleRemoveCoupon} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close-circle" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.couponRow}>
                <View style={[styles.couponInputBox, { backgroundColor: colors.card, borderColor: couponError ? SEMANTIC.danger : colors.border }]}>
                  <Ionicons name="pricetag-outline" size={18} color={colors.textSecondary} />
                  <TextInput
                    style={[styles.couponInput, { color: colors.text }]}
                    placeholder="Enter coupon code"
                    placeholderTextColor={colors.textSecondary}
                    value={couponInput}
                    onChangeText={(t) => {
                      setCouponInput(t.toUpperCase());
                      if (couponError) setCouponError(null);
                    }}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={handleApplyCoupon}
                  />
                </View>
                <Button
                  title="Apply"
                  onPress={handleApplyCoupon}
                  loading={couponLoading}
                  disabled={couponLoading || !couponInput.trim()}
                  variant="secondary"
                  fullWidth={false}
                  style={styles.couponApplyBtn}
                />
              </View>
            )}
            {couponError ? (
              <Text style={[styles.couponErrorText, { color: SEMANTIC.danger }]}>{couponError}</Text>
            ) : null}
          </>
        )}

        {isRealAccount && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Shipping Address
            </Text>
            {loadingAddresses ? (
              <ActivityIndicator color={colors.primary} style={{ marginVertical: SPACING.md }} />
            ) : selectedAddress ? (
              <TouchableOpacity
                style={[styles.addressCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => setShowAddressPicker(true)}
                activeOpacity={0.7}
              >
                <View style={styles.addressCardIcon}>
                  <Ionicons name="location" size={20} color={colors.primary} />
                </View>
                <View style={styles.addressCardInfo}>
                  <Text style={[styles.addressCardLabel, { color: colors.text }]}>
                    {selectedAddress.label} · {selectedAddress.fullName}
                  </Text>
                  <Text style={[styles.addressCardLine, { color: colors.textSecondary }]} numberOfLines={2}>
                    {selectedAddress.line1}{selectedAddress.line2 ? `, ${selectedAddress.line2}` : ''}, {selectedAddress.city}, {selectedAddress.state} {selectedAddress.postalCode}
                  </Text>
                </View>
                <Text style={[styles.addressChangeText, { color: colors.primary }]}>Change</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.addAddressCard, { borderColor: colors.primary }]}
                onPress={() => navigation.navigate('ShippingAddress')}
                activeOpacity={0.7}
              >
                <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
                <Text style={[styles.addAddressText, { color: colors.primary }]}>
                  Add a shipping address
                </Text>
              </TouchableOpacity>
            )}
          </>
        )}

        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Payment Method
        </Text>

        {PAYMENT_OPTIONS.map(option => {
          const selected = paymentMethod === option.id;
          return (
            <TouchableOpacity
              key={option.id}
              style={[
                styles.paymentOption,
                selected
                  ? styles.paymentOptionSelected
                  : styles.paymentOptionUnselected,
              ]}
              onPress={() => setPaymentMethod(option.id)}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.paymentOptionIcon,
                  {
                    backgroundColor: selected
                      ? colors.primary
                      : colors.surface,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={option.icon}
                  size={22}
                  color={selected ? colors.primaryText : colors.icon}
                />
              </View>
              <View style={styles.paymentOptionInfo}>
                <Text
                  style={[styles.paymentOptionTitle, { color: colors.text }]}
                >
                  {option.title}
                </Text>
                <Text
                  style={[
                    styles.paymentOptionSubtitle,
                    { color: colors.textSecondary },
                  ]}
                >
                  {option.subtitle}
                </Text>
              </View>
              <Ionicons
                name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={selected ? colors.primary : colors.border}
              />
            </TouchableOpacity>
          );
        })}

        {suggestedProducts.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              You Might Also Like
            </Text>
            <FlatList
              data={suggestedProducts}
              keyExtractor={item => item.id}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.suggestedRow}
              renderItem={({ item }) => (
                <View style={styles.suggestedCard}>
                  <ProductCard product={item as any} compact />
                </View>
              )}
            />
          </>
        )}
      </ModalScrollView>

      <View style={styles.footer}>
        <Button
          title={
            isProcessing
              ? 'Processing...'
              : paymentMethod === 'card'
              ? `Pay ${formatPrice(grandTotal)} — Simulated`
              : `Place Order — ${formatPrice(grandTotal)}`
          }
          loading={isProcessing}
          disabled={isProcessing}
          onPress={checkGuestAndProceed}
        />
      </View>

      <ModalSheet
        visible={showAddressPicker}
        onClose={() => setShowAddressPicker(false)}
        title="Select Shipping Address"
      >
        <View style={styles.addressPickerBody}>
          {addresses.map(addr => {
            const selected = addr.id === selectedAddressId;
            return (
              <TouchableOpacity
                key={addr.id}
                style={[
                  styles.addressOption,
                  { borderColor: selected ? colors.primary : colors.border },
                ]}
                onPress={() => {
                  setSelectedAddressId(addr.id);
                  setShowAddressPicker(false);
                }}
                activeOpacity={0.7}
              >
                <View style={styles.addressOptionInfo}>
                  <Text style={[styles.addressCardLabel, { color: colors.text }]}>
                    {addr.label} · {addr.fullName}
                  </Text>
                  <Text style={[styles.addressCardLine, { color: colors.textSecondary }]} numberOfLines={2}>
                    {addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} {addr.postalCode}
                  </Text>
                </View>
                <Ionicons
                  name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={selected ? colors.primary : colors.border}
                />
              </TouchableOpacity>
            );
          })}
          <Button
            title="Add New Address"
            variant="outline"
            leftIcon={<Ionicons name="add" size={18} color={colors.primary} />}
            onPress={() => {
              setShowAddressPicker(false);
              navigation.navigate('ShippingAddress');
            }}
            style={styles.addAddressButton}
          />
        </View>
      </ModalSheet>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    body: {
      flex: 1,
      paddingHorizontal: SPACING.screen,
    },
    addressCard: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: RADIUS.md,
      borderWidth: 1,
      padding: SPACING.md,
      marginBottom: SPACING.lg,
      ...shadow(1),
    },
    addressCardIcon: {
      marginRight: SPACING.md,
    },
    addressCardInfo: {
      flex: 1,
      marginRight: SPACING.sm,
    },
    addressCardLabel: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
      marginBottom: SPACING.xxs,
    },
    addressCardLine: {
      fontSize: FONT_SIZE.sm,
    },
    addressChangeText: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.semibold,
    },
    addAddressCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: RADIUS.md,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      padding: SPACING.lg,
      marginBottom: SPACING.lg,
      gap: SPACING.sm,
    },
    addAddressText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    couponRow: {
      flexDirection: 'row',
      gap: SPACING.sm,
      marginBottom: SPACING.lg,
    },
    couponInputBox: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      paddingHorizontal: SPACING.md,
    },
    couponInput: {
      flex: 1,
      fontSize: FONT_SIZE.md,
      paddingVertical: SPACING.md,
    },
    couponApplyBtn: {
      paddingHorizontal: SPACING.lg,
    },
    couponErrorText: {
      fontSize: FONT_SIZE.sm,
      marginTop: -SPACING.sm,
      marginBottom: SPACING.lg,
    },
    couponAppliedCard: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: RADIUS.md,
      borderWidth: 1.5,
      padding: SPACING.md,
      marginBottom: SPACING.lg,
      gap: SPACING.md,
    },
    couponAppliedIconBox: {
      width: 36,
      height: 36,
      borderRadius: RADIUS.pill,
      backgroundColor: SEMANTIC.successBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    couponAppliedInfo: {
      flex: 1,
    },
    couponAppliedCode: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.bold,
    },
    couponAppliedDetail: {
      fontSize: FONT_SIZE.sm,
      marginTop: SPACING.xxs,
    },
    addressPickerBody: {
      padding: SPACING.lg,
    },
    addressOption: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderRadius: RADIUS.md,
      borderWidth: 1.5,
      padding: SPACING.md,
      marginBottom: SPACING.sm,
    },
    addressOptionInfo: {
      flex: 1,
      marginRight: SPACING.sm,
    },
    addAddressButton: {
      marginTop: SPACING.sm,
    },
    sectionTitle: {
      fontSize: FONT_SIZE['2xl'],
      fontWeight: FONT_WEIGHT.bold,
      marginTop: SPACING.md,
      marginBottom: SPACING.sm,
    },
    suggestedRow: {
      gap: SPACING.sm,
      paddingBottom: SPACING.md,
    },
    suggestedCard: {
      width: 150,
    },
    orderList: {
      paddingBottom: SPACING.lg,
    },
    orderItem: {
      flexDirection: 'row',
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      marginBottom: SPACING.sm,
      marginTop: 0.5,
      marginHorizontal: 1,
      ...shadow(1),
    },
    orderItemImage: {
      width: 70,
      height: 70,
      borderRadius: RADIUS.sm,
      backgroundColor: colors.background,
    },
    orderItemInfo: {
      flex: 1,
      marginLeft: SPACING.md,
      justifyContent: 'center',
    },
    orderItemName: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
      marginBottom: SPACING.xxs,
    },
    orderItemMeta: {
      fontSize: FONT_SIZE.md,
      marginBottom: SPACING.xs,
    },
    orderItemSubtotal: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
    },
    totalsContainer: {
      borderRadius: RADIUS.md,
      borderWidth: 1,
      padding: SPACING.lg,
      marginBottom: SPACING.lg,
      ...shadow(1),
    },
    totalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.sm,
    },
    totalLabel: {
      fontSize: FONT_SIZE.lg,
    },
    totalValue: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
    },
    totalLabelBold: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
    },
    totalValueBold: {
      fontSize: FONT_SIZE['2xl'],
      fontWeight: FONT_WEIGHT.bold,
    },
    totalDivider: {
      height: 1,
      marginVertical: SPACING.sm,
    },
    paymentOption: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: RADIUS.md,
      borderWidth: 1.5,
      padding: SPACING.md,
      marginBottom: SPACING.sm,
    },
    paymentOptionSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.surface,
    },
    paymentOptionUnselected: {
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    paymentOptionIcon: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.sm,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACING.md,
    },
    paymentOptionInfo: {
      flex: 1,
    },
    paymentOptionTitle: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
    },
    paymentOptionSubtitle: {
      fontSize: FONT_SIZE.sm,
      marginTop: SPACING.xxs,
    },
    footer: {
      paddingHorizontal: SPACING.screen,
      paddingBottom: SPACING.lg,
    },
  });

export default CheckoutScreen;
