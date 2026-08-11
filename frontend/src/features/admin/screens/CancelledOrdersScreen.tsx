import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import EmptyState from '../../../components/common/EmptyState';
import ModalSheet from '../../../components/layouts/ModalSheet';
import { adminApi, AdminCancelledOrderData } from '../../../features/admin/api/adminApi';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';
import { formatPrice } from '../../../utils/format';

type Props = NativeStackScreenProps<AdminStackParamList, 'CancelledOrders'>;

const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

const RowSeparator = () => {
  const { colors } = useTheme();
  return <View style={[rowSeparatorStyles.separator, { backgroundColor: colors.border }]} />;
};

const rowSeparatorStyles = StyleSheet.create({
  separator: { height: 1, marginVertical: SPACING.xxs },
});

const CancelledOrdersScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [cancelledOrders, setCancelledOrders] = useState<AdminCancelledOrderData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AdminCancelledOrderData | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getCancelledOrders({ limit: 50 });
      setCancelledOrders(res.data.orders);
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchOrders();
    }, [fetchOrders]),
  );

  const closeModal = () => setSelected(null);

  const renderRow = ({ item }: { item: AdminCancelledOrderData }) => (
    <TouchableOpacity
      style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => setSelected(item)}
      activeOpacity={0.7}
    >
      <View style={styles.rowLeft}>
        <Text style={[styles.orderId, { color: colors.text }]} numberOfLines={1}>Order {item.orderId}</Text>
        <Text style={[styles.customerName, { color: colors.textSecondary }]} numberOfLines={1}>{item.customerName}</Text>
        <Text style={[styles.sellerName, { color: colors.textSecondary }]} numberOfLines={1}>Sold by {item.sellerName}</Text>
      </View>
      <View style={styles.rowRight}>
        <Text style={[styles.amount, { color: colors.primary }]}>{formatPrice(item.amount)}</Text>
        <Text style={[styles.categoryText, { color: colors.textSecondary }]} numberOfLines={1}>{item.categoryLabel}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Cancelled Orders" />
      <ModalScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
        ) : cancelledOrders.length === 0 ? (
          <EmptyState icon="close-circle-outline" title="No cancelled orders" />
        ) : (
          <FlatList
            data={cancelledOrders}
            keyExtractor={item => item._id}
            renderItem={renderRow}
            ItemSeparatorComponent={RowSeparator}
            scrollEnabled={false}
          />
        )}
      </ModalScrollView>

      <ModalSheet visible={!!selected} onClose={closeModal} title="Cancelled Order Details">
        {selected && (
          <ModalScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <View style={styles.modalTopRow}>
              <Text style={[styles.modalOrderId, { color: colors.text }]}>Order {selected.orderId}</Text>
              <Text style={[styles.modalAmount, { color: colors.primary }]}>{formatPrice(selected.amount)}</Text>
            </View>

            <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Customer</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>{selected.customerName}</Text>
              {selected.customerEmail ? (
                <Text style={[styles.infoSubValue, { color: colors.textSecondary }]}>{selected.customerEmail}</Text>
              ) : null}
            </View>

            <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Seller</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>{selected.sellerName}</Text>
            </View>

            <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Items</Text>
              {selected.items.map((it, idx) => (
                <View key={idx} style={styles.itemRow}>
                  <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={1}>
                    {it.quantity}x {it.name}
                  </Text>
                  <Text style={[styles.itemTotal, { color: colors.textSecondary }]}>{formatPrice(it.total)}</Text>
                </View>
              ))}
            </View>

            <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Cancellation Reason</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>{selected.categoryLabel}</Text>
              <Text style={[styles.infoSubValue, { color: colors.textSecondary }]}>{selected.reason}</Text>
            </View>

            <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Timeline</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>Placed: {formatDateTime(selected.placedAt)}</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>Cancelled: {formatDateTime(selected.cancelledAt)}</Text>
            </View>
          </ModalScrollView>
        )}
      </ModalSheet>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.xs, gap: SPACING.sm, ...shadow(1) },
    rowLeft: { flex: 1 },
    rowRight: { alignItems: 'flex-end', gap: SPACING.xxs },
    orderId: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    customerName: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs },
    sellerName: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    amount: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    categoryText: { fontSize: FONT_SIZE.sm },
    modalContent: { padding: SPACING.screen, paddingTop: 0 },
    modalTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    modalOrderId: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold },
    modalAmount: { fontSize: FONT_SIZE['2xl'], fontWeight: FONT_WEIGHT.bold },
    infoCard: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, marginTop: SPACING.md },
    infoLabel: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold, textTransform: 'uppercase', letterSpacing: 0.5 },
    infoValue: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs, lineHeight: 20 },
    infoSubValue: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs, lineHeight: 18 },
    itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: SPACING.xxs },
    itemName: { fontSize: FONT_SIZE.md, flex: 1, marginRight: SPACING.sm },
    itemTotal: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
  });

export default CancelledOrdersScreen;
