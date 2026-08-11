import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import StatusBadge from '../../../components/common/StatusBadge';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import ModalSheet from '../../../components/layouts/ModalSheet';
import { mapOrderStatus } from '../../../features/seller/api/sellerApi';
import { adminApi, AdminOrderData } from '../../../features/admin/api/adminApi';
import { formatPrice } from '../../../utils/format';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminOrders'>;

const RowSeparator = () => {
  const { colors } = useTheme();
  return <View style={[rowSeparatorStyles.separator, { backgroundColor: colors.border }]} />;
};

const rowSeparatorStyles = StyleSheet.create({
  separator: { height: 1, marginVertical: SPACING.xxs },
});

const formatDate = (iso: string) => (iso ? iso.split('T')[0] : '');

const AdminOrdersScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [search, setSearch] = useState('');
  const [orders, setOrders] = useState<AdminOrderData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderData | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);
      const res = await adminApi.getOrders({ search: search || undefined });
      setOrders(res.data.orders ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchOrders();
    }, [fetchOrders]),
  );

  const closeModal = () => setSelectedOrder(null);

  const renderRow = ({ item }: { item: AdminOrderData }) => (
    <TouchableOpacity
      style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => setSelectedOrder(item)}
      activeOpacity={0.7}
    >
      <View style={styles.colFlex2}>
        <Text style={[styles.colName, { color: colors.text }]} numberOfLines={1}>#{item.orderNumber?.slice(-6) || item._id.slice(-6)}</Text>
        <Text style={[styles.colEmail, { color: colors.textSecondary }]} numberOfLines={1}>{item.userId?.firstName} {item.userId?.lastName}</Text>
      </View>
      <Text style={[styles.colStat, { color: colors.text }]}>{formatPrice(item.total)}</Text>
      <Text style={[styles.colDate, { color: colors.textSecondary }]}>{formatDate(item.createdAt)}</Text>
      <View style={styles.colCenter}>
        <StatusBadge status={mapOrderStatus(item.status)} />
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Orders" />
      {error ? (
        <ErrorState
          title="Could not load orders"
          message="Something went wrong while loading orders. Please try again."
          onRetry={fetchOrders}
        />
      ) : (
        <ModalScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <TextInput placeholder="Search orders..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
          </View>

          <View style={styles.tableHeader}>
            <View style={styles.colFlex2}><Text style={[styles.headerText, { color: colors.textSecondary }]}>Order</Text></View>
            <Text style={[styles.headerText, styles.headerTextCenter, { color: colors.textSecondary }]}>Amount</Text>
            <Text style={[styles.headerText, styles.headerTextCenter, { color: colors.textSecondary }]}>Date</Text>
            <Text style={[styles.headerText, styles.headerTextCenter, { color: colors.textSecondary }]}>Status</Text>
          </View>

          {loading ? (
            <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
          ) : orders.length === 0 ? (
            <EmptyState icon="receipt-outline" title="No orders found" />
          ) : (
            <FlatList data={orders} keyExtractor={item => item._id} renderItem={renderRow} ItemSeparatorComponent={RowSeparator} scrollEnabled={false} />
          )}
        </ModalScrollView>
      )}

      <ModalSheet visible={!!selectedOrder} onClose={closeModal} title="Order Details">
        {selectedOrder && (
          <View style={styles.modalContent}>
            <View style={styles.modalTopRow}>
              <Text style={[styles.modalOrderId, { color: colors.text }]}>
                #{selectedOrder.orderNumber?.slice(-6) || selectedOrder._id.slice(-6)}
              </Text>
              <StatusBadge status={mapOrderStatus(selectedOrder.status)} />
            </View>
            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>
              {selectedOrder.userId?.firstName} {selectedOrder.userId?.lastName}
            </Text>
            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>{selectedOrder.userId?.email}</Text>
            <Text style={[styles.modalAmount, { color: colors.primary }]}>{formatPrice(selectedOrder.total)}</Text>
            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>
              Payment: {selectedOrder.paymentMethod?.toUpperCase()} ({selectedOrder.paymentStatus})
            </Text>
            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>
              Placed on {formatDate(selectedOrder.createdAt)}
            </Text>

            <Text style={[styles.modalSectionTitle, { color: colors.text }]}>Items</Text>
            {selectedOrder.items?.map((item) => (
              <View key={item._id} style={styles.itemRow}>
                <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={1}>
                  {item.quantity}× {item.name}
                </Text>
                <Text style={[styles.itemTotal, { color: colors.textSecondary }]}>{formatPrice(item.total)}</Text>
              </View>
            ))}

            <View style={styles.itemRow}>
              <Text style={[styles.itemName, { color: colors.textSecondary }]}>Subtotal</Text>
              <Text style={[styles.itemTotal, { color: colors.textSecondary }]}>{formatPrice(selectedOrder.subtotal)}</Text>
            </View>
            {!!selectedOrder.discount && selectedOrder.discount > 0 && (
              <View style={styles.itemRow}>
                <Text style={[styles.itemName, { color: SEMANTIC.success }]}>
                  Discount{selectedOrder.couponCode ? ` (${selectedOrder.couponCode})` : ''}
                </Text>
                <Text style={[styles.itemTotal, { color: SEMANTIC.success }]}>
                  −{formatPrice(selectedOrder.discount)}
                </Text>
              </View>
            )}

            <View style={[styles.viewOnlyNote, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.viewOnlyText, { color: colors.textSecondary }]}>
                Order fulfillment status is managed by the seller and shown here read-only.
              </Text>
            </View>
          </View>
        )}
      </ModalSheet>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    searchBar: { flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS.md, borderWidth: 1, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, marginBottom: SPACING.md, gap: SPACING.sm },
    searchInput: { flex: 1, fontSize: FONT_SIZE.md },
    tableHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: SPACING.sm, paddingHorizontal: SPACING.sm, marginBottom: SPACING.xs },
    headerText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold, flex: 1 },
    headerTextCenter: { textAlign: 'center' },
    colFlex2: { flex: 2 },
    colCenter: { flex: 1, alignItems: 'center' },
    colName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    colEmail: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    colStat: { fontSize: FONT_SIZE.sm, color: colors.textSecondary, flex: 1, textAlign: 'center' },
    colDate: { fontSize: FONT_SIZE.sm, color: colors.textSecondary, flex: 1, textAlign: 'center' },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, marginBottom: SPACING.xs, gap: SPACING.sm },
    separator: { height: 1, marginVertical: SPACING.xxs },
    modalContent: { padding: SPACING.screen, paddingTop: 0 },
    modalTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    modalOrderId: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold },
    modalDetail: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs },
    modalAmount: { fontSize: FONT_SIZE['2xl'], fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.sm },
    modalSectionTitle: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.xl, marginBottom: SPACING.sm },
    itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: SPACING.xs },
    itemName: { fontSize: FONT_SIZE.md, flex: 1, marginRight: SPACING.sm },
    itemTotal: { fontSize: FONT_SIZE.md },
    viewOnlyNote: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, marginTop: SPACING.lg },
    viewOnlyText: { fontSize: FONT_SIZE.sm, lineHeight: 18 },
  });

export default AdminOrdersScreen;
