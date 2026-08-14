import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useNotifications } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { restoreStockForOrder } from '../../../utils/stock';
import { showToast } from '../../../utils/toast';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import ScreenHeader from '../../../components/common/ScreenHeader';
import EmptyState from '../../../components/common/EmptyState';
import StatusBadge from '../../../components/common/StatusBadge';
import Button from '../../../components/buttons/Button';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import ModalSheet from '../../../components/layouts/ModalSheet';
import { ModalScrollView, ModalFlatList } from '../../../components/layouts/ModalScrollViews';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import { formatPrice } from '../../../utils/format';
import ReceiptActions from '../../../components/common/ReceiptActions';
import ReceiptCapture, {
  ReceiptCaptureHandle,
} from '../../../components/common/ReceiptCapture';
import { buildReceiptData } from '../../../utils/printReceipt';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';
import { logger } from '../../../utils/logger';
import { orderApi, mapOrder, displayStatus } from '../../../features/orders/api/orderApi';

interface Order {
  id: string;
  orderType: string;
  products: Array<{ name: string; quantity: number; subtotal: number }>;
  totalQuantity: number;
  totalBill: number;
  status: string;
  date: string;
  time: string;
  paymentMethod?: string;
  cancelledDate?: string;
  cancelledTime?: string;
  // Pre-discount subtotal + the coupon that was applied, if any — absent
  // for guest/local orders (coupons require a real account) and for any
  // order placed before these fields existed.
  subtotal?: number;
  discount?: number;
  couponCode?: string;
}

// Single source of truth for turning an Order into receipt data — used by
// both the on-screen preview and the share/print/save actions below, so a
// field either shows up in both or neither instead of the two silently
// drifting apart (e.g. a coupon discount that was fixed in one call site
// but not the other).
const receiptDataFor = (order: Order) =>
  buildReceiptData({
    orderId: order.id,
    date: order.date,
    time: order.time,
    paymentMethod: order.paymentMethod,
    products: order.products,
    totalBill: order.totalBill,
    subtotal: order.subtotal,
    discounts:
      order.discount && order.discount > 0
        ? [{ label: order.couponCode ? `Coupon ${order.couponCode}` : 'Discount', amount: order.discount }]
        : undefined,
    cancelled: order.status === 'Cancelled',
    cancelledDate: order.cancelledDate,
    cancelledTime: order.cancelledTime,
  });

type Filter = 'all' | 'active' | 'completed' | 'cancelled';

