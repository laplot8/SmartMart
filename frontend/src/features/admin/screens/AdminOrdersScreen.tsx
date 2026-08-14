import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalFlatList } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import StatusBadge from '../../../components/common/StatusBadge';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import ModalSheet from '../../../components/layouts/ModalSheet';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import { mapOrderStatus } from '../../../features/seller/api/sellerApi';
import { adminApi, AdminOrderData } from '../../../features/admin/api/adminApi';
import { formatPrice } from '../../../utils/format';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminOrders'>;

const formatDate = (iso: string) => (iso ? iso.split('T')[0] : '');
const PAGE_SIZE = 20;

const AdminOrdersScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [search, setSearch] = useState('');
  const [orders, setOrders] = useState<AdminOrderData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderData | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);
      const res = await adminApi.getOrders({ page: 1, limit: PAGE_SIZE, search: search || undefined });
      setOrders(res.data.orders ?? []);
      setPage(1);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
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

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || loading) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await adminApi.getOrders({ page: nextPage, limit: PAGE_SIZE, search: search || undefined });
      setOrders(prev => [...prev, ...(res.data.orders ?? [])]);
      setPage(nextPage);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
    } catch {
    } finally {
      setLoadingMore(false);
    }
  }, [page, hasMore, loading, loadingMore, search]);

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
      <Text style={[styles.colStat, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{formatPrice(item.total)}</Text>
      <View style={styles.colCenter}>
        <StatusBadge status={mapOrderStatus(item.status)} size="sm" style={styles.badgeCenter} />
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
      ) : loading ? (
        <>
          <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border, marginHorizontal: SPACING.screen, marginTop: SPACING.screen }]}>
            <TextInput placeholder="Search orders..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
          </View>
          <View style={styles.skeletonWrap}>
            <ListRowSkeleton count={7} />
          </View>
        </>
      ) : (
        <ModalFlatList
          data={orders}
          keyExtractor={item => item._id}
          renderItem={renderRow}
          ListHeaderComponent={
            <>
              <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <TextInput placeholder="Search orders..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
              </View>
              <View style={styles.tableHeader}>
                <View style={styles.colFlex2}><Text style={[styles.headerText, { color: colors.textSecondary }]} numberOfLines={1}>Order</Text></View>
                <Text style={[styles.headerStatFixed, { color: colors.textSecondary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Amount</Text>
                <View style={styles.colCenter}><Text style={[styles.headerCenterText, { color: colors.textSecondary }]} numberOfLines={1}>Status</Text></View>
              </View>
            </>
          }
          ListEmptyComponent={<EmptyState icon="receipt-outline" title="No orders found" />}
          contentContainerStyle={styles.content}
          onEndReachedThreshold={0.5}
          onEndReached={loadMore}
          ListFooterComponent={
            loadingMore ? <ActivityIndicator color={colors.primary} style={{ marginVertical: SPACING.md }} /> : null
          }
          refreshControl={
            <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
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
    skeletonWrap: { paddingHorizontal: SPACING.screen },
    searchBar: { flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS.md, borderWidth: 1, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, marginBottom: SPACING.md, gap: SPACING.sm },
    searchInput: { flex: 1, fontSize: FONT_SIZE.md },
    // Horizontal padding and gap must match `row` exactly (SPACING.md /
    // SPACING.sm below) — the header has no border to eat into its box like
    // the row cards do, but sharing the same padding/gap keeps every column
    // lined up with the values underneath it instead of drifting left.
    tableHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACING.sm, paddingVertical: SPACING.sm, paddingHorizontal: SPACING.md, marginBottom: SPACING.xs },
    headerText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold, flex: 1 },
    // Plain text style for the Status header's label — the width comes from
    // wrapping it in a colCenter View (same box colCenter uses below), not
    // from a width/minWidth on the Text itself. A bare Text with minWidth
    // resolves its space-between position slightly differently than a View
    // with minWidth does, which is what was pushing "Status" to drift right
    // of the badge underneath it.
    headerCenterText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold, textAlign: 'center' },
    // Matches colStat's width exactly, same reasoning as headerTextFixed —
    // a fixed pixel width (not flex:1) also stops "Amount" wrapping onto a
    // second line in the narrow column that flex:1 gave it.
    headerStatFixed: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold, width: 72, textAlign: 'center' },
    // Sole flexible column — it absorbs whatever space the two fixed
    // columns leave. minWidth:0 (not a pixel floor) is deliberate: a floor
    // here can exceed the space actually available on a narrow device, and
    // the row then overflows its card and clips the Status badge off the
    // right edge. Letting it shrink keeps the row inside the card; the
    // Texts already carry numberOfLines={1} so they truncate cleanly.
    colFlex2: { flex: 1, minWidth: 0 },
    // Fixed width (not flex, not minWidth) so the header cell and the row
    // cell below it are always the exact same box — a minWidth cell grows
    // with a wide badge ("Order Placed") and silently stops matching the
    // header. Sized to fit that longest label on one line.
    colCenter: { width: 92, alignItems: 'center' },
    // StatusBadge defaults to alignSelf:'flex-start', which overrides this
    // column's alignItems:'center' and pins the badge to the column's left
    // edge while the header label stays centered. This puts it back.
    badgeCenter: { alignSelf: 'center' },
    colName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    colEmail: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    // Matches headerStatFixed's width exactly.
    colStat: { fontSize: FONT_SIZE.sm, color: colors.textSecondary, width: 72, textAlign: 'center' },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, marginBottom: SPACING.xs, gap: SPACING.sm },
    separator: { height: 1, marginVertical: SPACING.xxs },
    // paddingTop stays 0: ModalSheet's body already applies the default top padding.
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
