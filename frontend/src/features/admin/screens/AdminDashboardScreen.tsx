import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import NotificationBell from '../../../components/notifications/NotificationBell';
import { useUnreadNotificationCount } from '../../../hooks/useUnreadNotificationCount';
import StatCard from '../../../components/cards/StatCard';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { adminApi, AdminDashboardData } from '../api/adminApi';
import { formatPrice } from '../../../utils/format';
import { logger } from '../../../utils/logger';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminDashboard'>;

const formatTrend = (pct: number): { trend: 'up' | 'down' | 'neutral'; trendValue: string } => {
  if (pct > 0) return { trend: 'up', trendValue: `+${pct}%` };
  if (pct < 0) return { trend: 'down', trendValue: `${pct}%` };
  return { trend: 'neutral', trendValue: '0%' };
};

const AdminDashboardScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const { unreadCount } = useUnreadNotificationCount('admin');

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await adminApi.getDashboard();
      setData(res.data);
    } catch (e) {
      logger.error('AdminDashboardScreen: fetchDashboard error', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchDashboard();
    }, [fetchDashboard]),
  );

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchDashboard();
    }, [fetchDashboard]),
  );

  if (loading || !data) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader
          title="Admin Dashboard"
          right={<NotificationBell count={unreadCount} onPress={() => navigation.navigate('AdminNotifications')} />}
        />
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
      </SafeAreaView>
    );
  }

  const revenueTrend = formatTrend(data.revenueTrend);
  const ordersTrend = formatTrend(data.ordersTrend);
  const usersTrend = formatTrend(data.usersTrend);
  const sellersTrend = formatTrend(data.sellersTrend);
  const productsTrend = formatTrend(data.productsTrend);

  // Every card deep-links into the matching section of AdminAnalytics.
  // There's no dedicated "Sellers" analytics section (the spec's sections
  // are Revenue/Orders/Users/Products/Refunds), so the Sellers card lands
  // on Users — the closest related breakdown (registered accounts).
  const statCards: Array<{
    title: string; value: string; subtitle: string; icon: string; iconBgColor: string;
    trend: 'up' | 'down' | 'neutral'; trendValue: string; scrollTo: string;
  }> = [
    { title: 'Revenue', value: formatPrice(data.totalRevenue), subtitle: 'All time', icon: 'cash-outline', iconBgColor: '#E8F5E9', ...revenueTrend, scrollTo: 'revenue' },
    { title: 'Orders', value: String(data.totalOrders), subtitle: 'All time', icon: 'cart-outline', iconBgColor: '#E3F2FD', ...ordersTrend, scrollTo: 'orders' },
    { title: 'Users', value: String(data.totalUsers), subtitle: 'Registered', icon: 'people-outline', iconBgColor: '#FFF3E0', ...usersTrend, scrollTo: 'users' },
    { title: 'Sellers', value: String(data.totalSellers), subtitle: 'Approved', icon: 'storefront-outline', iconBgColor: '#EDE9FE', ...sellersTrend, scrollTo: 'users' },
    { title: 'Products', value: String(data.totalProducts), subtitle: 'Listed', icon: 'cube-outline', iconBgColor: '#F3E5F5', ...productsTrend, scrollTo: 'products' },
    { title: 'Refunds', value: String(data.pendingRefunds), subtitle: 'Awaiting review', icon: 'cash-back-outline', iconBgColor: '#FDECEA', trend: data.pendingRefunds > 0 ? 'down' as const : 'neutral' as const, trendValue: data.pendingRefunds > 0 ? 'Action needed' : 'All clear', scrollTo: 'refunds' },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader
        title="Admin Dashboard"
        right={<NotificationBell count={unreadCount} onPress={() => navigation.navigate('AdminNotifications')} />}
      />
      <ModalScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.statGrid}>
          {statCards.map((item, i) => (
            <View key={i} style={styles.statCardWrapper}>
              <StatCard
                title={item.title}
                value={item.value}
                subtitle={item.subtitle}
                icon={item.icon}
                iconBgColor={item.iconBgColor}
                trend={item.trend}
                trendValue={item.trendValue}
                onPress={() => navigation.navigate('AdminAnalytics', { scrollTo: item.scrollTo })}
              />
            </View>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
        </View>
        <View style={styles.quickActions}>
          {/* Ordered by how urgently each screen needs the admin's attention:
              money-approval queues first (a stalled withdrawal/refund directly
              costs seller/customer trust), then the gatekeeping/moderation
              screens (sellers, users), then the read-only Orders view (order
              fulfillment itself is seller-owned, this is oversight only), and
              finally the catch-all "More" menu last. */}
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('AdminWithdrawals')} activeOpacity={0.7}>
            <View style={[styles.actionIconBox, styles.iconBoxGreen]}>
              <Ionicons name="cash-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Withdrawals</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('RefundRequests')} activeOpacity={0.7}>
            <View style={[styles.actionIconBox, { backgroundColor: SEMANTIC.dangerBg }]}>
              <Ionicons name="cash-back-outline" size={20} color={SEMANTIC.danger} />
            </View>
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Refunds</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('Sellers')} activeOpacity={0.7}>
            <View style={[styles.actionIconBox, styles.iconBoxPurple]}>
              <Ionicons name="storefront-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Sellers</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('Users')} activeOpacity={0.7}>
            <View style={[styles.actionIconBox, styles.iconBoxOrange]}>
              <Ionicons name="people-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Manage Users</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('AdminOrders')} activeOpacity={0.7}>
            <View style={[styles.actionIconBox, styles.iconBoxBlue]}>
              <Ionicons name="clipboard-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.actionBtnText, { color: colors.text }]}>View Orders</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('AdminMenu')} activeOpacity={0.7}>
            <View style={[styles.actionIconBox, { backgroundColor: colors.surface }]}>
              <Ionicons name="apps-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.actionBtnText, { color: colors.text }]}>More</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.bottomSpacing} />
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    statGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: SPACING.md,
    },
    statCardWrapper: {
      width: '48%',
    },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md, marginTop: SPACING.lg },
    sectionTitle: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold },
    quickActions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginBottom: SPACING.md },
    actionBtn: { width: '48%', padding: SPACING.lg, borderRadius: RADIUS.lg, borderWidth: 1, alignItems: 'center', gap: SPACING.sm, ...shadow(1) },
    actionIconBox: { width: 40, height: 40, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
    iconBoxGreen: { backgroundColor: '#E8F5E9' },
    iconBoxPurple: { backgroundColor: '#EDE9FE' },
    iconBoxOrange: { backgroundColor: '#FFF3E0' },
    iconBoxBlue: { backgroundColor: '#E3F2FD' },
    actionBtnText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    bottomSpacing: { height: SPACING.xl },
  });

export default AdminDashboardScreen;
