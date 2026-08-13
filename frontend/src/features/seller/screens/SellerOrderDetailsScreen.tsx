import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import StatusBadge from '../../../components/common/StatusBadge';
import { sellerApi, SellerOrderData, mapOrderStatus } from '../../../features/seller/api/sellerApi';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { formatPrice } from '../../../utils/format';
import { showToast } from '../../../utils/toast';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerOrderDetails'>;

const STATUS_OPTIONS = ['placed', 'packed', 'shipped', 'delivered', 'cancelled'];

// The forward fulfillment path — a seller can only ever advance one step at
// a time (never skip ahead or go back), or cancel any time before delivery.
// Mirrored on the backend (sellerService.updateOrderStatus) so the rule
// holds even if this screen's buttons are somehow bypassed.
const ORDER_FULFILLMENT_FLOW = ['placed', 'packed', 'shipped', 'delivered'];

const isStatusSelectable = (status: string, currentStatus: string): boolean => {
  if (currentStatus === 'cancelled' || currentStatus === 'delivered' || currentStatus === 'received') {
    return false;
  }
  if (status === 'cancelled') return true;
  const currentIndex = ORDER_FULFILLMENT_FLOW.indexOf(currentStatus);
  const nextIndex = ORDER_FULFILLMENT_FLOW.indexOf(status);
  return nextIndex === currentIndex + 1;
};

const SellerOrderDetailsScreen = ({ route }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { orderId } = route.params;
  const [order, setOrder] = useState<SellerOrderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const fetchOrder = useCallback(async () => {
    try {
      setLoading(true);
      const res = await sellerApi.getOrderById(orderId);
      setOrder(res.data.order);
    } catch {
      showToast.error('Failed to load order');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchOrder();
    }, [fetchOrder]),
  );

  const handleStatusChange = async (newStatus: string) => {
    if (newStatus === order?.status) return;
    setUpdating(true);
    try {
      await sellerApi.updateOrderStatus(orderId, newStatus);
      showToast.success(`Status updated to ${mapOrderStatus(newStatus)}`);
      fetchOrder();
    } catch {
      showToast.error('Failed to update status');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Order Details" />
        <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Order Details" />
        <View style={styles.center}><Text style={{ color: colors.textSecondary }}>Order not found</Text></View>
      </SafeAreaView>
    );
  }

  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };
  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };
  const customerName = order.userId ? `${order.userId.firstName} ${order.userId.lastName}` : 'Unknown';
  const customerEmail = order.userId?.email || '';
  const shippingAddr = `${order.shippingAddress?.line1}, ${order.shippingAddress?.city}, ${order.shippingAddress?.state} ${order.shippingAddress?.postalCode}`;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Order Details" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={[styles.headerCard, { backgroundColor: colors.surface }]}>
          <View style={styles.headerRow}>
            <Text style={[styles.orderId, { color: colors.text }]}>#{order.orderNumber?.slice(-6) || order._id.slice(-6)}</Text>
            <StatusBadge status={mapOrderStatus(order.status)} size="lg" />
          </View>
          <Text style={[styles.orderDate, { color: colors.textSecondary }]}>{formatDate(order.createdAt)} at {formatTime(order.createdAt)}</Text>
          <Text style={[styles.customerName, { color: colors.text }]}>{customerName}</Text>
          <Text style={[styles.customerEmail, { color: colors.textSecondary }]}>{customerEmail}</Text>
        </View>

        <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Order Info</Text>
          <View style={styles.infoRow}><Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Payment</Text><Text style={[styles.infoValue, { color: colors.text }]}>{order.paymentMethod}</Text></View>
          <View style={[styles.infoRow, styles.infoRowLast]}><Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Shipping</Text><Text style={[styles.infoValue, { color: colors.text }]}>{shippingAddr}</Text></View>
        </View>

        <View style={[styles.itemsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Items ({totalQty})</Text>
          {order.items.map((item, idx) => (
            <View key={item._id || idx} style={styles.itemRow}>
              <View style={styles.itemInfo}>
                <Text style={[styles.itemName, { color: colors.text }]}>{item.name}</Text>
                <Text style={[styles.itemQty, { color: colors.textSecondary }]}>Qty: {item.quantity}</Text>
              </View>
              <Text style={[styles.itemSubtotal, { color: colors.text }]}>{formatPrice(item.total)}</Text>
            </View>
          ))}
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: colors.text }]}>Total</Text>
            <Text style={[styles.totalValue, { color: colors.primary }]}>{formatPrice(order.total)}</Text>
          </View>
        </View>

        <View style={[styles.statusCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Update Status</Text>
          <View style={styles.statusGrid}>
            {STATUS_OPTIONS.map((s) => {
              const isActive = order.status === s;
              const selectable = !isActive && isStatusSelectable(s, order.status);
              return (
                <TouchableOpacity
                  key={s}
                  style={[
                    styles.statusOption,
                    { borderColor: colors.border },
                    isActive && { backgroundColor: colors.primary, borderColor: colors.primary },
                    !isActive && !selectable && styles.statusOptionDisabled,
                  ]}
                  onPress={() => handleStatusChange(s)}
                  disabled={!selectable || updating}
                  activeOpacity={0.7}
                >
                  <Text style={[
                    styles.statusOptionText,
                    { color: isActive ? colors.primaryText : colors.textSecondary },
                    isActive && { fontWeight: FONT_WEIGHT.bold },
                  ]}>
                    {mapOrderStatus(s)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.bottomSpacing} />
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    scroll: { flex: 1 },
    content: { padding: SPACING.screen },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    headerCard: { borderRadius: RADIUS.lg, padding: SPACING.lg, marginBottom: SPACING.md },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
    orderId: { fontSize: FONT_SIZE['2xl'], fontWeight: FONT_WEIGHT.bold },
    orderDate: { fontSize: FONT_SIZE.sm, marginBottom: SPACING.xs },
    customerName: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.semibold },
    customerEmail: { fontSize: FONT_SIZE.md, marginTop: SPACING.xs },
    infoCard: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md },
    sectionTitle: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.md },
    infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: SPACING.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
    infoRowLast: { borderBottomWidth: 0 },
    infoLabel: { fontSize: FONT_SIZE.md },
    infoValue: { fontSize: FONT_SIZE.md, flex: 1, textAlign: 'right', marginLeft: SPACING.md },
    itemsCard: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md },
    itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: SPACING.sm },
    itemInfo: { flex: 1 },
    itemName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    itemQty: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    itemSubtotal: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.bold },
    divider: { height: 1, marginVertical: SPACING.sm },
    totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    totalLabel: { fontSize: FONT_SIZE.lg },
    totalValue: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold },
    statusCard: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md },
    statusGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
    statusOption: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRadius: RADIUS.md, borderWidth: 1 },
    statusOptionDisabled: { opacity: 0.4 },
    statusOptionText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    bottomSpacing: { height: SPACING.xl },
  });

export default SellerOrderDetailsScreen;