const MyOrdersScreen = ({ navigation, route }: NativeStackScreenProps<
  RootStackParamList,
  'MyOrders'
>) => {
  const { colors } = useTheme();
  const { addNotification } = useNotifications();
  const { isAuthenticated, currentUserId } = useAuth();
  const styles = createStyles(colors);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [receivedLoading, setReceivedLoading] = useState(false);
  const receiptRef = useRef<ReceiptCaptureHandle>(null);
  const openedFromParamRef = useRef(false);

  const isCancellable = (status: string) =>
    status === 'Order Placed' ||
    status === 'Confirmed' ||
    status === 'Processing';

  const loadOrders = useCallback(async () => {
    try {
      if (isAuthenticated && currentUserId && currentUserId !== 'guest') {
        const res = await orderApi.list();
        const mapped: Order[] = res.data.orders.map((o) => {
          const m = mapOrder(o);
          return {
            id: m.id,
            orderType: 'Checkout',
            products: m.products,
            totalQuantity: m.totalQuantity,
            totalBill: m.totalBill,
            status: displayStatus(m.status),
            date: m.date,
            time: m.time,
            paymentMethod: m.raw.paymentMethod,
            subtotal: m.raw.subtotal,
            discount: m.raw.discount,
            couponCode: m.raw.couponCode,
          };
        });
        setOrders(mapped);
      } else {
        const userId = currentUserId || 'guest';
        const json = await AsyncStorage.getItem(`@orders_${userId}`);
        setOrders(json ? JSON.parse(json) : []);
      }
    } catch (e) {
      logger.log('Error loading orders', e);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, currentUserId]);

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [loadOrders]),
  );

  // Deep-linked from a notification's "View Order" action — open that
  // order's detail sheet once its data has loaded, then stop watching so
  // closing the sheet doesn't immediately reopen it.
  useEffect(() => {
    const targetId = route.params?.orderId;
    if (!targetId || openedFromParamRef.current) return;
    const match = orders.find(o => o.id === targetId);
    if (match) {
      setSelectedOrder(match);
      openedFromParamRef.current = true;
    }
  }, [orders, route.params?.orderId]);

  const { refreshing, onRefresh } = useRefresh(loadOrders);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Order Placed':
        return SEMANTIC.info;
      case 'Confirmed':
        return '#8B5CF6';
      case 'Processing':
        return '#F59E0B';
      case 'Shipped':
        return '#06B6D4';
      case 'Out for Delivery':
        return '#F97316';
      case 'Delivered':
        return SEMANTIC.success;
      case 'Received':
        return '#10B981';
      case 'Cancelled':
        return SEMANTIC.danger;
      default:
        return colors.textSecondary;
    }
  };

  const filteredOrders = useMemo(() => {
    if (filter === 'all') return orders;
    if (filter === 'active') {
      return orders.filter(
        o =>
          o.status !== 'Delivered' &&
          o.status !== 'Received' &&
          o.status !== 'Cancelled',
      );
    }
    if (filter === 'cancelled') {
      return orders.filter(o => o.status === 'Cancelled');
    }
    return orders.filter(
      o => o.status === 'Delivered' || o.status === 'Received',
    );
  }, [orders, filter]);

  const filterCount = useMemo(() => {
    switch (filter) {
      case 'active':
        return orders.filter(
          o =>
            o.status !== 'Delivered' &&
            o.status !== 'Received' &&
            o.status !== 'Cancelled',
        ).length;
      case 'cancelled':
        return orders.filter(o => o.status === 'Cancelled').length;
      case 'completed':
        return orders.filter(
          o => o.status === 'Delivered' || o.status === 'Received',
        ).length;
      default:
        return orders.length;
    }
  }, [orders, filter]);

  const handleCancelOrder = async (order: Order) => {
    // Real backend-tracked orders collect a reason on a dedicated screen
    // (so the seller notification has something meaningful to say) —
    // local/guest mock orders keep the old inline-confirm flow below since
    // there's no seller to notify for those.
    if (isAuthenticated && currentUserId && currentUserId !== 'guest') {
      setSelectedOrder(null);
      navigation.navigate('CancelOrder', { orderId: order.id });
      return;
    }

    showAlert({
      title: 'Cancel Order',
      message: 'Cancel this order? The items will be returned to stock.',
      variant: 'warning',
      actions: [
        { text: 'No', style: 'cancel' },
        {
          text: 'Cancel Order',
          style: 'destructive',
          onPress: async () => {
            setCancelLoading(true);
            try {
              const userId = currentUserId || 'guest';
              const now = new Date();
              const cancelDate = now.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              });
              const cancelTime = now.toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
              });

              const updatedOrders = orders.map(o =>
                o.id === order.id
                  ? {
                      ...o,
                      status: 'Cancelled',
                      cancelledDate: cancelDate,
                      cancelledTime: cancelTime,
                    }
                  : o,
              );
              await AsyncStorage.setItem(
                `@orders_${userId}`,
                JSON.stringify(updatedOrders),
              );
              setOrders(updatedOrders);

              const updated = updatedOrders.find(o => o.id === order.id);
              if (updated) setSelectedOrder(updated);

              await restoreStockForOrder(order.products);

              addNotification({
                title: `Order #${order.id.slice(-6)} Cancelled`,
                message: `Your order placed on ${order.date} at ${order.time} has been CANCELLED on ${cancelDate} at ${cancelTime}. No payment was charged and the items have been returned to stock.`,
                category: 'Cancelled',
              });

              showToast.success('Order cancelled. Stock has been updated.');
            } finally {
              setCancelLoading(false);
            }
          },
        },
      ],
    });
  };

  const handleDeleteOrder = (orderId: string) => {
    showAlert({
      title: 'Delete Order',
      message: 'Remove this order from your history?',
      variant: 'error',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const userId = currentUserId || 'guest';
            const updated = orders.filter(o => o.id !== orderId);
            await AsyncStorage.setItem(
              `@orders_${userId}`,
              JSON.stringify(updated),
            );
            setOrders(updated);
            setSelectedOrder(null);
          },
        },
      ],
    });
  };

  const handleMarkReceived = async (order: Order) => {
    if (receivedLoading) return;
    setReceivedLoading(true);
    try {
      if (isAuthenticated && currentUserId && currentUserId !== 'guest') {
        await orderApi.markReceived(order.id);
        await loadOrders();
        setSelectedOrder(prev => (prev && prev.id === order.id ? { ...prev, status: 'Received' } : prev));
        showAlert({
          title: 'Thank You!',
          message: 'We are glad you received your order.',
          variant: 'success',
        });
        return;
      }

      const userId = currentUserId || 'guest';
      const updatedOrders = orders.map(o =>
        o.id === order.id ? { ...o, status: 'Received' } : o,
      );
      await AsyncStorage.setItem(
        `@orders_${userId}`,
        JSON.stringify(updatedOrders),
      );
      setOrders(updatedOrders);
      const updated = updatedOrders.find(o => o.id === order.id);
      if (updated) setSelectedOrder(updated);
      showAlert({
        title: 'Thank You!',
        message: 'We are glad you received your order.',
        variant: 'success',
      });
    } finally {
      setReceivedLoading(false);
    }
  };

  const renderOrderCard = (item: Order) => (
    <TouchableOpacity
      key={item.id}
      style={[styles.listCard, { backgroundColor: colors.surface }, shadow(1)]}
      onPress={() => setSelectedOrder(item)}
      activeOpacity={0.8}
    >
      <View style={styles.listCardHeader}>
        <Text style={[styles.listCardTitle, { color: colors.text }]}>
          Order #{item.id.slice(-6)}
        </Text>
        <StatusBadge status={item.status} size="sm" />
      </View>
      <Text style={[styles.listCardDetail, { color: colors.textSecondary }]}>
        {item.products.length} item(s) - {formatPrice(item.totalBill)}
      </Text>
      <Text style={[styles.listCardDetail, { color: colors.textSecondary }]}>
        {item.date} at {item.time}
      </Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="My Orders" />

      <View style={styles.filterRow}>
        {(['all', 'active', 'completed', 'cancelled'] as const).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.filterChip,
              { borderColor: colors.border },
              filter === tab && { backgroundColor: colors.primary },
            ]}
            onPress={() => setFilter(tab)}
          >
            <Text
              style={[
                styles.filterChipText,
                {
                  color:
                    filter === tab ? colors.primaryText : colors.textSecondary,
                },
              ]}
            >
              {tab === 'all'
                ? 'All'
                : tab === 'active'
                  ? 'Active'
                  : tab === 'completed'
                    ? 'Completed'
                    : 'Cancelled'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.filterCountContainer}>
        <Text style={[styles.filterCountText, { color: colors.textSecondary }]}>
          {filterCount} {filterCount === 1 ? 'Order' : 'Orders'} in{' '}
          {filter.charAt(0).toUpperCase() + filter.slice(1)}
        </Text>
      </View>

      {loading ? (
        <ModalScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          <ListRowSkeleton count={6} />
        </ModalScrollView>
      ) : orders.length === 0 ? (
        <EmptyState icon="receipt-outline" title="No orders yet" />
      ) : filteredOrders.length === 0 ? (
        <EmptyState title="No orders in this filter" />
      ) : (
        <ModalFlatList
          data={filteredOrders}
          keyExtractor={item => item.id}
          renderItem={({ item }) => renderOrderCard(item)}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          removeClippedSubviews={true}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      )}

      <ModalSheet
        visible={selectedOrder !== null}
        onClose={() => setSelectedOrder(null)}
        title="Order Details"
        right={
          !isAuthenticated || !currentUserId || currentUserId === 'guest' ? (
            <TouchableOpacity
              onPress={() => selectedOrder && handleDeleteOrder(selectedOrder.id)}
            >
              <Ionicons name="trash-outline" size={24} color={SEMANTIC.danger} />
            </TouchableOpacity>
          ) : undefined
        }
      >
        {selectedOrder && (
          <ModalScrollView
            style={styles.modalBody}
            contentContainerStyle={styles.modalBodyContent}
          >
            <View
              style={[
                styles.statusBox,
                {
                  backgroundColor: getStatusColor(selectedOrder.status) + '15',
                },
              ]}
            >
              <Text
                style={[
                  styles.statusBoxText,
                  { color: getStatusColor(selectedOrder.status) },
                ]}
              >
                {selectedOrder.status}
              </Text>
            </View>

            <ReceiptCapture
              ref={receiptRef}
              data={receiptDataFor(selectedOrder)}
            />

            <ReceiptActions
              label="Receipt"
              captureRef={receiptRef}
              data={receiptDataFor(selectedOrder)}
            />

            {selectedOrder.status !== 'Cancelled' &&
              (selectedOrder.status === 'Delivered' || selectedOrder.status === 'Received' ? (
                <Button
                  title="Refund"
                  variant="outline"
                  leftIcon={
                    <Ionicons name="cash-outline" size={20} color={colors.primary} />
                  }
                  onPress={() => {
                    setSelectedOrder(null);
                    navigation.navigate('RefundRequest', { orderId: selectedOrder.id });
                  }}
                  style={styles.trackButtonSpacing}
                />
              ) : (
                <Button
                  title="Track Order"
                  variant="outline"
                  leftIcon={
                    <Ionicons name="location-outline" size={20} color={colors.primary} />
                  }
                  onPress={() => {
                    setSelectedOrder(null);
                    navigation.navigate('OrderTracking', { orderId: selectedOrder.id });
                  }}
                  style={styles.trackButtonSpacing}
                />
              ))}

            {isCancellable(selectedOrder.status) && (
              <Button
                title="Cancel Order"
                variant="danger"
                leftIcon={
                  <Ionicons name="close-circle-outline" size={20} color="#fff" />
                }
                onPress={() => handleCancelOrder(selectedOrder)}
                loading={cancelLoading}
                disabled={cancelLoading}
              />
            )}

            {selectedOrder.status === 'Delivered' && (
              <Button
                title="Mark as Received"
                onPress={() => handleMarkReceived(selectedOrder)}
                loading={receivedLoading}
                disabled={receivedLoading}
              />
            )}
          </ModalScrollView>
        )}
      </ModalSheet>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    filterRow: {
      flexDirection: 'row',
      paddingHorizontal: SPACING.screen,
      paddingVertical: SPACING.sm,
    },
    filterChip: {
      flex: 1,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      paddingVertical: SPACING.sm,
      alignItems: 'center',
      marginHorizontal: SPACING.xxs,
    },
    filterChipText: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.medium as any,
    },
    filterCountContainer: {
      paddingHorizontal: SPACING.screen,
      paddingVertical: SPACING.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    filterCountText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.medium,
    },
    list: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: SPACING.screen,
    paddingTop: SPACING.sm,
  },
  listCard: {
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  listCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  listCardTitle: {
    fontSize: FONT_SIZE.lg,
    fontWeight: FONT_WEIGHT.semibold as any,
  },
    listCardDetail: {
      fontSize: FONT_SIZE.sm,
      marginTop: SPACING.xxs,
    },
    modalBody: {
    flex: 1,
  },
  modalBodyContent: {
    padding: SPACING.screen,
    paddingBottom: SPACING.xl,
  },
  statusBox: {
    padding: SPACING.lg,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  statusBoxText: {
    fontSize: FONT_SIZE.xl,
    fontWeight: FONT_WEIGHT.bold as any,
  },
  productRow: {
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.sm,
  },
  productName: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.medium as any,
  },
  productDetail: {
    fontSize: FONT_SIZE.sm,
    marginTop: SPACING.xxs,
  },
  totalsBox: {
    padding: SPACING.lg,
    borderRadius: RADIUS.md,
    marginTop: SPACING.md,
    marginBottom: SPACING.lg,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  totalLabel: {
    fontSize: FONT_SIZE.md,
  },
  totalValue: {
    fontSize: FONT_SIZE.lg,
    fontWeight: FONT_WEIGHT.semibold as any,
  },
  dateTimeText: {
    fontSize: FONT_SIZE.sm,
    marginTop: SPACING.xs,
  },
    cancelledText: {
      fontSize: FONT_SIZE.sm,
      marginTop: SPACING.xs,
      textAlign: 'center',
      fontWeight: FONT_WEIGHT.semibold as any,
    },
    trackButtonSpacing: {
      marginBottom: SPACING.md,
    },
  });

export default MyOrdersScreen;
