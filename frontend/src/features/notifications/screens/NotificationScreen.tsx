import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import ScreenHeader from '../../../components/common/ScreenHeader';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import {
  useNotifications,
  OrderNotification,
  NotificationAction,
} from '../../../context/NotificationContext';
import { showToast } from '../../../utils/toast';
import Ionicons from 'react-native-vector-icons/Ionicons';
import ModalSheet from '../../../components/layouts/ModalSheet';
import { ModalScrollView, ModalFlatList } from '../../../components/layouts/ModalScrollViews';
import ErrorState from '../../../components/common/ErrorState';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import {
  SEMANTIC,
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  FONT_LINE_HEIGHT,
  shadow,
} from '../../../app/theme/design';

const NotificationScreen = () => {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const navigation = useNavigation<any>();
  const {
    notifications,
    loading,
    error,
    deleteNotification,
    deleteAllNotifications,
    markAsRead,
    markAllAsRead,
    reloadNotifications,
    loadMoreNotifications,
    loadingMoreNotifications,
  } = useNotifications() as any;

  const { refreshing, onRefresh } = useRefresh(
    useCallback(() => reloadNotifications(), [reloadNotifications]),
  );

  // Backend-driven notifications (order placed/shipped/cancelled, etc.) are
  // fetched, not pushed into local state — refresh on every visit so they
  // show up promptly instead of only after a manual pull-to-refresh.
  useFocusEffect(
    useCallback(() => {
      reloadNotifications();
    }, [reloadNotifications]),
  );

  const [selectedNotification, setSelectedNotification] =
    useState<OrderNotification | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const unreadCount = notifications.filter((n: OrderNotification) => !n.read).length;
  const totalCount = notifications.length;

  // A recessed surface for chips/insets so they stay distinct from card
  // backgrounds in both light and dark mode.
  const insetSurface = isDark ? colors.background : colors.surface;

  const handleNotificationPress = useCallback(
    (notif: OrderNotification) => {
      markAsRead(notif.id);
      setSelectedNotification(notif);
      setModalVisible(true);
    },
    [markAsRead],
  );

  const handleCloseModal = () => {
    setModalVisible(false);
    setSelectedNotification(null);
  };

  const handleNotificationAction = (action: NotificationAction) => {
    handleCloseModal();
    navigation.navigate(action.screen, action.params);
  };

  // Per-action visual: a tinted icon chip so each CTA is instantly
  // recognizable (track, view order, profile, ...).
  const getActionVisual = (label: string, themeColors: ThemeColors) => {
    const lower = label.toLowerCase();
    if (lower.includes('track')) {
      return { icon: 'navigate-circle-outline', bg: SEMANTIC.infoBg, color: SEMANTIC.info };
    }
    if (lower.includes('order')) {
      return { icon: 'receipt-outline', bg: SEMANTIC.successBg, color: SEMANTIC.successText };
    }
    if (lower.includes('profile')) {
      return { icon: 'person-outline', bg: '#EDE9FE', color: '#7C3AED' };
    }
    if (lower.includes('report')) {
      return { icon: 'flag-outline', bg: SEMANTIC.dangerBg, color: SEMANTIC.danger };
    }
    return {
      icon: 'arrow-forward-circle-outline',
      bg: themeColors.surface,
      color: themeColors.primary,
    };
  };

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
          onPress: () => {
            deleteNotification(id);
            if (selectedNotification?.id === id) {
              handleCloseModal();
            }
            showToast.success('Notification deleted.');
          },
        },
      ],
    });
  };

  const handleDeleteAll = () => {
    if (notifications.length === 0) return;
    showAlert({
      title: 'Delete All Notifications',
      message:
        'Are you sure you want to delete all notifications? This cannot be undone.',
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: () => {
            deleteAllNotifications();
            handleCloseModal();
            showToast.success('All notifications deleted.');
          },
        },
      ],
    });
  };

  const handleReadAll = () => {
    markAllAsRead();
    showToast.success('All marked as read.');
  };

  const renderItem = useCallback(
    ({ item }: { item: OrderNotification }) => (
      <TouchableOpacity
        style={[
          styles.card,
          item.read ? styles.cardRead : styles.cardUnread,
        ]}
        onPress={() => handleNotificationPress(item)}
        activeOpacity={0.8}
      >
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            {item.title || 'Notification'}
          </Text>
          {!item.read && (
            <View
              style={[styles.unreadDot, { backgroundColor: colors.primary }]}
            />
          )}
        </View>
        <Text
          style={[styles.cardSummary, { color: colors.textSecondary }]}
          numberOfLines={2}
        >
          {item.summary}
        </Text>
        <View style={styles.cardFooter}>
          {item.category ? (
            <View style={[styles.typeBadge, { backgroundColor: insetSurface }]}>
              <Text style={[styles.typeText, { color: colors.primary }]}>
                {item.category}
              </Text>
            </View>
          ) : (
            <View />
          )}
          <Text style={[styles.cardTime, { color: colors.textSecondary }]}>
            {item.displayTime || item.time}
          </Text>
        </View>
      </TouchableOpacity>
    ),

    [colors, styles, handleNotificationPress, insetSurface],
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Notifications" />
        <ModalScrollView contentContainerStyle={styles.listContainer} showsVerticalScrollIndicator={false}>
          <ListRowSkeleton count={6} />
        </ModalScrollView>
      </SafeAreaView>
    );
  }

  if (error && notifications.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Notifications" />
        <ErrorState
          title="Couldn't load notifications"
          message="Something went wrong while fetching your notifications. Please try again."
          onRetry={reloadNotifications}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScreenHeader
        title="Notifications"
        right={
          unreadCount > 0 ? (
            <TouchableOpacity onPress={handleReadAll}>
              <Text
                numberOfLines={1}
                style={[styles.headerActionText, { color: colors.primary }]}
              >
                Read All
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={handleDeleteAll}
              disabled={notifications.length === 0}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.headerActionText,
                  {
                    color:
                      notifications.length > 0
                        ? SEMANTIC.danger
                        : colors.textSecondary,
                  },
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
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContainer}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={true}
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={0.5}
        onEndReached={loadMoreNotifications}
        ListFooterComponent={
          loadingMoreNotifications ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: SPACING.md }} />
          ) : null
        }
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons
              name="notifications-off-outline"
              size={50}
              color={colors.textSecondary}
              style={styles.emptyIcon}
            />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              No notifications yet
            </Text>
            <Text
              style={[styles.emptySubtext, { color: colors.textSecondary }]}
            >
              Completed orders will appear here
            </Text>
          </View>
        }
      />

      <ModalSheet
        visible={modalVisible}
        onClose={handleCloseModal}
        title={selectedNotification?.orderId ? 'Order Details' : 'Notification'}
        right={
          <TouchableOpacity
            onPress={() =>
              selectedNotification &&
              handleDeleteNotification(selectedNotification.id)
            }
          >
            <Ionicons name="trash-outline" size={20} color={SEMANTIC.danger} />
          </TouchableOpacity>
        }
      >
        {selectedNotification && (
          <ModalScrollView
            style={styles.modalBody}
            contentContainerStyle={styles.modalBodyContent}
          >
            <View
              style={[styles.modalStatusBox, { backgroundColor: insetSurface }]}
            >
              <Ionicons
                name={
                  selectedNotification.orderId ? 'checkmark-circle' : 'information-circle'
                }
                size={22}
                color={selectedNotification.orderId ? SEMANTIC.success : colors.primary}
                style={styles.modalStatusIcon}
              />
              <Text style={[styles.modalStatusText, { color: colors.text }]}>
                {selectedNotification.title || 'Notification'}
              </Text>
            </View>

            {selectedNotification.message ? (
              <Text
                style={[
                  styles.descriptionText,
                  { color: colors.textSecondary },
                ]}
              >
                {selectedNotification.message}
              </Text>
            ) : null}

            {selectedNotification.actions?.map(action => {
              const visual = getActionVisual(action.label, colors);
              return (
                <TouchableOpacity
                  key={action.label}
                  style={[
                    styles.actionButton,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                  onPress={() => handleNotificationAction(action)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.actionIconBox, { backgroundColor: visual.bg }]}>
                    <Ionicons name={visual.icon} size={22} color={visual.color} />
                  </View>
                  <Text style={[styles.actionButtonText, { color: colors.text }]}>
                    {action.label}
                  </Text>
                  <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              );
            })}

            <View style={styles.dateTimeBox}>
              <View style={styles.detailRow}>
                <Text
                  style={[styles.detailLabel, { color: colors.textSecondary }]}
                >
                  Date
                </Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>
                  {selectedNotification.date}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text
                  style={[styles.detailLabel, { color: colors.textSecondary }]}
                >
                  Time
                </Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>
                  {selectedNotification.time}
                </Text>
              </View>
            </View>
          </ModalScrollView>
        )}
      </ModalSheet>
    </SafeAreaView>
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
    },
    descriptionText: {
      fontSize: FONT_SIZE.lg,
      lineHeight: FONT_LINE_HEIGHT.normal,
      marginBottom: SPACING.md,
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
    productsLabel: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.md,
    },
    productItem: {
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      marginBottom: SPACING.sm,
    },
    productName: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
      marginBottom: SPACING.xs,
    },
    productMeta: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    productMetaText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    totalsBox: {
      borderRadius: RADIUS.md,
      padding: SPACING.lg,
      marginTop: SPACING.md,
      marginBottom: SPACING.lg,
      ...shadow(1),
    },
    totalsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.sm,
    },
    totalsLabel: {
      fontSize: FONT_SIZE.md,
    },
    totalsValue: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
    },
    totalsLabelBold: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
    },
    totalsValueBold: {
      fontSize: FONT_SIZE['2xl'],
      fontWeight: FONT_WEIGHT.bold,
    },
    totalsDivider: {
      height: 1,
      marginVertical: SPACING.sm,
    },
    dateTimeBox: {
      marginTop: SPACING.xs,
      paddingBottom: SPACING.lg,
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

export default NotificationScreen;