import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import StatusBadge from '../../../components/common/StatusBadge';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import ModalSheet from '../../../components/layouts/ModalSheet';
import Button from '../../../components/buttons/Button';
import {
  reportApi,
  ApiReport,
  ApiReportProduct,
  ApiReportMessage,
  reportCategoryLabel,
} from '../api/reportApi';
import { formatPrice } from '../../../utils/format';
import { showToast } from '../../../utils/toast';
import { logger } from '../../../utils/logger';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  FONT_LINE_HEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'MyReports'>;

const PAGE_SIZE = 20;

type StatusFilter = 'all' | 'open' | 'resolved';

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
];

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

const formatTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

const getProduct = (report: ApiReport): ApiReportProduct | null =>
  report.productId && typeof report.productId !== 'string' ? report.productId : null;

const getProductImage = (report: ApiReport): string | null =>
  getProduct(report)?.images?.[0]?.url ?? null;

const getLastReply = (report: ApiReport): ApiReportMessage | null => {
  const replies = report.messages.filter((m) => m.from !== 'customer');
  return replies.length ? replies[replies.length - 1] : null;
};

const MyReportsScreen = ({ navigation, route }: Props) => {
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors);

  const [reports, setReports] = useState<ApiReport[]>([]);
  const [stats, setStats] = useState({ total: 0, open: 0, resolved: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selected, setSelected] = useState<ApiReport | null>(null);

  // A recessed surface for chips/insets so they stay distinct from card
  // backgrounds in both light and dark mode.
  const insetSurface = isDark ? colors.background : colors.surface;

  const loadFirstPage = useCallback(async () => {
    try {
      const res = await reportApi.mine(1, PAGE_SIZE);
      setReports(res.data.reports);
      setStats(res.data.stats);
      setPage(1);
      setTotal(res.data.pagination.total);
      setLoadError(false);
    } catch (e) {
      logger.error('MyReportsScreen: load error', e);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  // Refetch on every visit so a report submitted on another screen (or a
  // reply that arrived in the background) shows up without a manual refresh.
  useFocusEffect(
    useCallback(() => {
      loadFirstPage();
    }, [loadFirstPage]),
  );

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await loadFirstPage();
    }, [loadFirstPage]),
  );

  const loadMore = useCallback(async () => {
    if (loadingMore || reports.length >= total) return;
    setLoadingMore(true);
    try {
      const next = page + 1;
      const res = await reportApi.mine(next, PAGE_SIZE);
      setReports((prev) => [...prev, ...res.data.reports]);
      setStats(res.data.stats);
      setPage(next);
      setTotal(res.data.pagination.total);
    } catch (e) {
      logger.error('MyReportsScreen: loadMore error', e);
      showToast.error('Could not load more reports.');
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, reports.length, total, page]);

  // Deep-link from a "Report Update" notification — opens that report's
  // detail modal straight away. Consumed once per reportId so a later
  // pull-to-refresh doesn't force the modal back open after it was closed.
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

  // Keep the open modal in sync with the latest fetched data (e.g. after a
  // pull-to-refresh picks up a new reply while the detail is open).
  useEffect(() => {
    if (!selected) return;
    const updated = reports.find((r) => r._id === selected._id);
    if (updated) setSelected(updated);
  }, [reports, selected]);

  const visibleReports = useMemo(
    () =>
      statusFilter === 'all'
        ? reports
        : reports.filter((r) => r.status === statusFilter),
    [reports, statusFilter],
  );

  // Stats come straight from the server (exact counts over the reporter's
  // entire history), so Total/Open/Resolved never change as more pages load.
  const closeModal = () => setSelected(null);

  const handleViewProduct = (product: ApiReportProduct | null) => {
    if (!product) return;
    closeModal();
    navigation.navigate('ProductDetail', { productId: product._id });
  };

  const renderRow = (report: ApiReport) => {
    const product = getProduct(report);
    const image = getProductImage(report);
    const reply = getLastReply(report);
    const replyLabel = reply ? (reply.from === 'admin' ? 'Support' : 'Seller') : null;
    return (
      <TouchableOpacity
        key={report._id}
        style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}
        onPress={() => setSelected(report)}
        activeOpacity={0.7}
      >
        <View style={[styles.thumbBox, { backgroundColor: colors.surface }]}>
          {image ? (
            <Image source={{ uri: image }} style={styles.thumb} resizeMode="cover" />
          ) : (
            <Ionicons name="cube-outline" size={24} color={colors.textSecondary} />
          )}
        </View>
        <View style={styles.rowBody}>
          <View style={styles.rowTitleRow}>
            <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
              {product?.name ?? 'Product no longer available'}
            </Text>
            <StatusBadge status={report.status === 'open' ? 'Open' : 'Resolved'} size="sm" />
          </View>
          <Text style={[styles.rowMeta, { color: colors.textSecondary }]} numberOfLines={1}>
            {reportCategoryLabel(report.category)} · {formatDate(report.createdAt)}
          </Text>
          <Text style={[styles.rowReason, { color: colors.textSecondary }]} numberOfLines={1}>
            {report.reason}
          </Text>
          <View style={styles.rowFooter}>
            <Ionicons
              name={reply ? 'chatbubble-ellipses-outline' : 'time-outline'}
              size={13}
              color={reply ? colors.primary : colors.textSecondary}
            />
            <Text
              style={[
                styles.rowFooterText,
                { color: reply ? colors.primary : colors.textSecondary },
              ]}
              numberOfLines={1}
            >
              {reply
                ? `${replyLabel} replied · ${formatDate(reply.createdAt)}`
                : 'Awaiting response'}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderStat = (
    label: string,
    value: number,
    icon: string,
    color: string,
  ) => (
    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Ionicons name={icon} size={18} color={color} />
      <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="My Reports" />

      {loading ? (
        <ModalScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ListRowSkeleton count={6} withAvatar />
        </ModalScrollView>
      ) : loadError && reports.length === 0 ? (
        <ErrorState
          title="Couldn't load reports"
          message="Something went wrong while fetching your reports. Please try again."
          onRetry={loadFirstPage}
        />
      ) : (
        <>
          <View style={styles.statsRow}>
            {renderStat('Total', stats.total, 'flag-outline', colors.primary)}
            {renderStat('Open', stats.open, 'time-outline', SEMANTIC.warning)}
            {renderStat('Resolved', stats.resolved, 'checkmark-done-outline', SEMANTIC.success)}
          </View>

          <View style={styles.filterScroll}>
            <View style={styles.filterRow}>
              {STATUS_FILTERS.map((f) => {
                const active = statusFilter === f.value;
                return (
                  <TouchableOpacity
                    key={f.value}
                    style={[
                      styles.filterChip,
                      { borderColor: active ? colors.primary : colors.border },
                      active && { backgroundColor: colors.primary },
                    ]}
                    onPress={() => setStatusFilter(f.value)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: active ? colors.primaryText : colors.text },
                      ]}
                    >
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <ModalScrollView
            contentContainerStyle={styles.content}
            refreshControl={
              <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          >
            {visibleReports.length === 0 ? (
              statusFilter === 'all' ? (
                <EmptyState
                  icon="flag-outline"
                  title="No reports yet"
                  subtitle="Reports you submit on products will show up here with the responses from our team."
                  action={
                    <Button
                      title="Explore Products"
                      onPress={() => navigation.navigate('Main', { screen: 'HomeTab' })}
                      leftIcon={<Ionicons name="storefront-outline" size={16} color={colors.primaryText} />}
                    />
                  }
                />
              ) : (
                <EmptyState
                  icon="filter-outline"
                  title={`No ${statusFilter === 'open' ? 'open' : 'resolved'} reports`}
                  subtitle="Try switching to a different filter."
                />
              )
            ) : (
              <>
                {visibleReports.map(renderRow)}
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
        </>
      )}

      <ModalSheet
        visible={!!selected}
        onClose={closeModal}
        title="Report Details"
        right={
          selected ? (
            <StatusBadge status={selected.status === 'open' ? 'Open' : 'Resolved'} size="sm" />
          ) : undefined
        }
      >
        {selected && (
          <ModalScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <TouchableOpacity
              style={[styles.productCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => handleViewProduct(getProduct(selected))}
              activeOpacity={0.7}
              disabled={!getProduct(selected)}
            >
              <View style={[styles.thumbBox, { backgroundColor: colors.surface }]}>
                {getProductImage(selected) ? (
                  <Image
                    source={{ uri: getProductImage(selected)! }}
                    style={styles.thumb}
                    resizeMode="cover"
                  />
                ) : (
                  <Ionicons name="cube-outline" size={26} color={colors.textSecondary} />
                )}
              </View>
              <View style={styles.productCardBody}>
                <Text style={[styles.productName, { color: colors.text }]} numberOfLines={2}>
                  {getProduct(selected)?.name ?? 'Product no longer available'}
                </Text>
                {getProduct(selected)?.price != null ? (
                  <Text style={[styles.productPrice, { color: colors.primary }]}>
                    {formatPrice(getProduct(selected)!.price!)}
                  </Text>
                ) : null}
              </View>
              {getProduct(selected) ? (
                <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
              ) : null}
            </TouchableOpacity>

            <View style={[styles.statusCard, { backgroundColor: insetSurface }]}>
              <View
                style={[
                  styles.statusIconBox,
                  {
                    backgroundColor:
                      selected.status === 'open'
                        ? isDark
                          ? SEMANTIC.warning + '1A'
                          : SEMANTIC.warningBg
                        : isDark
                          ? SEMANTIC.success + '1A'
                          : SEMANTIC.successBg,
                  },
                ]}
              >
                <Ionicons
                  name={selected.status === 'open' ? 'time' : 'checkmark'}
                  size={22}
                  color={selected.status === 'open' ? SEMANTIC.warning : SEMANTIC.success}
                />
              </View>
              <View style={styles.statusTextWrap}>
                <Text style={[styles.statusTitle, { color: colors.text }]}>
                  {selected.status === 'open' ? 'Under review' : 'Resolved'}
                </Text>
                <Text style={[styles.statusMeta, { color: colors.textSecondary }]}>
                  Reported {formatDate(selected.createdAt)} at {formatTime(selected.createdAt)}
                </Text>
              </View>
            </View>

            <View style={[styles.categoryPill, { backgroundColor: insetSurface }]}>
              <Text style={[styles.categoryPillText, { color: colors.primary }]}>
                {reportCategoryLabel(selected.category)}
              </Text>
            </View>

            <View style={[styles.reasonCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.reasonLabel, { color: colors.textSecondary }]}>Your reason</Text>
              <Text style={[styles.reasonText, { color: colors.text }]}>{selected.reason}</Text>
            </View>

            <Text style={[styles.sectionLabel, { color: colors.text }]}>Conversation</Text>
            <View style={styles.conversation}>
              {selected.messages.length === 0 ? (
                <Text style={[styles.noMessages, { color: colors.textSecondary }]}>
                  No messages yet.
                </Text>
              ) : (
                selected.messages.map((msg, idx) => {
                  const isMine = msg.from === 'customer';
                  const senderLabel =
                    msg.from === 'customer' ? 'You' : msg.from === 'admin' ? 'Support' : 'Seller';
                  return (
                    <View key={idx} style={[styles.bubbleRow, isMine && styles.bubbleRowRight]}>
                      <View
                        style={[
                          styles.bubble,
                          isMine
                            ? { backgroundColor: colors.primary, borderBottomRightRadius: RADIUS.xs }
                            : { backgroundColor: insetSurface, borderBottomLeftRadius: RADIUS.xs },
                        ]}
                      >
                        <Text
                          style={[
                            styles.bubbleFrom,
                            { color: isMine ? colors.primaryText : colors.textSecondary },
                            isMine && styles.bubbleFromOnPrimary,
                          ]}
                        >
                          {senderLabel}
                        </Text>
                        <Text
                          style={[
                            styles.bubbleText,
                            { color: isMine ? colors.primaryText : colors.text },
                          ]}
                        >
                          {msg.text}
                        </Text>
                        <Text
                          style={[
                            styles.bubbleTime,
                            { color: isMine ? colors.primaryText : colors.textSecondary },
                            isMine && styles.bubbleTimeOnPrimary,
                          ]}
                        >
                          {formatDate(msg.createdAt)} · {formatTime(msg.createdAt)}
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
            </View>

            {selected.status === 'open' ? (
              <View
                style={[
                  styles.noticeCard,
                  { backgroundColor: isDark ? SEMANTIC.info + '1A' : SEMANTIC.infoBg },
                ]}
              >
                <Ionicons name="time-outline" size={18} color={SEMANTIC.info} />
                <Text style={[styles.noticeText, { color: SEMANTIC.info }]}>
                  Our team is reviewing this report. You'll be notified when there's an update.
                </Text>
              </View>
            ) : (
              <View
                style={[
                  styles.noticeCard,
                  { backgroundColor: isDark ? SEMANTIC.success + '1A' : SEMANTIC.successBg },
                ]}
              >
                <Ionicons name="checkmark-circle" size={18} color={SEMANTIC.success} />
                <Text
                  style={[styles.noticeText, { color: isDark ? SEMANTIC.success : SEMANTIC.successText }]}
                >
                  This report has been resolved. Thank you for helping keep SmartMart safe.
                </Text>
              </View>
            )}

            {getProduct(selected) ? (
              <Button
                title="View Product"
                variant="outline"
                fullWidth
                onPress={() => handleViewProduct(getProduct(selected))}
                leftIcon={
                  <Ionicons name="eye-outline" size={16} color={colors.primary} />
                }
              />
            ) : null}

            <Text style={[styles.reportId, { color: colors.textSecondary }]}>
              Report ID: {selected._id}
            </Text>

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
    centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    statsRow: {
      flexDirection: 'row',
      gap: SPACING.sm,
      paddingHorizontal: SPACING.screen,
      paddingTop: SPACING.sm,
    },
    statCard: {
      flex: 1,
      alignItems: 'center',
      borderRadius: RADIUS.md,
      borderWidth: 1,
      paddingVertical: SPACING.sm,
      gap: SPACING.xxs,
    },
    statValue: { fontSize: FONT_SIZE['2xl'], fontWeight: FONT_WEIGHT.bold },
    statLabel: { fontSize: FONT_SIZE.xs },
    filterScroll: { flexGrow: 0 },
    filterRow: {
      flexDirection: 'row',
      paddingHorizontal: SPACING.screen,
      paddingVertical: SPACING.sm,
      gap: SPACING.sm,
    },
    filterChip: {
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.xs,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
    },
    filterChipText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    content: { padding: SPACING.screen, paddingTop: SPACING.xs },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: RADIUS.md,
      borderWidth: 1,
      padding: SPACING.md,
      marginBottom: SPACING.sm,
      gap: SPACING.md,
      ...shadow(1),
    },
    thumbBox: {
      width: 56,
      height: 56,
      borderRadius: RADIUS.sm,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    thumb: { width: '100%', height: '100%' },
    rowBody: { flex: 1 },
    rowTitleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
    rowTitle: { flex: 1, fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    rowMeta: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xxs },
    rowReason: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    rowFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xs,
      marginTop: SPACING.xs,
    },
    rowFooterText: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.medium, flex: 1 },
    loadMoreBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderRadius: RADIUS.md,
      paddingVertical: SPACING.md,
      marginTop: SPACING.xs,
    },
    loadMoreText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    // ModalSheet already applies a default top padding to its body; no
    // additional top padding here, or the two would stack.
    modalContent: { padding: SPACING.screen, paddingTop: 0 },
    productCard: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: RADIUS.md,
      borderWidth: 1,
      padding: SPACING.md,
      marginBottom: SPACING.md,
      gap: SPACING.md,
    },
    productCardBody: { flex: 1 },
    productName: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.semibold },
    productPrice: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.xxs },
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
    statusTitle: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    statusMeta: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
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
    reasonLabel: {
      fontSize: FONT_SIZE.xs,
      fontWeight: FONT_WEIGHT.bold,
      letterSpacing: 0.5,
      textTransform: 'uppercase',
      marginBottom: SPACING.xs,
    },
    reasonText: { fontSize: FONT_SIZE.md, lineHeight: FONT_LINE_HEIGHT.normal },
    sectionLabel: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.sm },
    conversation: { marginBottom: SPACING.lg },
    noMessages: { fontSize: FONT_SIZE.md },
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
    noticeCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      marginBottom: SPACING.lg,
    },
    noticeText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium, flex: 1, lineHeight: FONT_LINE_HEIGHT.normal },
    reportId: { fontSize: FONT_SIZE.xs, textAlign: 'center', marginTop: SPACING.md },
    bottomSpacing: { height: SPACING.xl },
  });

export default MyReportsScreen;
