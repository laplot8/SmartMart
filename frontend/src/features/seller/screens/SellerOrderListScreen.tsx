import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import StatusBadge from '../../../components/common/StatusBadge';
import { ModalFlatList, ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import { useRefresh } from '../../../hooks/useRefresh';
import { sellerApi, SellerOrderData, mapOrderStatus } from '../../../features/seller/api/sellerApi';
import { formatPrice } from '../../../utils/format';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerOrderList'>;

const STATUS_FILTERS = ['All', 'placed', 'packed', 'shipped', 'delivered', 'cancelled'];
const PAGE_SIZE = 20;

const SellerOrderListScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [orders, setOrders] = useState<SellerOrderData[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await sellerApi.getOrders({
        page: 1,
        limit: PAGE_SIZE,
        search: search || undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
      });
      setOrders(res.data.orders);
      setPage(1);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  // Single subscription for both the initial load and every re-focus —
  // using a plain mount useEffect *and* navigation.addListener('focus', ...)
  // together fired fetchOrders() twice on first open (focus also fires on
  // initial mount), and the two independent setLoading(true)/(false) calls
  // could interleave and toggle `loading` in quick succession, which
  // flashed the ActivityIndicator through a rapid mount/unmount.
  useFocusEffect(
    useCallback(() => {
      fetchOrders();
    }, [fetchOrders]),
  );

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
      const res = await sellerApi.getOrders({
        page: nextPage,
        limit: PAGE_SIZE,
        search: search || undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
      });
      setOrders(prev => [...prev, ...res.data.orders]);
      setPage(nextPage);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
    } catch {
    } finally {
      setLoadingMore(false);
    }
  }, [page, hasMore, loading, loadingMore, search, statusFilter]);

  const formatDate = (iso: string) => {
    return iso ? iso.split('T')[0] : '';
  };

  const renderOrder = useCallback(
    ({ item }: { item: SellerOrderData }) => (
      <TouchableOpacity style={[styles.orderCard, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('SellerOrderDetails', { orderId: item._id })} activeOpacity={0.7}>
        <View style={styles.orderCardHeader}>
          <View>
            <Text style={[styles.orderIdText, { color: colors.text }]}>#{item.orderNumber?.slice(-6) || item._id.slice(-6)}</Text>
            <Text style={[styles.orderCustomer, { color: colors.textSecondary }]}>{item.userId?.firstName} {item.userId?.lastName}</Text>
          </View>
          <StatusBadge status={mapOrderStatus(item.status)} />
        </View>
        <View style={styles.orderCardfooter}>
          <Text style={[styles.orderTotal, { color: colors.text }]}>{formatPrice(item.total)}</Text>
          <Text style={[styles.orderDate, { color: colors.textSecondary }]}>{formatDate(item.createdAt)}</Text>
        </View>
      </TouchableOpacity>
    ),
    [colors, navigation, styles],
  );

  const listHeader = (
    <>
      <View style={styles.searchRow}>
        <View style={[styles.searchInput, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
          <TextInput style={[styles.searchText, { color: colors.text }]} placeholder="Search orders..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} />
          {search ? <TouchableOpacity onPress={() => setSearch('')}><Ionicons name="close-circle" size={18} color={colors.textSecondary} /></TouchableOpacity> : null}
        </View>
      </View>

      <FlatList data={STATUS_FILTERS} horizontal style={styles.filterList} keyExtractor={item => item} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow} renderItem={({ item }) => (
        <TouchableOpacity style={[styles.filterChip, { borderColor: colors.border }, statusFilter === item && { backgroundColor: colors.primary }]} onPress={() => setStatusFilter(item)} activeOpacity={0.7}>
          <Text style={[styles.filterChipText, { color: statusFilter === item ? colors.primaryText : colors.textSecondary }]}>{item === 'All' ? 'All' : mapOrderStatus(item)}</Text>
        </TouchableOpacity>
      )} />

      {!loading && (
        <Text style={[styles.countText, { color: colors.textSecondary }]}>{orders.length} order{orders.length !== 1 ? 's' : ''}</Text>
      )}
    </>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Orders" />
      {loading ? (
        <ModalScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {listHeader}
          <ListRowSkeleton count={6} />
        </ModalScrollView>
      ) : (
        <ModalFlatList
          data={orders}
          keyExtractor={item => item._id}
          renderItem={renderOrder}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            <View style={styles.emptyState}><Text style={{ color: colors.textSecondary }}>No orders found</Text></View>
          }
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          onEndReachedThreshold={0.5}
          onEndReached={loadMore}
          ListFooterComponent={
            <>
              {loadingMore ? <ActivityIndicator color={colors.primary} style={{ marginVertical: SPACING.md }} /> : null}
              <View style={styles.bottomSpacing} />
            </>
          }
          refreshControl={
            <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      )}
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    searchRow: { marginBottom: SPACING.md },
    searchInput: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, gap: SPACING.sm },
    searchText: { flex: 1, fontSize: FONT_SIZE.md },
    // FlatList defaults to flexGrow:1 — harmless when it's used as another
    // FlatList's ListHeaderComponent (bounded by that list's own layout),
    // but when the loading state renders this same header as a bare
    // sibling in the screen's flex:1 column, an unconstrained horizontal
    // FlatList would otherwise stretch to fill all remaining vertical
    // space, stretching every chip into a tall pill along with it.
    filterList: { flexGrow: 0 },
    filterRow: { gap: SPACING.sm, paddingBottom: SPACING.sm },
    filterChip: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.xs, borderRadius: RADIUS.pill, borderWidth: 1 },
    filterChipText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    countText: { paddingVertical: SPACING.sm, fontSize: FONT_SIZE.md },
    emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: SPACING.xl },
    orderCard: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md, ...shadow(1) },
    orderCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: SPACING.xs },
    orderIdText: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.semibold },
    orderCustomer: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    orderCardfooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    orderTotal: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    orderDate: { fontSize: FONT_SIZE.sm },
    bottomSpacing: { height: SPACING.xl },
  });

export default SellerOrderListScreen;
