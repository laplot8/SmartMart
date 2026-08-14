import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import StatusBadge from '../../../components/common/StatusBadge';
import Button from '../../../components/buttons/Button';
import { ModalScrollView, ModalFlatList } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import ModalSheet from '../../../components/layouts/ModalSheet';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import { useRefresh } from '../../../hooks/useRefresh';
import { adminApi, AdminSellerData } from '../../../features/admin/api/adminApi';
import { showToast } from '../../../utils/toast';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import { formatPrice } from '../../../utils/format';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'Sellers'>;

const STATUS_BADGE_MAP: Record<string, string> = {
  approved: 'Approved',
  pending: 'Pending',
  rejected: 'Rejected',
};

const formatSimplePrice = (n: number) => (n >= 1000 ? `$${(n / 1000).toFixed(1)}k` : `$${n}`);
const PAGE_SIZE = 20;

const SellersScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [search, setSearch] = useState('');
  const [sellers, setSellers] = useState<AdminSellerData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<AdminSellerData | null>(null);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchSellers = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);
      const res = await adminApi.getSellers({ page: 1, limit: PAGE_SIZE, search: search || undefined });
      setSellers(res.data.sellers ?? []);
      setPage(1);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchSellers();
  }, [fetchSellers]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchSellers();
    }, [fetchSellers]),
  );

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || loading) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await adminApi.getSellers({ page: nextPage, limit: PAGE_SIZE, search: search || undefined });
      setSellers(prev => [...prev, ...(res.data.sellers ?? [])]);
      setPage(nextPage);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
    } catch {
    } finally {
      setLoadingMore(false);
    }
  }, [page, hasMore, loading, loadingMore, search]);

  // Keep the open modal's data in sync with the freshly-refetched list
  // (e.g. right after approve/reject/suspend) instead of stale content.
  useEffect(() => {
    if (!selected) return;
    const updated = sellers.find((s) => s._id === selected._id);
    if (updated) setSelected(updated);
  }, [sellers, selected]);

  const closeModal = () => setSelected(null);

  const handleApprove = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await adminApi.updateSeller(selected._id, { approvalStatus: 'approved' });
      showToast.success('Seller approved');
      fetchSellers();
    } catch {
      showToast.error('Failed to approve seller');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await adminApi.updateSeller(selected._id, { approvalStatus: 'rejected' });
      showToast.success('Seller rejected');
      fetchSellers();
    } catch {
      showToast.error('Failed to reject seller');
    } finally {
      setBusy(false);
    }
  };

  const handleSuspendDashboard = () => {
    if (!selected) return;
    showAlert({
      title: "Suspend Seller's Store",
      message:
        "This locks the seller's dashboard — they won't be able to manage products, orders, or withdrawals. They can still log in and shop as a customer.",
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Suspend',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await adminApi.suspendSellerDashboard(selected._id, {});
              showToast.success("Seller's store suspended");
              fetchSellers();
            } catch (e: any) {
              showToast.error(e?.response?.data?.error?.message || 'Failed to suspend seller');
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    });
  };

  const handleLiftDashboardSuspension = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await adminApi.liftSellerDashboardSuspension(selected._id);
      showToast.success("Seller's store reinstated");
      fetchSellers();
    } catch (e: any) {
      showToast.error(e?.response?.data?.error?.message || 'Failed to reinstate seller');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = () => {
    if (!selected) return;
    const id = selected._id;
    const shopName = selected.shopName;
    showAlert({
      title: 'Delete Seller',
      message: `Are you sure you want to delete ${shopName}? This cannot be undone.`,
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await adminApi.deleteSeller(id);
              showToast.success('Seller deleted');
              closeModal();
              fetchSellers();
            } catch {
              showToast.error('Failed to delete seller');
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    });
  };

  const renderRow = ({ item }: { item: AdminSellerData }) => (
    <TouchableOpacity
      style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => setSelected(item)}
      activeOpacity={0.7}
    >
      <View style={styles.colFlex}>
        <View style={styles.shopNameRow}>
          {item.dashboardSuspension ? (
            <Ionicons name="lock-closed" size={13} color={SEMANTIC.danger} style={styles.lockIcon} />
          ) : null}
          <Text style={[styles.colName, { color: colors.text }]} numberOfLines={1}>{item.shopName}</Text>
        </View>
        <Text style={[styles.colEmail, { color: colors.textSecondary }]} numberOfLines={1}>{item.name}</Text>
      </View>
      <Text style={[styles.colStat, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{formatSimplePrice(item.totalRevenue)}</Text>
      <View style={styles.colCenter}>
        <StatusBadge status={STATUS_BADGE_MAP[item.status] ?? item.status} size="sm" style={styles.badgeCenter} />
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Sellers" />
      {error ? (
        <ErrorState
          title="Could not load sellers"
          message="Something went wrong while loading sellers. Please try again."
          onRetry={fetchSellers}
        />
      ) : loading ? (
        <>
          <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border, marginHorizontal: SPACING.screen, marginTop: SPACING.screen }]}>
            <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
            <TextInput placeholder="Search sellers..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
          </View>
          <View style={styles.skeletonWrap}>
            <ListRowSkeleton count={7} />
          </View>
        </>
      ) : (
        <ModalFlatList
          data={sellers}
          keyExtractor={item => item._id}
          renderItem={renderRow}
          ListHeaderComponent={
            <>
              <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
                <TextInput placeholder="Search sellers..." placeholderTextColor={colors.textSecondary} value={search} onChangeText={setSearch} style={[styles.searchInput, { color: colors.text }]} />
              </View>
              <View style={styles.tableHeader}>
                <View style={styles.colFlex}><Text style={[styles.headerText, { color: colors.textSecondary }]} numberOfLines={1}>Seller</Text></View>
                <Text style={[styles.headerStatFixed, { color: colors.textSecondary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Revenue</Text>
                <View style={styles.colCenter}><Text style={[styles.headerCenterText, { color: colors.textSecondary }]} numberOfLines={1}>Status</Text></View>
              </View>
            </>
          }
          ListEmptyComponent={<EmptyState icon="storefront-outline" title="No sellers found" />}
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

      <ModalSheet visible={!!selected} onClose={closeModal} title="Seller Details">
        {selected && (
          <ModalScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <View style={styles.modalTopRow}>
              <Text style={[styles.modalShopName, { color: colors.text }]}>{selected.shopName}</Text>
              <StatusBadge status={STATUS_BADGE_MAP[selected.status] ?? selected.status} />
            </View>
            {selected.shopLocation ? (
              <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>
                <Ionicons name="location-outline" size={13} /> {selected.shopLocation}
              </Text>
            ) : null}
            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>{selected.name}</Text>
            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>{selected.email}</Text>
            {selected.phone ? (
              <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>{selected.phone}</Text>
            ) : null}
            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>
              Joined {new Date(selected.joinDate).toLocaleDateString()}
            </Text>

            <View style={styles.statsRow}>
              <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.statValue, { color: colors.text }]}>{selected.totalProducts}</Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Products</Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.statValue, { color: colors.text }]}>{selected.totalOrders}</Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Orders</Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.statValue, { color: colors.text }]}>{formatPrice(selected.totalRevenue)}</Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Revenue</Text>
              </View>
            </View>

            {selected.dashboardSuspension ? (
              <View style={[styles.suspensionNotice, { backgroundColor: SEMANTIC.dangerBg }]}>
                <View style={styles.suspensionHeaderRow}>
                  <Ionicons name="lock-closed" size={16} color={SEMANTIC.danger} />
                  <Text style={[styles.suspensionText, { color: SEMANTIC.danger }]}>Store dashboard locked</Text>
                </View>
                {selected.dashboardSuspension.reason ? (
                  <Text style={[styles.suspensionReason, { color: SEMANTIC.dangerText }]}>
                    Reason: {selected.dashboardSuspension.reason}
                  </Text>
                ) : null}
                <Text style={[styles.suspensionReason, { color: SEMANTIC.dangerText }]}>
                  Since {new Date(selected.dashboardSuspension.startedAt).toLocaleDateString()}
                </Text>
              </View>
            ) : null}

            <View style={styles.modalActions}>
              {selected.status === 'pending' && (
                <View style={styles.actionRow}>
                  <Button title="Approve" onPress={handleApprove} variant="primary" loading={busy} disabled={busy} style={styles.flexBtn} />
                  <Button title="Reject" onPress={handleReject} variant="secondary" disabled={busy} style={styles.flexBtn} />
                </View>
              )}

              {selected.dashboardSuspension ? (
                <Button
                  title="Reinstate Seller's Store"
                  onPress={handleLiftDashboardSuspension}
                  variant="primary"
                  loading={busy}
                  disabled={busy}
                />
              ) : (
                <Button
                  title="Suspend Seller's Store"
                  onPress={handleSuspendDashboard}
                  variant="danger-outline"
                  disabled={busy}
                />
              )}

              <Button title="Delete Seller" onPress={handleDelete} variant="danger-outline" disabled={busy} />
            </View>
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
    // Horizontal padding and gap must match `row` exactly (SPACING.lg /
    // SPACING.sm below) — the header has no border to eat into its box like
    // the row cards do, but sharing the same padding/gap keeps every column
    // lined up with the values underneath it instead of drifting left.
    tableHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACING.sm, paddingVertical: SPACING.sm, paddingHorizontal: SPACING.lg, marginBottom: SPACING.xs },
    headerText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold, flex: 1 },
    // Plain text style for the Status header's label — the width comes from
    // wrapping it in a colCenter View (same box colCenter uses below), not
    // from a width/minWidth on the Text itself. A bare Text with minWidth
    // resolves its space-between position slightly differently than a View
    // with minWidth does, which is what was pushing "Status" to drift right
    // of the badge underneath it.
    headerCenterText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold, textAlign: 'center' },
    // Matches colStat's width exactly, same reasoning as headerTextFixed —
    // a fixed pixel width (not flex:1) also stops "Revenue" wrapping onto a
    // second line in the narrow column that flex:1 gave it.
    headerStatFixed: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold, width: 72, textAlign: 'center' },
    // Sole flexible column — it absorbs whatever space the two fixed
    // columns leave. minWidth:0 (not a pixel floor) is deliberate: a floor
    // here can exceed the space actually available on a narrow device, and
    // the row then overflows its card and clips the Status badge off the
    // right edge. Letting it shrink keeps the row inside the card; the name
    // Texts already carry numberOfLines={1} so they truncate cleanly.
    colFlex: { flex: 1, minWidth: 0 },
    // Fixed width (not flex, not minWidth) so the header cell and the row
    // cell below it are always the exact same box — a minWidth cell grows
    // with a wide badge and silently stops matching the header.
    colCenter: { width: 84, alignItems: 'center' },
    // StatusBadge defaults to alignSelf:'flex-start', which overrides this
    // column's alignItems:'center' and pins the badge to the column's left
    // edge while the header label stays centered. This puts it back.
    badgeCenter: { alignSelf: 'center' },
    shopNameRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xxs },
    lockIcon: { marginTop: 1 },
    colName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium, flexShrink: 1 },
    colEmail: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    // Matches headerStatFixed's width exactly.
    colStat: { fontSize: FONT_SIZE.sm, color: colors.textSecondary, width: 72, textAlign: 'center' },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACING.sm, borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.xs, ...shadow(1) },
    separator: { height: 1, marginVertical: SPACING.xxs },
    // paddingTop stays 0: ModalSheet's body already applies the default top padding.
    modalContent: { padding: SPACING.screen, paddingTop: 0 },
    modalTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    modalShopName: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold, flex: 1, marginRight: SPACING.sm },
    modalDetail: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs },
    statsRow: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.lg },
    statBox: { flex: 1, borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, alignItems: 'center' },
    statValue: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    statLabel: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xxs },
    suspensionNotice: { borderRadius: RADIUS.md, padding: SPACING.md, marginTop: SPACING.lg },
    suspensionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
    suspensionText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.bold },
    suspensionReason: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    modalActions: { gap: SPACING.sm, marginTop: SPACING.xl },
    actionRow: { flexDirection: 'row', gap: SPACING.sm },
    flexBtn: { flex: 1 },
  });

export default SellersScreen;
