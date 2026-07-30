import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import ModalSheet from '../layouts/ModalSheet';
import { ModalFlatList } from '../layouts/ModalScrollViews';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';
import { AppNotification } from './types';

interface NotificationsModalProps {
  visible: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onNotificationPress: (notification: AppNotification) => void;
  onDelete: (id: string) => void;
}

const ICONS: Record<AppNotification['type'], string> = {
  order: 'cube-outline',
  promo: 'pricetag-outline',
  system: 'notifications-outline',
};

const NotificationsModal = ({
  visible,
  onClose,
  notifications,
  onMarkAllRead,
  onNotificationPress,
  onDelete,
}: NotificationsModalProps) => {
  const { colors } = useTheme();
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const renderItem = ({ item }: { item: AppNotification }) => (
    <TouchableOpacity
      style={[
        styles.row,
        { borderBottomColor: colors.border },
        !item.read && { backgroundColor: colors.primary + '14' },
      ]}
      onPress={() => onNotificationPress(item)}
      onLongPress={() => onDelete(item.id)}
      activeOpacity={0.7}
    >
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: item.read ? colors.border : colors.primary + '22' },
        ]}
      >
        <Ionicons
          name={ICONS[item.type]}
          size={18}
          color={item.read ? colors.textSecondary : colors.primary}
        />
      </View>
      <View style={styles.rowBody}>
        <Text
          style={[
            styles.rowTitle,
            { color: colors.text },
            !item.read && { fontWeight: FONT_WEIGHT.semibold },
          ]}
          numberOfLines={1}
        >
          {item.title}
        </Text>
        <Text style={[styles.rowMessage, { color: colors.textSecondary }]} numberOfLines={2}>
          {item.message}
        </Text>
        <Text style={[styles.rowTime, { color: colors.textSecondary }]}>{item.timestamp}</Text>
      </View>
      {!item.read && <View style={[styles.dot, { backgroundColor: colors.primary }]} />}
    </TouchableOpacity>
  );

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title="Notifications"
      right={
        unreadCount > 0 ? (
          <TouchableOpacity onPress={onMarkAllRead}>
            <Text style={[styles.markAll, { color: colors.primary }]}>Mark all read</Text>
          </TouchableOpacity>
        ) : undefined
      }
    >
      {notifications.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="notifications-off-outline" size={40} color={colors.textSecondary} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            You're all caught up. No notifications yet.
          </Text>
        </View>
      ) : (
        <ModalFlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: SPACING.lg }}
        />
      )}
    </ModalSheet>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  rowBody: {
    flex: 1,
  },
  rowTitle: {
    fontSize: FONT_SIZE.lg,
    marginBottom: 2,
  },
  rowMessage: {
    fontSize: FONT_SIZE.md,
    marginBottom: 4,
  },
  rowTime: {
    fontSize: FONT_SIZE.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: RADIUS.pill,
    marginLeft: SPACING.sm,
    marginTop: 6,
  },
  markAll: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.medium,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xxl,
  },
  emptyText: {
    marginTop: SPACING.md,
    fontSize: FONT_SIZE.lg,
    textAlign: 'center',
  },
});

export default NotificationsModal;
