import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import StatusBadge from '../../../components/common/StatusBadge';
import { mapOrderStatus } from '../../../features/seller/api/sellerApi';
import { adminApi, AdminOrderData } from '../../../features/admin/api/adminApi';
import { formatPrice } from '../../../utils/format';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminOrders'>;

const RowSeparator = () => {
  const { colors } = useTheme();
  return <View style={[rowSeparatorStyles.separator, { backgroundColor: colors.border }]} />;
};

const rowSeparatorStyles = StyleSheet.create({
  separator: { height: 1, marginVertical: SPACING.xxs },
});

const AdminOrdersScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [search, setSearch] = useState('');
  const [orders, setOrders] = useState<AdminOrderData[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getOrders({ search: search || undefined });
      setOrders(res.data.orders);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const formatDate = (iso: string) => iso ? iso.split('T')[0] : '';

  const renderRow = ({ item }: { item: AdminOrderData }) => (
    <View style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.colFlex2}>
        <Text style={[styles.colName, { color: colors.text }]}>#{item.orderNumber?.slice(-6) || item._id.slice(-6)}</Text>
        <Text style={[styles.colEmail, { color: colors.textSecondary }]}>{item.userId?.firstName} {item.userId?.lastName}</Text>
      </View>
      <Text style={[styles.colStat, { color: colors.text }]}>{formatPrice(item.total)}</Text>
      <Text style={[styles.colDate, { color: colors.textSecondary }]}>{formatDate(item.createdAt)}</Text>
      <StatusBadge status={mapOrderStatus(item.status)} />
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Orders" />
      <ModalScrollView contentContainerStyle={styles.content}>
        <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TextInput placeholder="Search orders..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
        </View>

        <View style={styles.tableHeader}>
          <View style={styles.colFlex2}><Text style={[styles.headerText, { color: colors.textSecondary }]}>Order</Text></View>
          <Text style={[styles.headerText, { color: colors.textSecondary }]}>Amount</Text>
          <Text style={[styles.headerText, { color: colors.textSecondary }]}>Date</Text>
          <Text style={[styles.headerText, { color: colors.textSecondary }]}>Status</Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
        ) : (
          <FlatList data={orders} keyExtractor={item => item._id} renderItem={renderRow} ItemSeparatorComponent={RowSeparator} scrollEnabled={false} />
        )}
      </ModalScrollView>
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
    colFlex2: { flex: 2 },
    colName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    colEmail: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    colStat: { fontSize: FONT_SIZE.sm, color: colors.textSecondary, flex: 1, textAlign: 'center' },
    colDate: { fontSize: FONT_SIZE.sm, color: colors.textSecondary, flex: 1, textAlign: 'center' },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, marginBottom: SPACING.xs, gap: SPACING.sm },
    separator: { height: 1, marginVertical: SPACING.xxs },
  });

export default AdminOrdersScreen;
