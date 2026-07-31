import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import StatusBadge from '../../../components/common/StatusBadge';
import Button from '../../../components/buttons/Button';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import { adminApi, AdminSellerData } from '../../../features/admin/api/adminApi';
import { showToast } from '../../../utils/toast';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'Sellers'>;

const STATUS_BADGE_MAP: Record<string, string> = {
  approved: 'Delivered',
  pending: 'Processing',
  rejected: 'Cancelled',
};

const RowSeparator = () => {
  const { colors } = useTheme();
  return <View style={[rowSeparatorStyles.separator, { backgroundColor: colors.border }]} />;
};

const rowSeparatorStyles = StyleSheet.create({
  separator: { height: 1, marginVertical: SPACING.xxs },
});

const SellersScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [search, setSearch] = useState('');
  const [sellers, setSellers] = useState<AdminSellerData[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSellers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getSellers({ search: search || undefined });
      setSellers(res.data.sellers);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchSellers();
  }, [fetchSellers]);

  const handleApprove = async (id: string) => {
    try {
      await adminApi.updateSeller(id, { approvalStatus: 'approved' });
      showToast.success('Seller approved');
      fetchSellers();
    } catch { showToast.error('Failed to approve seller'); }
  };

  const handleReject = async (id: string) => {
    try {
      await adminApi.updateSeller(id, { approvalStatus: 'rejected' });
      showToast.success('Seller rejected');
      fetchSellers();
    } catch { showToast.error('Failed to reject seller'); }
  };

  const formatSimplePrice = (n: number) => {
    if (n >= 1000) return `$${(n / 1000).toFixed(1)}k`;
    return `$${n}`;
  };

  const renderRow = ({ item }: { item: AdminSellerData }) => (
    <View style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.colFlex}>
        <Text style={[styles.colName, { color: colors.text }]}>{item.shopName}</Text>
        <Text style={[styles.colEmail, { color: colors.textSecondary }]}>{item.name}</Text>
      </View>
      <Text style={[styles.colStat, { color: colors.text }]}>{item.totalProducts}</Text>
      <Text style={[styles.colStat, { color: colors.text }]}>{formatSimplePrice(item.totalRevenue)}</Text>
      <StatusBadge status={STATUS_BADGE_MAP[item.status] ?? item.status} />
      {item.status === 'pending' && (
        <View style={styles.actions}>
          <Button title="Approve" onPress={() => handleApprove(item._id)} variant="primary" />
          <Button title="Reject" onPress={() => handleReject(item._id)} variant="secondary" />
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Sellers" />
      <ModalScrollView contentContainerStyle={styles.content}>
        <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TextInput placeholder="Search sellers..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
        </View>

        <View style={styles.tableHeader}>
          <View style={styles.colFlex}><Text style={[styles.headerText, { color: colors.textSecondary }]}>Seller</Text></View>
          <Text style={[styles.headerText, { color: colors.textSecondary }]}>Products</Text>
          <Text style={[styles.headerText, { color: colors.textSecondary }]}>Revenue</Text>
          <Text style={[styles.headerText, { color: colors.textSecondary }]}>Status</Text>
          <Text style={[styles.headerText, { color: colors.textSecondary }]}>Action</Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
        ) : (
          <FlatList data={sellers} keyExtractor={item => item._id} renderItem={renderRow} ItemSeparatorComponent={RowSeparator} scrollEnabled={false} />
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
    colFlex: { flex: 2 },
    colName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    colEmail: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    colStat: { fontSize: FONT_SIZE.sm, color: colors.textSecondary, flex: 1, textAlign: 'center' },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, marginBottom: SPACING.xs, gap: SPACING.sm },
    separator: { height: 1, marginVertical: SPACING.xxs },
    actions: { flexDirection: 'row', gap: SPACING.xs },
  });

export default SellersScreen;
