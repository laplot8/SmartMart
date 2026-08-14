import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../app/theme/ThemeContext';
import ScreenHeader from '../common/ScreenHeader';
import ErrorState from '../common/ErrorState';
import ModalSheet from '../layouts/ModalSheet';
import { ModalScrollView, ModalFlatList } from '../layouts/ModalScrollViews';
import ThemedRefreshControl from '../layouts/ThemedRefreshControl';
import { useRefresh } from '../../hooks/useRefresh';
import { showAlert } from '../dialogs/CustomAlert';
import { showToast } from '../../utils/toast';
import { notificationApi, mapNotification, MappedNotification, NotificationTarget } from '../../features/notifications/api/notificationApi';
import ListRowSkeleton from '../skeletons/ListRowSkeleton';
import { getReadIds, setReadId, setReadIds, removeReadId, clearReadIds } from '../../features/notifications/api/notificationReadState';
import { logger } from '../../utils/logger';
import {
  SEMANTIC,
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  FONT_LINE_HEIGHT,
  shadow,
} from '../../app/theme/design';

interface NotificationTypeMeta {
  icon: string;
  label: string;
  color: string;
}

const NOTIFICATION_TYPE_META: Record<string, NotificationTypeMeta> = {
  order: { icon: 'cart-outline', label: 'Order', color: SEMANTIC.info },
  shipping: { icon: 'car-outline', label: 'Shipping', color: SEMANTIC.info },
  refund: { icon: 'cash-outline', label: 'Refund', color: SEMANTIC.danger },
  seller: { icon: 'storefront-outline', label: 'Seller', color: SEMANTIC.warning },
  withdrawal: { icon: 'wallet-outline', label: 'Withdrawal', color: SEMANTIC.success },
  report: { icon: 'flag-outline', label: 'Report', color: SEMANTIC.danger },
  system: { icon: 'information-circle-outline', label: 'System', color: SEMANTIC.muted },
  promotion: { icon: 'pricetag-outline', label: 'Promotion', color: SEMANTIC.warning },
};

const getTypeMeta = (type: string): NotificationTypeMeta =>
  NOTIFICATION_TYPE_META[type] ?? { icon: 'notifications-outline', label: 'Notification', color: SEMANTIC.muted };

// Per-action visual: a tinted icon chip so each CTA is instantly
// recognizable (view request, view details, ...).
const getActionVisual = (label: string, colors: ThemeColors) => {
  const lower = label.toLowerCase();
  if (lower.includes('request')) {
    return { icon: 'folder-open-outline', bg: '#EDE9FE', color: '#7C3AED' };
  }
  if (lower.includes('view')) {
    return { icon: 'eye-outline', bg: SEMANTIC.infoBg, color: SEMANTIC.info };
  }
  return { icon: 'arrow-forward-circle-outline', bg: colors.surface, color: colors.primary };
};

export interface NotificationsListViewProps {
  /**
   * Which role-partition of the caller's own notifications to show — a
   * multi-role account (e.g. a customer who is also a seller) shares one
   * targetId across roles, so this is what keeps the Seller and Admin
   * dashboards from showing (or mass-deleting) each other's notifications.
   */
  target: NotificationTarget;
  title?: string;
  emptyTitle?: string;
  emptySubtitle?: string;
  /**
   * Pure check — no navigation or other side effects — used to decide
   * whether the detail sheet's "View" button should show for this
   * notification. Called during render, so it must never navigate.
   */
  canViewRelated?: (data: Record<string, unknown> | undefined, type: string) => boolean;
  /** Called only from the "View" button's onPress — safe to navigate here. */
  onViewRelated?: (data: Record<string, unknown> | undefined, type: string) => void;
  viewActionLabel?: string;
}

