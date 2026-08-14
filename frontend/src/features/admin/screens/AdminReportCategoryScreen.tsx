import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import EmptyState from '../../../components/common/EmptyState';
import ModalSheet from '../../../components/layouts/ModalSheet';
import Button from '../../../components/buttons/Button';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import { adminApi, AdminReportData } from '../../../features/admin/api/adminApi';
import { reportCategoryLabel } from '../../../features/reports/api/reportApi';
import { showToast } from '../../../utils/toast';
import { logger } from '../../../utils/logger';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminReportCategory'>;

const STATUS_FILTERS: { value: 'open' | 'resolved' | 'rejected' | 'all'; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
];

const ADMIN_NOTICE_THRESHOLD = 20;
const SUSPEND_CONSIDERATION_THRESHOLD = 50;

const AdminReportCategoryScreen = ({ route, navigation }: Props) => {
  const { category } = route.params;
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [reports, setReports] = useState<AdminReportData[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'open' | 'resolved' | 'rejected' | 'all'>('open');
  const [selected, setSelected] = useState<AdminReportData | null>(null);
  const [replyText, setReplyText] = useState('');
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getReports({
        page: 1,
        category,
        status: statusFilter === 'all' ? undefined : statusFilter,
      });
      setReports(res.data.reports);
      setTotal(res.data.pagination.total);
      setPage(1);
    } catch (e) {
      logger.error('AdminReportCategoryScreen: fetchReports error', e);
    } finally {
      setLoading(false);
    }
  }, [category, statusFilter]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchReports();
    }, [fetchReports]),
  );

  const loadMore = useCallback(async () => {
    if (loadingMore || reports.length >= total) return;
    setLoadingMore(true);
    try {
      const next = page + 1;
      const res = await adminApi.getReports({
        page: next,
        category,
        status: statusFilter === 'all' ? undefined : statusFilter,
      });
      setReports(prev => [...prev, ...res.data.reports]);
      setTotal(res.data.pagination.total);
      setPage(next);
    } catch (e) {
      logger.error('AdminReportCategoryScreen: loadMore error', e);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, reports.length, total, page, category, statusFilter]);

  // Keep the open modal's data in sync with the freshly-refetched list
  // (e.g. after a reply or resolve) instead of showing stale content.
  useEffect(() => {
    if (!selected) return;
    const updated = reports.find((r) => r._id === selected._id);
    if (updated) setSelected(updated);
  }, [reports, selected]);

  const closeModal = () => {
    setSelected(null);
    setReplyText('');
    setRejecting(false);
    setRejectReason('');
  };

  const handleReply = async () => {
    if (!selected) return;
    const text = replyText.trim();
    if (!text) {
      showToast.error('Please write a reply');
      return;
    }
    setBusy(true);
    try {
      await adminApi.replyToReport(selected._id, text);
      showToast.success('Reply sent');
      setReplyText('');
      fetchReports();
    } catch (e: any) {
      logger.error('AdminReportCategoryScreen: reply error', e);
      showToast.error(e?.response?.data?.error?.message || 'Failed to send reply');
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await adminApi.resolveReport(selected._id);
      showToast.success('Report resolved');
      fetchReports();
      closeModal();
    } catch (e: any) {
      logger.error('AdminReportCategoryScreen: resolve error', e);
      showToast.error(e?.response?.data?.error?.message || 'Failed to resolve report');
    } finally {
      setBusy(false);
    }
  };

  // Distinct from "Resolve": this is for reports Admin determines are
  // invalid/unfounded. A reason is required — it's shown to the reporter and
  // a note in their honor-score history — so it's collected inline rather
  // than through a plain confirm dialog.
  const handleReject = async () => {
    if (!selected) return;
    const reason = rejectReason.trim();
    if (!reason) {
      showToast.error('Please enter a reason for rejecting this report');
      return;
    }
    setBusy(true);
    try {
      await adminApi.rejectReport(selected._id, reason);
      showToast.success('Report rejected');
      setRejecting(false);
      setRejectReason('');
      fetchReports();
      closeModal();
    } catch (e: any) {
      logger.error('AdminReportCategoryScreen: reject error', e);
      showToast.error(e?.response?.data?.error?.message || 'Failed to reject report');
    } finally {
      setBusy(false);
    }
  };

  const handleSuspendSeller = (sellerId: string) => {
    showAlert({
      title: "Suspend Seller's Store",
      message:
        "This locks the seller's dashboard — they won't be able to manage products, orders, or withdrawals. They can still log in and shop as a customer. This stays in effect until you lift it from the Sellers screen.",
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Suspend',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await adminApi.suspendSellerDashboard(sellerId, {
                reason: `Reported for ${reportCategoryLabel(category)}`,
                reportId: selected?._id,
              });
              showToast.success("Seller's store suspended");
            } catch (e: any) {
              logger.error('AdminReportCategoryScreen: suspendSellerDashboard error', e);
              showToast.error(e?.response?.data?.error?.message || 'Failed to suspend seller');
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    });
  };

  const handleSendStrike = (sellerId: string) => {
    showAlert({
      title: 'Send Warning to Seller',
      message:
        'This will notify the seller with a summary of their open reports (counts, categories, and affected products). Continue?',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send Warning',
          onPress: async () => {
            setBusy(true);
            try {
              await adminApi.sendSellerStrike(sellerId);
              showToast.success('Warning sent to seller');
            } catch (e: any) {
              logger.error('AdminReportCategoryScreen: sendSellerStrike error', e);
              showToast.error(e?.response?.data?.error?.message || 'Failed to send warning');
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    });
  };

  const renderRow = (report: AdminReportData) => {
    const product = typeof report.productId === 'string' ? null : report.productId;
    const reporter = typeof report.reporterId === 'string' ? null : report.reporterId;
    return (
      <TouchableOpacity
        key={report._id}
        style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}
        onPress={() => setSelected(report)}
        activeOpacity={0.7}
      >
        <View style={styles.rowLeft}>
          <Text style={[styles.rowProduct, { color: colors.text }]} numberOfLines={1}>
            {product?.name ?? 'Product'}
          </Text>
          <Text style={[styles.rowMeta, { color: colors.textSecondary }]} numberOfLines={1}>
            {reporter ? `${reporter.firstName} ${reporter.lastName}` : 'A customer'} · {new Date(report.createdAt).toLocaleDateString()}
          </Text>
          <Text style={[styles.rowReason, { color: colors.textSecondary }]} numberOfLines={1}>
            {report.reason}
          </Text>
        </View>
        <Text style={[styles.rowStatus, { color: report.status === 'open' ? SEMANTIC.warning : SEMANTIC.success }]}>
          {report.status === 'open' ? 'Open' : 'Resolved'}
        </Text>
      </TouchableOpacity>
    );
  };

  const seller = selected && typeof selected.sellerId !== 'string' ? selected.sellerId : null;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title={reportCategoryLabel(category)} />

      <View style={styles.filterRow}>
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.value;
          return (
            <TouchableOpacity
              key={f.value}
              style={[styles.filterChip, { borderColor: active ? colors.primary : colors.border }, active && { backgroundColor: colors.primary }]}
              onPress={() => setStatusFilter(f.value)}
            >
              <Text style={[styles.filterChipText, { color: active ? colors.primaryText : colors.text }]}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ModalScrollView
        contentContainerStyle={styles.content}
        refreshControl={<ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading ? (
          <ListRowSkeleton count={6} />
        ) : reports.length === 0 ? (
          <EmptyState icon="flag-outline" title="No reports here" />
        ) : (
          <>
            {reports.map(renderRow)}
            {reports.length < total && (
              <TouchableOpacity
                style={[styles.loadMoreBtn, { borderColor: colors.border }]}
                onPress={loadMore}
                disabled={loadingMore}
                activeOpacity={0.7}
              >
                {loadingMore ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Text style={[styles.loadMoreText, { color: colors.primary }]}>
                    Load More ({reports.length} of {total})
                  </Text>
                )}
              </TouchableOpacity>
            )}
          </>
        )}
      </ModalScrollView>

      <ModalSheet visible={!!selected} onClose={closeModal} title="Report Details">
        {selected && (
          <ModalScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <Text style={[styles.categoryTag, { color: colors.primary }]}>{reportCategoryLabel(selected.category)}</Text>
            <Text style={[styles.modalProduct, { color: colors.text }]}>
              {typeof selected.productId === 'string' ? 'Product' : selected.productId.name}
            </Text>
            <Text style={[styles.modalMeta, { color: colors.textSecondary }]}>
              Reported by{' '}
              {typeof selected.reporterId === 'string'
                ? 'a customer'
                : `${selected.reporterId.firstName} ${selected.reporterId.lastName}`}{' '}
              on {new Date(selected.createdAt).toLocaleDateString()}
            </Text>
            <Text style={[styles.modalMeta, { color: colors.textSecondary }]}>
              Seller: {seller ? `${seller.firstName} ${seller.lastName} (${seller.email})` : 'Unknown'} —{' '}
              {selected.sellerOpenReportCount} open report{selected.sellerOpenReportCount === 1 ? '' : 's'}
            </Text>

            {selected.sellerOpenReportCount >= ADMIN_NOTICE_THRESHOLD && seller && (
              <View style={[styles.alertBox, { backgroundColor: SEMANTIC.warning + '18' }]}>
                <Text style={[styles.alertText, { color: SEMANTIC.warning }]}>
                  This seller has {selected.sellerOpenReportCount} open reports.
                </Text>
                <Button
                  title="Send Warning to Seller"
                  onPress={() => handleSendStrike(seller._id)}
                  variant="secondary"
                  size="sm"
                  fullWidth={false}
                  disabled={busy}
                />
              </View>
            )}

            {selected.sellerOpenReportCount >= SUSPEND_CONSIDERATION_THRESHOLD && seller && (
              <View style={[styles.alertBox, { backgroundColor: SEMANTIC.danger + '18' }]}>
                <Text style={[styles.alertText, { color: SEMANTIC.danger }]}>
                  This has crossed {SUSPEND_CONSIDERATION_THRESHOLD} open reports. Consider suspending this seller's store.
                </Text>
                <View style={styles.alertActions}>
                  <Button
                    title="Suspend Seller's Store"
                    onPress={() => handleSuspendSeller(seller._id)}
                    variant="danger-outline"
                    size="sm"
                    fullWidth={false}
                    disabled={busy}
                  />
                  <Button
                    title="Review in Sellers"
                    onPress={() => navigation.navigate('Sellers')}
                    variant="ghost"
                    size="sm"
                    fullWidth={false}
                  />
                </View>
              </View>
            )}

            <Text style={[styles.sectionLabel, { color: colors.text }]}>Conversation</Text>
            {selected.messages.map((msg, idx) => (
              <View key={idx} style={styles.messageRow}>
                <Text style={[styles.messageFrom, { color: colors.textSecondary }]}>
                  {msg.from === 'customer' ? 'Customer' : msg.from === 'seller' ? 'Seller' : 'You'}
                </Text>
                <Text style={[styles.messageText, { color: colors.text }]}>{msg.text}</Text>
              </View>
            ))}

            {selected.status === 'open' && (
              <>
                <TextInput
                  style={[styles.replyInput, { color: colors.text, borderColor: colors.border }]}
                  placeholder="Reply to this report..."
                  placeholderTextColor={colors.textSecondary}
                  value={replyText}
                  onChangeText={setReplyText}
                  multiline
                />
                <View style={styles.modalActions}>
                  <Button title="Reply" onPress={handleReply} loading={busy} disabled={busy} style={styles.flexButton} />
                  <Button title="Mark Resolved" onPress={handleResolve} variant="secondary" disabled={busy} style={styles.flexButton} />
                </View>

                {rejecting ? (
                  <View style={styles.rejectBox}>
                    <TextInput
                      style={[styles.replyInput, { color: colors.text, borderColor: colors.border }]}
                      placeholder="Why is this report invalid or unfounded?"
                      placeholderTextColor={colors.textSecondary}
                      value={rejectReason}
                      onChangeText={setRejectReason}
                      multiline
                    />
                    <View style={styles.modalActions}>
                      <Button
                        title="Cancel"
                        onPress={() => { setRejecting(false); setRejectReason(''); }}
                        variant="outline"
                        disabled={busy}
                        style={styles.flexButton}
                      />
                      <Button
                        title="Confirm Rejection"
                        onPress={handleReject}
                        variant="danger"
                        loading={busy}
                        disabled={busy}
                        style={styles.flexButton}
                      />
                    </View>
                  </View>
                ) : (
                  <Button
                    title="Reject Report (Invalid)"
                    onPress={() => setRejecting(true)}
                    variant="danger-outline"
                    disabled={busy}
                    style={styles.rejectTrigger}
                  />
                )}
              </>
            )}
          </ModalScrollView>
        )}
      </ModalSheet>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    filterRow: { flexDirection: 'row', gap: SPACING.sm, paddingHorizontal: SPACING.screen, paddingVertical: SPACING.sm },
    filterChip: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, borderRadius: RADIUS.pill, borderWidth: 1 },
    filterChipText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    content: { padding: SPACING.screen, paddingTop: SPACING.xs },
    row: { flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, marginBottom: SPACING.sm, gap: SPACING.sm, ...shadow(1) },
    rowLeft: { flex: 1 },
    rowProduct: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    rowMeta: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xxs },
    rowReason: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    rowStatus: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold },
    // paddingTop stays 0: ModalSheet's body already applies the default top padding.
    modalContent: { padding: SPACING.screen, paddingTop: 0 },
    categoryTag: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.xxs },
    modalProduct: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold },
    modalMeta: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    alertBox: { borderRadius: RADIUS.md, padding: SPACING.md, marginTop: SPACING.md, gap: SPACING.sm },
    alertActions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
    alertText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    sectionLabel: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.lg, marginBottom: SPACING.sm },
    messageRow: { marginBottom: SPACING.sm },
    messageFrom: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.xxs },
    messageText: { fontSize: FONT_SIZE.md },
    replyInput: { borderWidth: 1, borderRadius: RADIUS.sm, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, fontSize: FONT_SIZE.md, minHeight: 60, marginTop: SPACING.md },
    modalActions: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md },
    flexButton: { flex: 1 },
    rejectBox: { marginTop: SPACING.md },
    rejectTrigger: { marginTop: SPACING.md },
    loadMoreBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderRadius: RADIUS.md,
      paddingVertical: SPACING.md,
      marginTop: SPACING.xs,
    },
    loadMoreText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
  });

export default AdminReportCategoryScreen;
