import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { SafeAreaView } from 'react-native-safe-area-context';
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
import AnimatedScreenWrapper, { StaggeredItem } from '../../../components/animations/AnimatedScreenWrapper';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '../../../utils/logger';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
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
  const { addNotification } = useNotifications() as any;
  const { currentUserId } = useAuth();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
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

  const totalQuantity = checkoutItems.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
  const totalBill = checkoutItems.reduce((sum, item) => sum + item.subtotal, 0);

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
    const paymentLabel =
      paymentMethod === 'cod' ? 'Cash on Delivery' : 'Simulated Card Payment';
    showAlert({
      title: 'Confirm Order',
      message: `Place order for ${formatPrice(totalBill)} via ${paymentLabel}?`,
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
        const orderType = params?.mode === 'buynow' ? 'Buy Now' : 'Checkout';
        const orderId = await placeOrder(
          checkoutItems.map(ci => ({ product: ci.product, quantity: ci.quantity })),
          totalBill,
        );

        addNotification({
          orderType,
          orderId: orderId,
          products: checkoutItems.map(item => ({
            name: item.product.name,
            quantity: item.quantity,
            subtotal: item.subtotal,
          })),
          totalQuantity,
          totalBill,
          date: '',
          time: '',
        });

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
      } catch (e) {
        logger.error('CheckoutScreen: placeOrder error', e);
        setIsProcessing(false);
        showToast.error('Failed to place order. Please try again.');
      }
    }, 1200);
  };

  const handleContinueShopping = () => {
    navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
  };

  const renderItem = useCallback(
    ({ item, index }: { item: CheckoutItem; index: number }) => (
      <StaggeredItem index={index}>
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
      </StaggeredItem>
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
        items={checkoutItems.map(item => ({
          name: item.product.name,
          quantity: item.quantity,
          price: item.product.priceNum,
          lineTotal: item.subtotal,
        }))}
        subtotal={totalBill}
        grandTotal={totalBill}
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
      <AnimatedScreenWrapper delay={100} duration={400}>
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
          <View
            style={[styles.totalDivider, { backgroundColor: colors.border }]}
          />
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabelBold, { color: colors.text }]}>
              Grand Total
              </Text>
              <Text style={[styles.totalValueBold, { color: colors.primary }]}>
                {formatPrice(totalBill)}
            </Text>
          </View>
        </View>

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
      </ModalScrollView>
      </AnimatedScreenWrapper>

      <View style={styles.footer}>
        <Button
          title={
            isProcessing
              ? 'Processing...'
              : paymentMethod === 'card'
              ? `Pay ${formatPrice(totalBill)} — Simulated`
              : `Place Order — ${formatPrice(totalBill)}`
          }
          loading={isProcessing}
          disabled={isProcessing}
          onPress={checkGuestAndProceed}
        />
      </View>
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
    sectionTitle: {
      fontSize: FONT_SIZE['2xl'],
      fontWeight: FONT_WEIGHT.bold,
      marginTop: SPACING.md,
      marginBottom: SPACING.sm,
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
