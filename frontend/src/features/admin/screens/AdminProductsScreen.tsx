import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalFlatList, ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import ModalSheet from '../../../components/layouts/ModalSheet';
import { useRefresh } from '../../../hooks/useRefresh';
import StatusBadge from '../../../components/common/StatusBadge';
import Button from '../../../components/buttons/Button';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { showToast } from '../../../utils/toast';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import { adminApi, AdminProductData } from '../../../features/admin/api/adminApi';
import { formatPrice } from '../../../utils/format';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminProducts'>;

const STATUS_MAP: Record<string, string> = { active: 'Active', inactive: 'Inactive', out_of_stock: 'Out of Stock' };
const PAGE_SIZE = 20;

const AdminProductsScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<AdminProductData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selected, setSelected] = useState<AdminProductData | null>(null);

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);
      const res = await adminApi.getProducts({ page: 1, limit: PAGE_SIZE, search: search || undefined });
      setProducts(res.data.products ?? []);
      setPage(1);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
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

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || loading) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await adminApi.getProducts({ page: nextPage, limit: PAGE_SIZE, search: search || undefined });
      setProducts(prev => [...prev, ...(res.data.products ?? [])]);
      setPage(nextPage);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
    } catch {
    } finally {
      setLoadingMore(false);
    }
  }, [page, hasMore, loading, loadingMore, search]);

  // Keep the open modal's data in sync with the freshly-refetched list
  // (e.g. right after Activate/Deactivate) instead of showing stale content.
  useEffect(() => {
    if (!selected) return;
    const updated = products.find((p) => p._id === selected._id);
    if (updated) setSelected(updated);
  }, [products, selected]);

  const closeModal = () => setSelected(null);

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
              if (selected?._id === item._id) closeModal();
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
      <TouchableOpacity style={styles.row} onPress={() => setSelected(item)} activeOpacity={0.7}>
        <View style={styles.colFlex2}>
          <Text style={[styles.colName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
          <Text style={[styles.colEmail, { color: colors.textSecondary }]} numberOfLines={1}>{item.seller} / {item.category}</Text>
        </View>
        <Text style={[styles.colPrice, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{formatPrice(item.price)}</Text>
        <View style={styles.colCenter}>
          <StatusBadge status={STATUS_MAP[item.status] ?? item.status} size="sm" style={styles.badgeCenter} />
        </View>
      </TouchableOpacity>
      <View style={styles.actions}>
        <Button
          title={item.status === 'active' ? 'Deactivate' : 'Activate'}
          onPress={() => handleToggleStatus(item)}
          variant="secondary"
          size="sm"
          fullWidth={false}
          style={[styles.actionBtn, styles.toggleBtn]}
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
      ) : loading ? (
        <>
          <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border, marginHorizontal: SPACING.screen, marginTop: SPACING.screen }]}>
            <TextInput placeholder="Search products..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
          </View>
          <View style={styles.skeletonWrap}>
            <ListRowSkeleton count={6} />
          </View>
        </>
      ) : (
        <ModalFlatList
          data={products}
          keyExtractor={item => item._id}
          renderItem={renderRow}
          ListHeaderComponent={
            <>
              <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <TextInput placeholder="Search products..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
              </View>
              <View style={styles.tableHeader}>
                <View style={styles.colFlex2}><Text style={[styles.headerText, { color: colors.textSecondary }]} numberOfLines={1}>Product</Text></View>
                <Text style={[styles.headerPriceFixed, { color: colors.textSecondary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Price</Text>
                <View style={styles.colCenter}><Text style={[styles.headerCenterText, { color: colors.textSecondary }]} numberOfLines={1}>Status</Text></View>
              </View>
            </>
          }
          ListEmptyComponent={<EmptyState icon="cube-outline" title="No products found" />}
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

      <ModalSheet visible={!!selected} onClose={closeModal} title="Product Details">
        {selected && (
          <ModalScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <View style={styles.modalTopRow}>
              <Text style={[styles.modalProductName, { color: colors.text }]}>{selected.name}</Text>
              <StatusBadge status={STATUS_MAP[selected.status] ?? selected.status} />
            </View>
            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>
              {selected.seller} · {selected.category}
            </Text>
            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>SKU: {selected.sku}</Text>
            <Text style={[styles.modalPrice, { color: colors.primary }]}>{formatPrice(selected.price)}</Text>

            <View style={styles.statsRow}>
              <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.statValue, { color: colors.text }]}>{selected.stock}</Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Stock</Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.statValue, { color: colors.text }]}>{selected.sold}</Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Sold</Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.statValue, { color: colors.text }]}>{formatPrice(selected.revenue)}</Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Revenue</Text>
              </View>
            </View>

            <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Description</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>{selected.description}</Text>
            </View>

            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>
              Listed {new Date(selected.createdAt).toLocaleDateString()}
            </Text>
          </ModalScrollView>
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
    // Horizontal padding and gap must match the card's `row` exactly
    // (SPACING.md / SPACING.sm below) — the header has no border to eat into
    // its box like the row cards do, but sharing the same padding/gap keeps
    // every column lined up with the values underneath it instead of
    // drifting left.
    tableHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACING.sm, paddingVertical: SPACING.sm, paddingHorizontal: SPACING.md, marginBottom: SPACING.xs },
    headerText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold, flex: 1 },
    // Plain text style for the Status header's label — the width comes from
    // wrapping it in a colCenter View (same box colCenter uses below), not
    // from a width/minWidth on the Text itself. A bare Text with minWidth
    // resolves its space-between position slightly differently than a View
    // with minWidth does, which is what was pushing "Status" to drift right
    // of the badge underneath it.
    headerCenterText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold, textAlign: 'center' },
    // Matches colPrice's width exactly, same reasoning as headerTextFixed —
    // a fixed pixel width (not flex:1) also stops long prices like
    // "$81000.00" wrapping onto a second line in a narrow flex column.
    headerPriceFixed: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold, width: 72, textAlign: 'center' },
    // Sole flexible column — it absorbs whatever space the two fixed
    // columns leave. minWidth:0 (not a pixel floor) is deliberate: a floor
    // here can exceed the space actually available on a narrow device, and
    // the row then overflows its card and clips the Status badge off the
    // right edge. Letting it shrink keeps the row inside the card; the
    // Texts already carry numberOfLines={1} so they truncate cleanly.
    colFlex2: { flex: 1, minWidth: 0 },
    // Fixed width (not flex, not minWidth) so the header cell and the row
    // cell below it are always the exact same box — a minWidth cell grows
    // with a wide badge ("Out of Stock") and silently stops matching the
    // header. Sized to fit that longest label on one line.
    colCenter: { width: 92, alignItems: 'center' },
    // StatusBadge defaults to alignSelf:'flex-start', which overrides this
    // column's alignItems:'center' and pins the badge to the column's left
    // edge while the header label stays centered. This puts it back.
    badgeCenter: { alignSelf: 'center' },
    colName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    colEmail: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    // Matches headerPriceFixed's width exactly.
    colPrice: { fontSize: FONT_SIZE.sm, color: colors.textSecondary, width: 72, textAlign: 'center' },
    card: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, marginBottom: SPACING.xs },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACING.sm },
    separator: { height: 1, marginVertical: SPACING.xxs },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs, marginTop: SPACING.sm },
    actionBtn: { paddingHorizontal: SPACING.md },
    // Fixed width so "Delete" always starts at the same X position — without
    // it, "Deactivate" (10 chars) renders wider than "Activate" (8 chars)
    // and pushes Delete sideways depending on which row's status you're on.
    toggleBtn: { width: 108 },
    // paddingTop stays 0: ModalSheet's body already applies the default top padding.
    modalContent: { padding: SPACING.screen, paddingTop: 0 },
    modalTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    modalProductName: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold, flex: 1, marginRight: SPACING.sm },
    modalDetail: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs },
    modalPrice: { fontSize: FONT_SIZE['2xl'], fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.sm },
    statsRow: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.lg },
    statBox: { flex: 1, borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, alignItems: 'center' },
    statValue: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    statLabel: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xxs },
    infoCard: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, marginTop: SPACING.lg },
    infoLabel: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold, textTransform: 'uppercase', letterSpacing: 0.5 },
    infoValue: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs, lineHeight: 20 },
  });

export default AdminProductsScreen;
