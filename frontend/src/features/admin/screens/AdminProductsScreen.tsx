import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import StatusBadge from '../../../components/common/StatusBadge';
import Button from '../../../components/buttons/Button';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { showToast } from '../../../utils/toast';
import { adminApi, AdminProductData } from '../../../features/admin/api/adminApi';
import { formatPrice } from '../../../utils/format';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminProducts'>;

const STATUS_MAP: Record<string, string> = { active: 'Active', inactive: 'Inactive', out_of_stock: 'Out of Stock' };

const RowSeparator = () => {
  const { colors } = useTheme();
  return <View style={[rowSeparatorStyles.separator, { backgroundColor: colors.border }]} />;
};

const rowSeparatorStyles = StyleSheet.create({
  separator: { height: 1, marginVertical: SPACING.xxs },
});

const AdminProductsScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<AdminProductData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);
      const res = await adminApi.getProducts({ search: search || undefined });
      setProducts(res.data.products ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchProducts();
    }, [fetchProducts]),
  );

  const handleToggleStatus = async (item: AdminProductData) => {
    const nextStatus = item.status === 'active' ? 'inactive' : 'active';
    try {
      await adminApi.updateProduct(item._id, { status: nextStatus });
      showToast.success(nextStatus === 'active' ? 'Product activated' : 'Product deactivated');
      fetchProducts();
    } catch {
      showToast.error('Failed to update product');
    }
  };

  const handleDelete = (item: AdminProductData) => {
    showAlert({
      title: 'Delete Product',
      message: `Are you sure you want to delete ${item.name}? This cannot be undone.`,
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await adminApi.deleteProduct(item._id);
              showToast.success('Product deleted');
              fetchProducts();
            } catch {
              showToast.error('Failed to delete product');
            }
          },
        },
      ],
    });
  };

  const renderRow = ({ item }: { item: AdminProductData }) => (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.row}>
        <View style={styles.colFlex2}>
          <Text style={[styles.colName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
          <Text style={[styles.colEmail, { color: colors.textSecondary }]} numberOfLines={1}>{item.seller} / {item.category}</Text>
        </View>
        <Text style={[styles.colStat, { color: colors.text }]}>{formatPrice(item.price)}</Text>
        <Text style={[styles.colStat, { color: colors.text }]}>{item.stock}</Text>
        <View style={styles.colCenter}>
          <StatusBadge status={STATUS_MAP[item.status] ?? item.status} />
        </View>
      </View>
      <View style={styles.actions}>
        <Button
          title={item.status === 'active' ? 'Deactivate' : 'Activate'}
          onPress={() => handleToggleStatus(item)}
          variant="secondary"
          size="sm"
          fullWidth={false}
          style={styles.actionBtn}
        />
        <Button title="Delete" onPress={() => handleDelete(item)} variant="danger-outline" size="sm" fullWidth={false} style={styles.actionBtn} />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Products" />
      {error ? (
        <ErrorState
          title="Could not load products"
          message="Something went wrong while loading products. Please try again."
          onRetry={fetchProducts}
        />
      ) : (
        <ModalScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <TextInput placeholder="Search products..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
          </View>

          <View style={styles.tableHeader}>
            <View style={styles.colFlex2}><Text style={[styles.headerText, { color: colors.textSecondary }]}>Product</Text></View>
            <Text style={[styles.headerText, styles.headerTextCenter, { color: colors.textSecondary }]}>Price</Text>
            <Text style={[styles.headerText, styles.headerTextCenter, { color: colors.textSecondary }]}>Stock</Text>
            <Text style={[styles.headerText, styles.headerTextCenter, { color: colors.textSecondary }]}>Status</Text>
          </View>

          {loading ? (
            <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
          ) : products.length === 0 ? (
            <EmptyState icon="cube-outline" title="No products found" />
          ) : (
            <FlatList data={products} keyExtractor={item => item._id} renderItem={renderRow} ItemSeparatorComponent={RowSeparator} scrollEnabled={false} />
          )}
        </ModalScrollView>
      )}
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
    card: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, marginBottom: SPACING.xs },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACING.sm },
    separator: { height: 1, marginVertical: SPACING.xxs },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs, marginTop: SPACING.sm },
    actionBtn: { paddingHorizontal: SPACING.md },
  });

export default AdminProductsScreen;
