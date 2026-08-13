import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import StatusBadge from '../../../components/common/StatusBadge';
import EmptyState from '../../../components/common/EmptyState';
import ModalSheet from '../../../components/layouts/ModalSheet';
import Button from '../../../components/buttons/Button';
import { adminApi, AdminRefundData } from '../../../features/admin/api/adminApi';
import { showToast } from '../../../utils/toast';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';
import { formatPrice } from '../../../utils/format';

type Props = NativeStackScreenProps<AdminStackParamList, 'RefundRequests'>;

const STATUS_BADGE_MAP: Record<string, string> = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };

const RefundRequestsScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [refunds, setRefunds] = useState<AdminRefundData[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [selected, setSelected] = useState<AdminRefundData | null>(null);
  const [busy, setBusy] = useState(false);

  const fetchRefunds = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getRefundRequests({ status: filter === 'all' ? undefined : filter });
      setRefunds(res.data.refunds);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchRefunds();
  }, [fetchRefunds]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchRefunds();
    }, [fetchRefunds]),
  );

  // Keep the open modal's data in sync with the freshly-refetched list
  // (e.g. right after approve/reject) instead of showing stale content.
  useEffect(() => {
    if (!selected) return;
    const updated = refunds.find((r) => r._id === selected._id);
    if (updated) setSelected(updated);
  }, [refunds, selected]);

  const closeModal = () => setSelected(null);

  const handleApprove = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await adminApi.updateRefundRequest(selected._id, 'approve');
      showToast.success('Refund approved');
      closeModal();
      fetchRefunds();
    } catch {
      showToast.error('Failed to approve refund');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await adminApi.updateRefundRequest(selected._id, 'reject');
      showToast.success('Refund rejected');
      closeModal();
      fetchRefunds();
    } catch {
      showToast.error('Failed to reject refund');
    } finally {
      setBusy(false);
    }
  };

  const renderRow = ({ item }: { item: AdminRefundData }) => (
    <TouchableOpacity
      style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => setSelected(item)}
      activeOpacity={0.7}
    >
      <View style={styles.rowLeft}>
        <Text style={[styles.refundId, { color: colors.text }]} numberOfLines={1}>Refund {item._id.slice(-4)}</Text>
        <Text style={[styles.customerName, { color: colors.textSecondary }]} numberOfLines={1}>{item.customerName}</Text>
        <Text style={[styles.categoryText, { color: colors.textSecondary }]} numberOfLines={1}>{item.categoryLabel}</Text>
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
      <ScreenHeader title="Refund Requests" />
      <ModalScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.filterRow}>
          {(['all', 'pending', 'approved', 'rejected'] as const).map(f => (
            <TouchableOpacity key={f} onPress={() => setFilter(f)} activeOpacity={0.5}>
              <Text style={[styles.filterBtn, { color: filter === f ? colors.primary : colors.textSecondary, borderColor: colors.border }, filter === f && { fontWeight: FONT_WEIGHT.bold, borderColor: colors.primary }]}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
        ) : refunds.length === 0 ? (
          <EmptyState icon="cash-outline" title="No refund requests" />
        ) : (
          <FlatList data={refunds} keyExtractor={item => item._id} renderItem={renderRow} scrollEnabled={false} />
        )}
      </ModalScrollView>

      <ModalSheet visible={!!selected} onClose={closeModal} title="Refund Details">
        {selected && (
          <ModalScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <View style={styles.modalTopRow}>
              <Text style={[styles.modalRefundId, { color: colors.text }]}>Refund {selected._id.slice(-4)}</Text>
              <StatusBadge status={STATUS_BADGE_MAP[selected.status] ?? selected.status} />
            </View>
            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>{selected.customerName}</Text>
            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>Order: {selected.orderId}</Text>
            <Text style={[styles.modalDetail, { color: colors.textSecondary }]}>
              Requested {new Date(selected.createdAt).toLocaleDateString()}
            </Text>
            <Text style={[styles.modalAmount, { color: colors.primary }]}>{formatPrice(selected.amount)}</Text>

            <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Category</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>{selected.categoryLabel}</Text>
            </View>
            <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Additional Details</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>{selected.reason}</Text>
            </View>

            {selected.status === 'pending' && (
              <View style={styles.modalActions}>
                <Button title="Approve" onPress={handleApprove} variant="primary" loading={busy} disabled={busy} style={styles.modalActionBtn} />
                <Button title="Reject" onPress={handleReject} variant="secondary" disabled={busy} style={styles.modalActionBtn} />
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
    filterRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md },
    filterBtn: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, borderRadius: RADIUS.pill, backgroundColor: colors.card, borderWidth: 1 },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.xs, gap: SPACING.sm, ...shadow(1) },
    rowLeft: { flex: 1 },
    rowRight: { alignItems: 'flex-end', gap: SPACING.xs },
    refundId: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    customerName: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs },
    categoryText: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    amount: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    // Fixed width so every row's badge sits at the exact same horizontal
    // position down the whole list — a straight column — instead of
    // drifting left/right based on how wide "Pending" vs "Approved" vs
    // "Rejected" happens to render for that row.
    badgeWrap: { width: 92, alignItems: 'flex-end' },
    // StatusBadge defaults to alignSelf:'flex-start', which would pin it to
    // badgeWrap's left edge instead of its right edge. This puts it back.
    badgeCenter: { alignSelf: 'flex-end' },
    separator: { height: 1, marginVertical: SPACING.xxs },
    // paddingTop stays 0: ModalSheet's body already applies the default top padding.
    modalContent: { padding: SPACING.screen, paddingTop: 0 },
    modalTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    modalRefundId: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold },
    modalDetail: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs },
    modalAmount: { fontSize: FONT_SIZE['2xl'], fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.sm },
    infoCard: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, marginTop: SPACING.md },
    infoLabel: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold, textTransform: 'uppercase', letterSpacing: 0.5 },
    infoValue: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs, lineHeight: 20 },
    modalActions: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.xl },
    modalActionBtn: { flex: 1 },
  });

export default RefundRequestsScreen;
