import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useAuth } from '../../../context/AuthContext';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { formatPrice } from '../../../utils/format';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';
import { orderApi, mapOrder, displayStatus } from '../../../features/orders/api/orderApi';

type Props = NativeStackScreenProps<RootStackParamList, 'OrderDetails'>;

interface Order {
  id: string;
  orderType: string;
  products: Array<{ name: string; quantity: number; subtotal: number; color?: string }>;
  totalQuantity: number;
  totalBill: number;
  status: string;
  date: string;
  time: string;
  cancelledDate?: string;
  cancelledTime?: string;
  // Pre-discount subtotal + the coupon that was applied, if any — absent
  // for guest/local orders (coupons require a real account).
  subtotal?: number;
  discount?: number;
  couponCode?: string;
}

const getStatusColor = (status: string, colors: ThemeColors) => {
  switch (status) {
    case 'Order Placed': return SEMANTIC.info;
    case 'Confirmed': return '#8B5CF6';
    case 'Processing': return '#F59E0B';
    case 'Shipped': return '#06B6D4';
    case 'Out for Delivery': return '#F97316';
    case 'Delivered': return SEMANTIC.success;
    case 'Received': return '#10B981';
    case 'Cancelled': return SEMANTIC.danger;
    default: return colors.textSecondary;
  }
};

const OrderDetailsScreen = ({ navigation, route }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { orderId } = route.params;
  const { isAuthenticated, currentUserId } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);

  const loadOrder = useCallback(async () => {
    try {
      if (isAuthenticated && currentUserId && currentUserId !== 'guest') {
        const res = await orderApi.getById(orderId);
        const m = mapOrder(res.data.order);
        setOrder({
          id: m.id,
          orderType: 'Checkout',
          products: m.products,
          totalQuantity: m.totalQuantity,
          totalBill: m.totalBill,
          status: displayStatus(m.status),
          date: m.date,
          time: m.time,
          subtotal: m.raw.subtotal,
          discount: m.raw.discount,
          couponCode: m.raw.couponCode,
        });
      } else {
        const userId = await AsyncStorage.getItem('@current_user_id');
        const json = await AsyncStorage.getItem(`@orders_${userId || 'guest'}`);
        if (json) {
          const orders = JSON.parse(json);
          const found = orders.find((o: any) => o.id === orderId);
          if (found) setOrder(found);
        }
      }
    } catch {}
  }, [orderId, isAuthenticated, currentUserId]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await loadOrder();
    }, [loadOrder]),
  );

  if (!order) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Order Details" />
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const statusColor = getStatusColor(order.status, colors);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader
        title="Order Details"
        right={
          <TouchableOpacity
            onPress={() => navigation.navigate('OrderTracking', { orderId: order.id })}
            activeOpacity={0.7}
          >
            <Ionicons name="location-outline" size={24} color={colors.primary} />
          </TouchableOpacity>
        }
      />
      <ModalScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={[styles.statusCard, { backgroundColor: statusColor + '15' }]}>
          <Text style={[styles.statusText, { color: statusColor }]}>
            {order.status}
          </Text>
          <Text style={[styles.orderId, { color: colors.text }]}>
            Order #{order.id.slice(-6)}
          </Text>
          <Text style={[styles.dateText, { color: colors.textSecondary }]}>
            {order.date} at {order.time}
          </Text>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Items ({order.totalQuantity})
        </Text>

        {order.products.map((item, idx) => (
          <View key={idx} style={[styles.productRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.productInfo}>
              <Text style={[styles.productName, { color: colors.text }]}>
                {item.color ? `${item.name} (${item.color})` : item.name}
              </Text>
              <Text style={[styles.productQty, { color: colors.textSecondary }]}>
                Qty: {item.quantity}
              </Text>
            </View>
            <Text style={[styles.productSubtotal, { color: colors.text }]}>
              {formatPrice(item.subtotal)}
            </Text>
          </View>
        ))}

        <View style={[styles.totalsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
              Subtotal
            </Text>
            <Text style={[styles.totalValue, { color: colors.text }]}>
              {formatPrice(order.subtotal ?? order.totalBill)}
            </Text>
          </View>
          {!!order.discount && order.discount > 0 && (
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: SEMANTIC.success }]}>
                Discount{order.couponCode ? ` (${order.couponCode})` : ''}
              </Text>
              <Text style={[styles.totalValue, { color: SEMANTIC.success }]}>
                −{formatPrice(order.discount)}
              </Text>
            </View>
          )}
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: colors.text, fontWeight: FONT_WEIGHT.bold }]}>
              Total
            </Text>
            <Text style={[styles.totalValue, { color: colors.primary, fontWeight: FONT_WEIGHT.bold }]}>
              {formatPrice(order.totalBill)}
            </Text>
          </View>
        </View>

        {order.status === 'Cancelled' && order.cancelledDate && (
          <View style={[styles.cancelledBox, { backgroundColor: SEMANTIC.danger + '10' }]}>
            <Ionicons name="close-circle" size={20} color={SEMANTIC.danger} />
            <Text style={[styles.cancelledText, { color: SEMANTIC.danger }]}>
              Cancelled on {order.cancelledDate} at {order.cancelledTime}
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={styles.trackButton}
          onPress={() => navigation.navigate('OrderTracking', { orderId: order.id })}
          activeOpacity={0.7}
        >
          <Ionicons name="location-outline" size={20} color={colors.primary} />
          <Text style={[styles.trackText, { color: colors.primary }]}>
            Track Order
          </Text>
        </TouchableOpacity>
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    statusCard: {
      borderRadius: RADIUS.lg, padding: SPACING.xl, alignItems: 'center', marginBottom: SPACING.xl,
    },
    statusText: { fontSize: FONT_SIZE['2xl'], fontWeight: FONT_WEIGHT.bold },
    orderId: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.semibold, marginTop: SPACING.sm },
    dateText: { fontSize: FONT_SIZE.md, marginTop: SPACING.xs },
    sectionTitle: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.md },
    productRow: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, marginBottom: SPACING.sm,
    },
    productInfo: { flex: 1 },
    productName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    productQty: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    productSubtotal: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    totalsCard: {
      borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginTop: SPACING.md, ...shadow(1),
    },
    totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: SPACING.xs },
    totalLabel: { fontSize: FONT_SIZE.lg },
    totalValue: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.semibold },
    divider: { height: 1, marginVertical: SPACING.sm },
    cancelledBox: {
      flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS.md,
      padding: SPACING.md, marginTop: SPACING.md, gap: SPACING.sm,
    },
    cancelledText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold, flex: 1 },
    trackButton: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      padding: SPACING.lg, marginTop: SPACING.lg, gap: SPACING.sm,
    },
    trackText: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.semibold },
  });

export default OrderDetailsScreen;