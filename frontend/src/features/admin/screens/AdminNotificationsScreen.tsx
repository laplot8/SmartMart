import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import StatusBadge from '../../../components/common/StatusBadge';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminNotifications'>;

const ItemSeparator = () => <View style={itemSeparatorStyles.separator} />;

const itemSeparatorStyles = StyleSheet.create({
  separator: { height: SPACING.sm },
});

interface Notification {
  id: string;
  title: string;
  body: string;
  type: 'order' | 'refund' | 'seller' | 'system';
  read: boolean;
  date: string;
}

const DUMMY_NOTIFICATIONS: Notification[] = [
  { id: 'n1', title: 'New Order', body: 'Order #aord_001 placed by John Smith', type: 'order', read: false, date: '2026-07-28' },
  { id: 'n2', title: 'Refund Request', body: 'Alex Wilson requested a refund for $849', type: 'refund', read: false, date: '2026-07-27' },
  { id: 'n3', title: 'Seller Approved', body: 'Maria Gomez\'s shop has been approved', type: 'seller', read: true, date: '2026-07-27' },
  { id: 'n4', title: 'System Alert', body: 'Database backup completed successfully', type: 'system', read: true, date: '2026-07-26' },
  { id: 'n5', title: 'Order Shipped', body: 'Order #aord_002 has been shipped', type: 'order', read: true, date: '2026-07-26' },
  { id: 'n6', title: 'New Seller Application', body: 'Carlos Ruiz applied to become a seller', type: 'seller', read: false, date: '2026-07-25' },
  { id: 'n7', title: 'Refund Approved', body: 'Refund for order aord_003 has been approved', type: 'refund', read: true, date: '2026-07-24' },
  { id: 'n8', title: 'Product Out of Stock', body: 'Apple Watch Ultra 2 is now out of stock', type: 'system', read: false, date: '2026-07-24' },
];

const typeBadgeMap: Record<string, string> = {
  order: 'Shipped',
  refund: 'Processing',
  seller: 'Delivered',
  system: 'Confirmed',
};

const AdminNotificationsScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [notifications, setNotifications] = useState(DUMMY_NOTIFICATIONS);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const filtered = filter === 'unread' ? notifications.filter(n => !n.read) : notifications;

  const markAllRead = () => setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  const markRead = (id: string) => setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));

  const renderItem = ({ item }: { item: Notification }) => (
    <TouchableOpacity style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => markRead(item.id)} activeOpacity={0.7}>
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>{item.title}</Text>
        {!item.read && <View style={styles.unreadDot} />}
      </View>
      <Text style={[styles.cardBody, { color: colors.textSecondary }]}>{item.body}</Text>
      <View style={styles.cardFooter}>
        <StatusBadge status={typeBadgeMap[item.type] ?? 'Processing'} size="sm" />
        <Text style={[styles.cardDate, { color: colors.textSecondary }]}>{item.date}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Notifications" />
      <ModalScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => setFilter('all')} activeOpacity={0.5}>
            <Text style={[styles.filterBtn, filter === 'all' ? styles.filterBtnActive : { color: colors.textSecondary }]}>All</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setFilter('unread')} activeOpacity={0.5}>
            <Text style={[styles.filterBtn, filter === 'unread' ? styles.filterBtnActive : { color: colors.textSecondary }]}>Unread</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={markAllRead} activeOpacity={0.5}>
            <Text style={[styles.markAllBtn, { color: colors.primary }]}>Mark all read</Text>
          </TouchableOpacity>
        </View>

        <FlatList data={filtered} keyExtractor={item => item.id} renderItem={renderItem} scrollEnabled={false} ItemSeparatorComponent={ItemSeparator} />
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    topBar: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginBottom: SPACING.md },
    filterBtn: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, borderRadius: RADIUS.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
    filterBtnActive: { backgroundColor: colors.primary, color: '#fff' },
    markAllBtn: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, marginLeft: 'auto' },
    card: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.sm, ...shadow(1) },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.xs },
    cardTitle: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.bold, flex: 1 },
    unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: SEMANTIC.danger },
    cardBody: { fontSize: FONT_SIZE.md, marginBottom: SPACING.sm },
    cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardDate: { fontSize: FONT_SIZE.sm },
  });

export default AdminNotificationsScreen;