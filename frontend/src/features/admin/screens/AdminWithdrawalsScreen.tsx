import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView, ModalFlatList } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import StatusBadge from '../../../components/common/StatusBadge';
import Button from '../../../components/buttons/Button';
import EmptyState from '../../../components/common/EmptyState';
import ModalSheet from '../../../components/layouts/ModalSheet';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import { adminApi, AdminWithdrawalData } from '../../../features/admin/api/adminApi';
import { showToast } from '../../../utils/toast';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';
import { formatPrice } from '../../../utils/format';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminWithdrawals'>;

const STATUS_BADGE_MAP: Record<string, string> = {
  pending: 'Pending',
  approved: 'Approved',
  paid: 'Paid',
  rejected: 'Rejected',
};

const PAGE_SIZE = 20;

const AdminWithdrawalsScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawalData[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'paid' | 'rejected'>('all');
  const [selected, setSelected] = useState<AdminWithdrawalData | null>(null);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchWithdrawals = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getWithdrawalRequests({ page: 1, limit: PAGE_SIZE, status: filter === 'all' ? undefined : filter });
      setWithdrawals(res.data.withdrawals ?? []);
      setPage(1);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchWithdrawals();
  }, [fetchWithdrawals]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchWithdrawals();
    }, [fetchWithdrawals]),
  );

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || loading) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await adminApi.getWithdrawalRequests({ page: nextPage, limit: PAGE_SIZE, status: filter === 'all' ? undefined : filter });
      setWithdrawals(prev => [...prev, ...(res.data.withdrawals ?? [])]);
      setPage(nextPage);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
    } catch {
    } finally {
      setLoadingMore(false);
    }
  }, [page, hasMore, loading, loadingMore, filter]);

  // Keep the open modal's data in sync with the freshly-refetched list
  // (e.g. right after approve/reject/mark-paid) instead of stale content.
  useEffect(() => {
    if (!selected) return;
    const updated = withdrawals.find((w) => w._id === selected._id);
    if (updated) setSelected(updated);
  }, [withdrawals, selected]);

  const closeModal = () => setSelected(null);

  const handleAction = async (action: 'approve' | 'reject' | 'mark-paid') => {
    if (!selected) return;
    setBusy(true);
    try {
      await adminApi.updateWithdrawalRequest(selected._id, action);
      showToast.success(
        action === 'approve' ? 'Withdrawal approved' : action === 'reject' ? 'Withdrawal rejected' : 'Withdrawal marked paid',
      );
      if (action !== 'approve') closeModal();
      fetchWithdrawals();
    } catch {
      showToast.error('Failed to update withdrawal');
    } finally {
      setBusy(false);
    }
  };

  const renderRow = ({ item }: { item: AdminWithdrawalData }) => (
    <TouchableOpacity
      style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => setSelected(item)}
      activeOpacity={0.7}
    >
      <View style={styles.rowLeft}>
        <Text style={[styles.sellerName, { color: colors.text }]} numberOfLines={1}>{item.sellerName}</Text>
        <Text style={[styles.sellerEmail, { color: colors.textSecondary }]} numberOfLines={1}>{item.sellerEmail}</Text>
        {item.method ? (
          <Text style={[styles.methodText, { color: colors.textSecondary }]} numberOfLines={1}>{item.method}</Text>
        ) : null}
      </View>
      <View style={styles.rowRight}>
        <Text style={[styles.amount, { color: colors.primary }]} numberOfLines={1}>{formatPrice(item.amount)}</Text>
        <View style={styles.badgeWrap}>
          <StatusBadge status={STATUS_BADGE_MAP[item.status] ?? item.status} size="sm" style={styles.badgeCenter} />
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Withdrawal Requests" />
      {loading ? (
        <>
          <View style={[styles.filterRow, { paddingHorizontal: SPACING.screen, paddingTop: SPACING.screen }]}>
            {(['all', 'pending', 'approved', 'paid', 'rejected'] as const).map(f => (
              <TouchableOpacity key={f} onPress={() => setFilter(f)} activeOpacity={0.5}>
                <Text style={[styles.filterBtn, { color: filter === f ? colors.primary : colors.textSecondary, borderColor: colors.border }, filter === f && { fontWeight: FONT_WEIGHT.bold, borderColor: colors.primary }]}>
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.skeletonWrap}>
            <ListRowSkeleton count={6} />
          </View>
        </>
      ) : (
        <ModalFlatList
          data={withdrawals}
          keyExtractor={item => item._id}
          renderItem={renderRow}
          ListHeaderComponent={
            <View style={styles.filterRow}>
              {(['all', 'pending', 'approved', 'paid', 'rejected'] as const).map(f => (
                <TouchableOpacity key={f} onPress={() => setFilter(f)} activeOpacity={0.5}>
                  <Text style={[styles.filterBtn, { color: filter === f ? colors.primary : colors.textSecondary, borderColor: colors.border }, filter === f && { fontWeight: FONT_WEIGHT.bold, borderColor: colors.primary }]}>
                    {f.charAt(0).toUpperCase() + f.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          }
          ListEmptyComponent={<EmptyState icon="cash-outline" title="No withdrawal requests" />}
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

      <ModalSheet visible={!!selected} onClose={closeModal} title="Withdrawal Details">
        {selected && (
          <ModalScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <View style={styles.modalTopRow}>
              <Text style={[styles.modalSellerName, { color: colors.text }]}>{selected.sellerName}</Text>
              <StatusBadge status={STATUS_BADGE_MAP[selected.status] ?? selected.status} />
            </View>
            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>{selected.sellerEmail}</Text>
            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>
              Requested {new Date(selected.createdAt).toLocaleDateString()}
            </Text>
            {selected.processedAt ? (
              <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>
                Processed {new Date(selected.processedAt).toLocaleDateString()}
              </Text>
            ) : null}
            <Text style={[styles.modalAmount, { color: colors.primary }]}>{formatPrice(selected.amount)}</Text>

            {selected.method ? (
              <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Method</Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>{selected.method}</Text>
              </View>
            ) : null}
            {selected.note ? (
              <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Account Details</Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>{selected.note}</Text>
              </View>
            ) : null}

            {selected.status === 'pending' && (
              <View style={styles.modalActions}>
                <Button title="Approve" onPress={() => handleAction('approve')} variant="primary" loading={busy} disabled={busy} style={styles.modalActionBtn} />
                <Button title="Reject" onPress={() => handleAction('reject')} variant="secondary" disabled={busy} style={styles.modalActionBtn} />
              </View>
            )}
            {selected.status === 'approved' && (
              <View style={styles.modalActions}>
                <Button title="Mark Paid" onPress={() => handleAction('mark-paid')} variant="primary" loading={busy} disabled={busy} style={styles.modalActionBtn} />
              </View>
            )}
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
    filterRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md, flexWrap: 'wrap' },
    filterBtn: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, borderRadius: RADIUS.pill, backgroundColor: colors.card, borderWidth: 1 },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.xs, gap: SPACING.sm, ...shadow(1) },
    rowLeft: { flex: 1 },
    rowRight: { alignItems: 'flex-end', gap: SPACING.xs },
    sellerName: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    sellerEmail: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    methodText: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    amount: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    // Fixed width so every row's badge sits at the exact same horizontal
    // position down the whole list — a straight column — instead of
    // drifting left/right based on how wide "Paid" vs "Pending" vs
    // "Approved" happens to render for that row.
    badgeWrap: { width: 92, alignItems: 'flex-end' },
    // StatusBadge defaults to alignSelf:'flex-start', which would pin it to
    // badgeWrap's left edge instead of its right edge. This puts it back.
    badgeCenter: { alignSelf: 'flex-end' },
    separator: { height: 1, marginVertical: SPACING.xxs },
    // paddingTop stays 0: ModalSheet's body already applies the default top padding.
    modalContent: { padding: SPACING.screen, paddingTop: 0 },
    modalTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    modalSellerName: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold, flex: 1, marginRight: SPACING.sm },
    modalDetail: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs },
    modalAmount: { fontSize: FONT_SIZE['2xl'], fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.sm },
    infoCard: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, marginTop: SPACING.md },
    infoLabel: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold, textTransform: 'uppercase', letterSpacing: 0.5 },
    infoValue: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs, lineHeight: 20 },
    modalActions: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.xl },
    modalActionBtn: { flex: 1 },
  });

export default AdminWithdrawalsScreen;
