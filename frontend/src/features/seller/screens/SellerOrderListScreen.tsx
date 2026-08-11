import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import StatusBadge from '../../../components/common/StatusBadge';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { sellerApi, SellerOrderData, mapOrderStatus } from '../../../features/seller/api/sellerApi';
import { formatPrice } from '../../../utils/format';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerOrderList'>;

const STATUS_FILTERS = ['All', 'placed', 'packed', 'shipped', 'delivered', 'cancelled'];

const SellerOrderListScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [orders, setOrders] = useState<SellerOrderData[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await sellerApi.getOrders({
        search: search || undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
      });
      setOrders(res.data.orders);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchOrders();
    });
    return unsubscribe;
  }, [navigation, fetchOrders]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchOrders();
    }, [fetchOrders]),
  );

  const formatDate = (iso: string) => {
    return iso ? iso.split('T')[0] : '';
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Orders" />
      <ModalScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.searchRow}>
          <View style={[styles.searchInput, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
            <TextInput style={[styles.searchText, { color: colors.text }]} placeholder="Search orders..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} />
            {search ? <TouchableOpacity onPress={() => setSearch('')}><Ionicons name="close-circle" size={18} color={colors.textSecondary} /></TouchableOpacity> : null}
          </View>
        </View>

        <FlatList data={STATUS_FILTERS} horizontal keyExtractor={item => item} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow} renderItem={({ item }) => (
          <TouchableOpacity style={[styles.filterChip, { borderColor: colors.border }, statusFilter === item && { backgroundColor: colors.primary }]} onPress={() => setStatusFilter(item)} activeOpacity={0.7}>
            <Text style={[styles.filterChipText, { color: statusFilter === item ? colors.primaryText : colors.textSecondary }]}>{item === 'All' ? 'All' : mapOrderStatus(item)}</Text>
          </TouchableOpacity>
        )} />

        <Text style={[styles.countText, { color: colors.textSecondary }]}>{orders.length} order{orders.length !== 1 ? 's' : ''}</Text>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
        ) : orders.length === 0 ? (
          <View style={styles.emptyState}><Text style={{ color: colors.textSecondary }}>No orders found</Text></View>
        ) : (
          <FlatList data={orders} keyExtractor={item => item._id} scrollEnabled={false} renderItem={({ item }) => (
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
          )} />
        )}

        <View style={styles.bottomSpacing} />
      </ModalScrollView>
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