// Mirrors the customer-facing NotificationScreen (features/notifications)
// pixel-for-pixel — card design, header actions, count bar, loading/error
// states, and detail sheet — so admin and seller notifications look and
// behave identically to the customer's, just backed by the real
// notification API instead of NotificationContext's local order feed.
const NotificationsListView: React.FC<NotificationsListViewProps> = ({
  target,
  title = 'Notifications',
  emptyTitle = 'No notifications yet',
  emptySubtitle = "You're all caught up.",
  canViewRelated,
  onViewRelated,
  viewActionLabel = 'View',
}) => {
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors);
  const [notifications, setNotifications] = useState<MappedNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<MappedNotification | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // A recessed surface for chips/insets so they stay distinct from card
  // backgrounds in both light and dark mode.
  const insetSurface = isDark ? colors.background : colors.surface;

  const fetchNotifications = useCallback(async () => {
    try {
      setError(false);
      // Local read flags are merged below so a mark-as-read never flips back
      // to unread when the backend call failed, was parked in the offline
      // queue, or is still in flight — same guarantee the customer-side
      // NotificationContext gives its own list.
      const localRead = await getReadIds(target);
      const res = await notificationApi.list({ page: 1, limit: 20, target });
      setNotifications(
        res.data.notifications.map(n => {
          const mapped = mapNotification(n);
          return localRead.has(mapped.id) ? { ...mapped, read: true } : mapped;
        }),
      );
      setPage(1);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
    } catch (e) {
      logger.error('NotificationsListView: fetch error', e);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [target]);

  useFocusEffect(
    useCallback(() => {
      fetchNotifications();
    }, [fetchNotifications]),
  );

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchNotifications();
    }, [fetchNotifications]),
  );

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || loading) return;
    setLoadingMore(true);
    try {
      const localRead = await getReadIds(target);
      const nextPage = page + 1;
      const res = await notificationApi.list({ page: nextPage, limit: 20, target });
      const mapped = res.data.notifications.map(n => {
        const m = mapNotification(n);
        return localRead.has(m.id) ? { ...m, read: true } : m;
      });
      setNotifications(prev => [...prev, ...mapped]);
      setPage(nextPage);
      setHasMore(res.data.pagination.page < res.data.pagination.pages);
    } catch (e) {
      logger.error('NotificationsListView: loadMore error', e);
    } finally {
      setLoadingMore(false);
    }
  }, [page, hasMore, loading, loadingMore, target]);

  const unreadCount = notifications.filter(n => !n.read).length;
  const totalCount = notifications.length;

  // Fire-and-forget with bounded retries: a markRead/markAllRead request
  // that fails (flaky dev-LAN networking, server restarting, offline queue
  // TTL) is retried a few times so the server catches up — the optimistic
  // local update above already made the UI right, this just converges the
  // backend (and therefore the dashboard badge) too.
  const callWithRetry = useCallback(
    (call: () => Promise<unknown>, attempts = 3) => {
      call().catch(e => {
        logger.error('NotificationsListView: notification update failed', e);
        if (attempts > 1) {
          setTimeout(() => callWithRetry(call, attempts - 1), 2000);
        }
      });
    },
    [],
  );

  const markRead = useCallback(
    (id: string) => {
      setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));
      setReadId(target, id);
      callWithRetry(() => notificationApi.markRead(id, target));
    },
    [target, callWithRetry],
  );

  const markAllRead = useCallback(() => {
    if (unreadCount === 0) return;
    const ids = notifications.map(n => n.id);
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setReadIds(target, ids);
    callWithRetry(() => notificationApi.markAllRead(target));
    showToast.success('All marked as read.');
  }, [unreadCount, notifications, target, callWithRetry]);

  const closeDetail = () => setSelected(null);

  const handleNotificationPress = useCallback(
    (item: MappedNotification) => {
      if (!item.read) markRead(item.id);
      setSelected(item);
    },
    [markRead],
  );

  const handleDeleteNotification = (id: string) => {
    showAlert({
      title: 'Delete Notification',
      message: 'Are you sure you want to delete this notification?',
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setNotifications(prev => prev.filter(n => n.id !== id));
            if (selected?.id === id) closeDetail();
            removeReadId(target, id);
            try {
              await notificationApi.remove(id, target);
              showToast.success('Notification deleted.');
            } catch (e) {
              logger.error('NotificationsListView: remove error', e);
            }
          },
        },
      ],
    });
  };

  const handleDeleteAll = () => {
    if (notifications.length === 0) return;
    showAlert({
      title: 'Delete All Notifications',
      message: 'Are you sure you want to delete all notifications? This cannot be undone.',
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            setNotifications([]);
            closeDetail();
            clearReadIds(target);
            try {
              await notificationApi.removeAll(target);
              showToast.success('All notifications deleted.');
            } catch (e) {
              logger.error('NotificationsListView: removeAll error', e);
            }
          },        },
      ],
    });
  };

  const renderItem = useCallback(
    ({ item }: { item: MappedNotification }) => {
      const meta = getTypeMeta(item.type);
      return (
        <TouchableOpacity
          style={[styles.card, item.read ? styles.cardRead : styles.cardUnread]}
          onPress={() => handleNotificationPress(item)}
          activeOpacity={0.8}
        >
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>{item.title || 'Notification'}</Text>
            {!item.read && <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />}
          </View>
          <Text style={[styles.cardSummary, { color: colors.textSecondary }]} numberOfLines={2}>
            {item.body}
          </Text>
          <View style={styles.cardFooter}>
            <View style={[styles.typeBadge, { backgroundColor: insetSurface }]}>
              <Text style={[styles.typeText, { color: colors.primary }]}>{meta.label}</Text>
            </View>
            <Text style={[styles.cardTime, { color: colors.textSecondary }]}>{item.time}</Text>
          </View>
        </TouchableOpacity>
      );
    },
    [colors, styles, handleNotificationPress, insetSurface],
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenHeader title={title} />
        <ModalScrollView contentContainerStyle={styles.listContainer} showsVerticalScrollIndicator={false}>
          <ListRowSkeleton count={6} />
        </ModalScrollView>
      </View>
    );
  }

  if (error && notifications.length === 0) {
    return (
      <View style={styles.container}>
        <ScreenHeader title={title} />
        <ErrorState
          title="Couldn't load notifications"
          message="Something went wrong while fetching notifications. Please try again."
          onRetry={fetchNotifications}
        />
      </View>
    );
  }

  const selectedMeta = selected ? getTypeMeta(selected.type) : null;
  const showViewButton = !!(selected && canViewRelated && canViewRelated(selected.raw.data, selected.type));
  const actionVisual = showViewButton && selected
    ? getActionVisual(viewActionLabel, colors)
    : null;

  return (
    <View style={styles.container}>
      <ScreenHeader
        title={title}
        right={
          unreadCount > 0 ? (
            <TouchableOpacity onPress={markAllRead}>
              <Text numberOfLines={1} style={[styles.headerActionText, { color: colors.primary }]}>
                Read All
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={handleDeleteAll} disabled={notifications.length === 0}>
              <Text
                numberOfLines={1}
                style={[
                  styles.headerActionText,
                  { color: notifications.length > 0 ? SEMANTIC.danger : colors.textSecondary },
                ]}
              >
                Delete All
              </Text>
            </TouchableOpacity>
          )
        }
      />

      <View style={styles.countContainer}>
        <Text style={[styles.countText, { color: colors.textSecondary }]}>
          {totalCount} {totalCount === 1 ? 'notification' : 'notifications'}
          {unreadCount > 0 ? (
            <Text style={styles.unreadCountText}>
              {'  •  '}
              {unreadCount} unread
            </Text>
          ) : null}
        </Text>
      </View>

      <ModalFlatList
        data={notifications}
        extraData={notifications}
        keyExtractor={(item: MappedNotification) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContainer}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={true}
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={0.5}
        onEndReached={loadMore}
        ListFooterComponent={
          loadingMore ? <ActivityIndicator color={colors.primary} style={{ marginVertical: SPACING.md }} /> : null
        }
        refreshControl={<ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="notifications-off-outline" size={50} color={colors.textSecondary} style={styles.emptyIcon} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{emptyTitle}</Text>
            <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>{emptySubtitle}</Text>
          </View>
        }
      />

      <ModalSheet
        visible={!!selected}
        onClose={closeDetail}
        title="Notification"
        right={
          <TouchableOpacity onPress={() => selected && handleDeleteNotification(selected.id)}>
            <Ionicons name="trash-outline" size={20} color={SEMANTIC.danger} />
          </TouchableOpacity>
        }
      >
        {selected && selectedMeta && (
          <ModalScrollView style={styles.modalBody} contentContainerStyle={styles.modalBodyContent}>
            <View style={[styles.modalStatusBox, { backgroundColor: insetSurface }]}>
              <Ionicons
                name={selectedMeta.icon}
                size={22}
                color={selectedMeta.color}
                style={styles.modalStatusIcon}
              />
              <Text style={[styles.modalStatusText, { color: colors.text }]}>{selected.title || 'Notification'}</Text>
            </View>

            {selected.body ? (
              <Text style={[styles.descriptionText, { color: colors.textSecondary }]}>{selected.body}</Text>
            ) : null}

            {showViewButton && actionVisual && (
              <TouchableOpacity
                style={[
                  styles.actionButton,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                onPress={() => {
                  closeDetail();
                  onViewRelated?.(selected.raw.data, selected.type);
                }}
                activeOpacity={0.7}
              >
                <View style={[styles.actionIconBox, { backgroundColor: actionVisual.bg }]}>
                  <Ionicons name={actionVisual.icon} size={22} color={actionVisual.color} />
                </View>
                <Text style={[styles.actionButtonText, { color: colors.text }]}>
                  {viewActionLabel}
                </Text>
                <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            )}

            <View style={styles.dateTimeBox}>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Date</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selected.date}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Time</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selected.time}</Text>
              </View>
            </View>
          </ModalScrollView>
        )}
      </ModalSheet>
    </View>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    centerContent: {
      justifyContent: 'center',
      alignItems: 'center',
    },
    headerActionText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
      textAlign: 'right',
      flexShrink: 0,
    },
    listContainer: {
      padding: SPACING.screen,
      paddingTop: SPACING.sm,
    },
    card: {
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      marginBottom: SPACING.sm,
      ...shadow(1),
    },
    cardRead: {
      backgroundColor: colors.surface,
      borderLeftWidth: 0,
      borderLeftColor: 'transparent',
    },
    cardUnread: {
      backgroundColor: colors.card,
      borderLeftWidth: 4,
      borderLeftColor: colors.primary,
    },
    cardHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.xs,
    },
    cardTitle: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
      flex: 1,
      marginRight: SPACING.md,
    },
    unreadDot: {
      width: 10,
      height: 10,
      borderRadius: RADIUS.pill,
    },
    cardSummary: {
      fontSize: FONT_SIZE.md,
      lineHeight: FONT_LINE_HEIGHT.normal,
      marginBottom: SPACING.md,
    },
    cardFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    typeBadge: {
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xxs,
      borderRadius: RADIUS.xs,
    },
    typeText: {
      fontSize: FONT_SIZE.xs,
      fontWeight: FONT_WEIGHT.semibold,
    },
    cardTime: {
      fontSize: FONT_SIZE.xs,
    },
    emptyContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingTop: SPACING.xxxl,
    },
    emptyText: {
      fontSize: FONT_SIZE['2xl'],
      fontWeight: FONT_WEIGHT.semibold,
    },
    emptySubtext: {
      fontSize: FONT_SIZE.md,
      marginTop: SPACING.xs,
    },
    emptyIcon: {
      marginBottom: 10,
    },
    modalStatusIcon: {
      marginRight: 10,
    },
    modalBody: {
      flex: 1,
    },
    modalBodyContent: {
      padding: SPACING.md,
      paddingBottom: SPACING.xl,
    },
    modalStatusBox: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      marginBottom: SPACING.lg,
    },
    modalStatusText: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
      flex: 1,
    },
    descriptionText: {
      fontSize: FONT_SIZE.lg,
      lineHeight: FONT_LINE_HEIGHT.normal,
      marginBottom: SPACING.md,
    },
    dateTimeBox: {
      marginTop: SPACING.xs,
      paddingBottom: SPACING.lg,
    },
    detailRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.xs,
    },
    detailLabel: {
      fontSize: FONT_SIZE.lg,
    },
    detailValue: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
    },
    countContainer: {
      paddingHorizontal: SPACING.screen,
      paddingVertical: SPACING.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    countText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.medium,
    },
    unreadCountText: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.semibold as any,
      color: colors.primary,
    },
    actionButton: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      marginBottom: SPACING.xs,
      ...shadow(1),
    },
    actionIconBox: {
      width: 38,
      height: 38,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACING.md,
    },
    actionButtonText: {
      flex: 1,
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
    },
  });

export default NotificationsListView;
