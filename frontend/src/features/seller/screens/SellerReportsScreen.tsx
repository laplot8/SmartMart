import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import StatusBadge from '../../../components/common/StatusBadge';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import EmptyState from '../../../components/common/EmptyState';
import ModalSheet from '../../../components/layouts/ModalSheet';
import Button from '../../../components/buttons/Button';
import { sellerApi } from '../../../features/seller/api/sellerApi';
import { ApiReport, ReportCategory, REPORT_CATEGORY_OPTIONS, reportCategoryLabel } from '../../../features/reports/api/reportApi';
import { showToast } from '../../../utils/toast';
import { logger } from '../../../utils/logger';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, FONT_LINE_HEIGHT, SEMANTIC, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerReports'>;

const CATEGORY_FILTERS: { value: ReportCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  ...REPORT_CATEGORY_OPTIONS.map((o) => ({ value: o.value, label: o.label.split(' (')[0] })),
];

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
const formatTime = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

const SellerReportsScreen = ({ navigation: _navigation, route }: Props) => {
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors);
  const [reports, setReports] = useState<ApiReport[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<ReportCategory | 'all'>('all');
  const [selected, setSelected] = useState<ApiReport | null>(null);
  const [replyText, setReplyText] = useState('');
  const [busy, setBusy] = useState(false);

  // A recessed surface for insets/pills so they stay distinct from card
  // backgrounds in both light and dark mode.
  const insetSurface = isDark ? colors.background : colors.surface;

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      const res = await sellerApi.getMyReports({
        page: 1,
        category: categoryFilter === 'all' ? undefined : categoryFilter,
      });
      setReports(res.data.reports);
      setTotal(res.data.pagination.total);
      setPage(1);
    } catch (e) {
      logger.error('SellerReportsScreen: fetchReports error', e);
    } finally {
      setLoading(false);
    }
  }, [categoryFilter]);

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
      const res = await sellerApi.getMyReports({
        page: next,
        category: categoryFilter === 'all' ? undefined : categoryFilter,
      });
      setReports(prev => [...prev, ...res.data.reports]);
      setTotal(res.data.pagination.total);
      setPage(next);
    } catch (e) {
      logger.error('SellerReportsScreen: loadMore error', e);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, reports.length, total, page, categoryFilter]);

  useEffect(() => {
    if (!selected) return;
    const updated = reports.find((r) => r._id === selected._id);
    if (updated) setSelected(updated);
  }, [reports, selected]);

  // Deep-link from a "your product was reported" notification — jumps
  // straight to that report's detail modal instead of making the seller
  // hunt for it in the list. Only consumed once per reportId so a later
  // pull-to-refresh (or replying) doesn't force the modal back open after
  // the seller has closed it.
  const consumedReportId = useRef<string | null>(null);
  useEffect(() => {
    const reportId = route.params?.reportId;
    if (!reportId || consumedReportId.current === reportId) return;
    const found = reports.find((r) => r._id === reportId);
    if (found) {
      setSelected(found);
      consumedReportId.current = reportId;
    }
  }, [reports, route.params?.reportId]);

  const closeModal = () => {
    setSelected(null);
    setReplyText('');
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
      await sellerApi.replyToReport(selected._id, text);
      showToast.success('Reply sent');
      setReplyText('');
      fetchReports();
    } catch (e: any) {
      logger.error('SellerReportsScreen: replyToReport error', e);
      showToast.error(e?.response?.data?.error?.message || 'Failed to send reply');
    } finally {
      setBusy(false);
    }
  };

  const renderRow = (report: ApiReport) => {
    const product = typeof report.productId === 'string' ? null : report.productId;
    return (
      <TouchableOpacity
        key={report._id}
        style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}
        onPress={() => setSelected(report)}
        activeOpacity={0.7}
      >
        <View style={[styles.rowIconBox, { backgroundColor: isDark ? SEMANTIC.danger + '1A' : SEMANTIC.dangerBg }]}>
          <Ionicons name="flag" size={18} color={SEMANTIC.danger} />
        </View>
        <View style={styles.rowLeft}>
          <Text style={[styles.rowProduct, { color: colors.text }]} numberOfLines={1}>
            {product?.name ?? 'Product'}
          </Text>
          <Text style={[styles.rowMeta, { color: colors.textSecondary }]} numberOfLines={1}>
            {reportCategoryLabel(report.category)} · {formatDate(report.createdAt)}
          </Text>
          <Text style={[styles.rowReason, { color: colors.textSecondary }]} numberOfLines={1}>
            {report.reason}
          </Text>
        </View>
        <StatusBadge status={report.status === 'open' ? 'Open' : 'Resolved'} size="sm" />
      </TouchableOpacity>
    );
  };

  const selectedProductName = selected
    ? typeof selected.productId === 'string'
      ? 'Product'
      : selected.productId?.name ?? 'Product'
    : '';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Reports" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
        {CATEGORY_FILTERS.map((f) => {
          const active = categoryFilter === f.value;
          return (
            <TouchableOpacity
              key={f.value}
              style={[styles.filterChip, { borderColor: active ? colors.primary : colors.border }, active && { backgroundColor: colors.primary }]}
              onPress={() => setCategoryFilter(f.value)}
            >
              <Text style={[styles.filterChipText, { color: active ? colors.primaryText : colors.text }]}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      <ModalScrollView
        contentContainerStyle={styles.content}
        refreshControl={<ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading ? (
          <ListRowSkeleton count={6} />
        ) : reports.length === 0 ? (
          <EmptyState icon="flag-outline" title="No reports" subtitle="Reports against your products will show up here." />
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

      <ModalSheet
        visible={!!selected}
        onClose={closeModal}
        title="Report Details"
        right={selected ? <StatusBadge status={selected.status === 'open' ? 'Open' : 'Resolved'} size="sm" /> : undefined}
      >
        {selected && (
          <ModalScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <View style={[styles.statusCard, { backgroundColor: insetSurface }]}>
              <View style={[styles.statusIconBox, { backgroundColor: isDark ? SEMANTIC.danger + '1A' : SEMANTIC.dangerBg }]}>
                <Ionicons name="flag" size={22} color={SEMANTIC.danger} />
              </View>
              <View style={styles.statusTextWrap}>
                <Text style={[styles.modalProduct, { color: colors.text }]} numberOfLines={1}>
                  {selectedProductName}
                </Text>
                <Text style={[styles.modalMeta, { color: colors.textSecondary }]}>
                  Reported {formatDate(selected.createdAt)} at {formatTime(selected.createdAt)}
                </Text>
              </View>
            </View>

            <View style={[styles.categoryPill, { backgroundColor: insetSurface }]}>
              <Text style={[styles.categoryPillText, { color: colors.primary }]}>{reportCategoryLabel(selected.category)}</Text>
            </View>

            <View style={[styles.reasonCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.reasonLabel, { color: colors.textSecondary }]}>Customer's Reason</Text>
              <Text style={[styles.reasonText, { color: colors.text }]}>{selected.reason}</Text>
            </View>

            <Text style={[styles.sectionLabel, { color: colors.text }]}>Conversation</Text>
            <View style={styles.conversation}>
              {selected.messages.map((msg, idx) => {
                const isSeller = msg.from === 'seller';
                return (
                  <View key={idx} style={[styles.bubbleRow, isSeller && styles.bubbleRowRight]}>
                    <View
                      style={[
                        styles.bubble,
                        isSeller
                          ? { backgroundColor: colors.primary, borderBottomRightRadius: RADIUS.xs }
                          : { backgroundColor: insetSurface, borderBottomLeftRadius: RADIUS.xs },
                      ]}
                    >
                      <Text style={[styles.bubbleFrom, { color: isSeller ? colors.primaryText : colors.textSecondary }, isSeller && styles.bubbleFromOnPrimary]}>
                        {msg.from === 'customer' ? 'Customer' : msg.from === 'seller' ? 'You' : 'Support'}
                      </Text>
                      <Text style={[styles.bubbleText, { color: isSeller ? colors.primaryText : colors.text }]}>{msg.text}</Text>
                      <Text style={[styles.bubbleTime, { color: isSeller ? colors.primaryText : colors.textSecondary }, isSeller && styles.bubbleTimeOnPrimary]}>
                        {formatTime(msg.createdAt)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {selected.status === 'open' ? (
              <View style={[styles.replyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.replyLabel, { color: colors.text }]}>Reply to Customer</Text>
                <TextInput
                  style={[styles.replyInput, { color: colors.text, borderColor: colors.border, backgroundColor: insetSurface }]}
                  placeholder="Write a reply..."
                  placeholderTextColor={colors.textSecondary}
                  value={replyText}
                  onChangeText={setReplyText}
                  multiline
                />
                <Button
                  title="Send Reply"
                  onPress={handleReply}
                  loading={busy}
                  disabled={busy || !replyText.trim()}
                  leftIcon={<Ionicons name="send" size={16} color={colors.primaryText} />}
                />
              </View>
            ) : (
              <View style={[styles.resolvedNotice, { backgroundColor: isDark ? SEMANTIC.success + '1A' : SEMANTIC.successBg }]}>
                <Ionicons name="checkmark-circle" size={18} color={SEMANTIC.success} />
                <Text style={[styles.resolvedNoticeText, { color: isDark ? SEMANTIC.success : SEMANTIC.successText }]}>
                  This report has been resolved.
                </Text>
              </View>
            )}

            <View style={styles.bottomSpacing} />
          </ModalScrollView>
        )}
      </ModalSheet>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    filterScroll: { flexGrow: 0 },
    filterRow: { paddingHorizontal: SPACING.screen, paddingVertical: SPACING.sm, gap: SPACING.sm },
    filterChip: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, borderRadius: RADIUS.pill, borderWidth: 1 },
    filterChipText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    content: { padding: SPACING.screen, paddingTop: SPACING.xs },
    row: { flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, marginBottom: SPACING.sm, gap: SPACING.md, ...shadow(1) },
    rowIconBox: { width: 38, height: 38, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
    rowLeft: { flex: 1 },
    rowProduct: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    rowMeta: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xxs },
    rowReason: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    // ModalSheet already applies a default top padding to its body; no
    // additional top padding here, or the two would stack.
    modalContent: { padding: SPACING.screen, paddingTop: 0 },
    statusCard: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      marginBottom: SPACING.md,
    },
    statusIconBox: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACING.md,
    },
    statusTextWrap: { flex: 1 },
    modalProduct: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold },
    modalMeta: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    categoryPill: {
      alignSelf: 'flex-start',
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.xs,
      borderRadius: RADIUS.pill,
      marginBottom: SPACING.md,
    },
    categoryPillText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold },
    reasonCard: {
      borderRadius: RADIUS.md,
      borderWidth: 1,
      padding: SPACING.md,
      marginBottom: SPACING.lg,
    },
    reasonLabel: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold, letterSpacing: 0.5, marginBottom: SPACING.xs },
    reasonText: { fontSize: FONT_SIZE.md, lineHeight: FONT_LINE_HEIGHT.normal },
    sectionLabel: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.sm },
    conversation: { marginBottom: SPACING.lg },
    bubbleRow: { flexDirection: 'row', marginBottom: SPACING.sm },
    bubbleRowRight: { justifyContent: 'flex-end' },
    bubble: {
      maxWidth: '82%',
      borderRadius: RADIUS.md,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
    },
    bubbleFrom: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.xxs },
    bubbleFromOnPrimary: { opacity: 0.85 },
    bubbleText: { fontSize: FONT_SIZE.md, lineHeight: FONT_LINE_HEIGHT.normal },
    bubbleTime: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xs },
    bubbleTimeOnPrimary: { opacity: 0.7 },
    replyCard: {
      borderRadius: RADIUS.md,
      borderWidth: 1,
      padding: SPACING.md,
    },
    replyLabel: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.sm },
    replyInput: {
      borderWidth: 1,
      borderRadius: RADIUS.sm,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      fontSize: FONT_SIZE.md,
      minHeight: 72,
      textAlignVertical: 'top',
      marginBottom: SPACING.md,
    },
    resolvedNotice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
    },
    resolvedNoticeText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, flex: 1 },
    bottomSpacing: { height: SPACING.xl },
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

export default SellerReportsScreen;
