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
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import StatCard from '../../../components/cards/StatCard';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { sellerApi, SellerDashboardData, mapOrderStatus } from '../../../features/seller/api/sellerApi';
import NotificationBell from '../../../components/notifications/NotificationBell';
import { useUnreadNotificationCount } from '../../../hooks/useUnreadNotificationCount';
import { formatPrice } from '../../../utils/format';
import { logger } from '../../../utils/logger';
import { honorScoreBand } from '../../../utils/honorScore';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerDashboard'>;

const formatTrend = (pct: number): { trend: 'up' | 'down' | 'neutral'; trendValue: string } => {
  if (pct > 0) return { trend: 'up', trendValue: `+${pct}%` };
  if (pct < 0) return { trend: 'down', trendValue: `${pct}%` };
  return { trend: 'neutral', trendValue: '0%' };
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'placed': return '#3B82F6';
    case 'packed': return '#0EA5E9';
    case 'shipped': return '#16A34A';
    case 'delivered': return '#16A34A';
    case 'received': return '#059669';
    case 'cancelled': return '#EF4444';
    default: return '#6B7280';
  }
};

const HonorScoreBanner: React.FC<{ score: number; colors: ThemeColors; onPress: () => void }> = ({
  score,
  colors,
  onPress,
}) => {
  const band = honorScoreBand(score);
  return (
    <TouchableOpacity
      style={[bannerStyles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[bannerStyles.iconBox, { backgroundColor: band.color + '1A' }]}>
        <Ionicons name="shield-checkmark-outline" size={22} color={band.color} />
      </View>
      <View style={bannerStyles.info}>
        <Text style={[bannerStyles.title, { color: colors.textSecondary }]}>Honor Score</Text>
        <Text style={[bannerStyles.value, { color: colors.text }]}>{score}/100</Text>
      </View>
      <View style={[bannerStyles.badge, { backgroundColor: band.color + '1A' }]}>
        <Text style={[bannerStyles.badgeText, { color: band.color }]}>{band.label}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </TouchableOpacity>
  );
};

const bannerStyles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    gap: SPACING.md,
    ...shadow(1),
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1 },
  title: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.medium },
  value: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.xxs },
  badge: { paddingHorizontal: SPACING.sm, paddingVertical: SPACING.xxs, borderRadius: RADIUS.pill },
  badgeText: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold },
});

const SellerDashboardScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [data, setData] = useState<SellerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const { unreadCount } = useUnreadNotificationCount('seller');

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await sellerApi.getDashboard();
      setData(res.data);
    } catch (e) {
      logger.error('SellerDashboardScreen: fetchDashboard error', e);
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

  const headerRight = (
    <NotificationBell count={unreadCount} onPress={() => navigation.navigate('SellerNotifications')} />
  );

  if (loading || !data) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Seller Dashboard" right={headerRight} />
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
      </SafeAreaView>
    );
  }

  const revenueTrend = formatTrend(data.revenueTrend);
  const ordersTrend = formatTrend(data.ordersTrend);
  const customersTrend = formatTrend(data.customersTrend);
  const productsTrend = formatTrend(data.productsTrend);

  // Each card deep-links into the matching section of SellerAnalytics.
  const statCards: Array<{
    title: string; value: string; subtitle: string; icon: string; iconBgColor: string;
    trend: 'up' | 'down' | 'neutral'; trendValue: string; scrollTo: string;
  }> = [
    {
      title: 'Revenue',
      value: formatPrice(data.totalRevenue),
      subtitle: 'All time',
      icon: 'cash-outline',
      iconBgColor: '#E8F5E9',
      ...revenueTrend,
      scrollTo: 'revenue',
    },
    {
      title: 'Orders',
      value: String(data.totalOrders),
      subtitle: `${data.activeOrders} active`,
      icon: 'cart-outline',
      iconBgColor: '#E3F2FD',
      ...ordersTrend,
      scrollTo: 'orders',
    },
    {
      title: 'Products',
      value: String(data.totalProducts),
      subtitle: 'Listed',
      icon: 'cube-outline',
      iconBgColor: '#F3E5F5',
      ...productsTrend,
      scrollTo: 'products',
    },
    {
      title: 'Customers',
      value: String(data.totalCustomers),
      subtitle: 'Total',
      icon: 'people-outline',
      iconBgColor: '#FFF3E0',
      ...customersTrend,
      scrollTo: 'customers',
    },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Seller Dashboard" right={headerRight} />
      <ModalScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <HonorScoreBanner
          score={data.honorScore}
          colors={colors}
          onPress={() => (navigation.getParent() as any)?.navigate('HonorScore')}
        />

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
                onPress={() => navigation.navigate('SellerAnalytics', { scrollTo: item.scrollTo })}
              />
            </View>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
        </View>
        <View style={styles.quickActions}>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('SellerOrderList')} activeOpacity={0.7}>
            <View style={[styles.actionIconBox, styles.iconBoxCyan]}>
              <Ionicons name="receipt-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Orders</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('SellerProductList')} activeOpacity={0.7}>
            <View style={[styles.actionIconBox, styles.iconBoxPink]}>
              <Ionicons name="cube-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Products</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('SellerAnalytics')} activeOpacity={0.7}>
            <View style={[styles.actionIconBox, styles.iconBoxBlue]}>
              <Ionicons name="stats-chart-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Analytics</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('SellerEarnings')} activeOpacity={0.7}>
            <View style={[styles.actionIconBox, styles.iconBoxGreen]}>
              <Ionicons name="cash-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Earnings</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('SellerCustomers')} activeOpacity={0.7}>
            <View style={[styles.actionIconBox, styles.iconBoxOrange]}>
              <Ionicons name="people-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Customers</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('SellerReports')} activeOpacity={0.7}>
            <View style={[styles.actionIconBox, styles.iconBoxRed]}>
              <Ionicons name="flag-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Reports</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('ShopProfile')} activeOpacity={0.7}>
            <View style={[styles.actionIconBox, styles.iconBoxPurple]}>
              <Ionicons name="storefront-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Shop Profile</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => (navigation.getParent() as any)?.navigate('SellerTerms')} activeOpacity={0.7}>
            <View style={[styles.actionIconBox, { backgroundColor: colors.surface }]}>
              <Ionicons name="document-text-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Terms & Service</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.sectionHeader, { marginTop: SPACING.lg }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Orders</Text>
          <TouchableOpacity onPress={() => navigation.navigate('SellerOrderList')}>
            <Text style={[styles.seeAll, { color: colors.primary }]}>See All</Text>
          </TouchableOpacity>
        </View>

        {data.recentOrders.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No orders yet.</Text>
        ) : (
          data.recentOrders.map(order => (
            <TouchableOpacity
              key={order.id}
              style={[styles.orderCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => navigation.navigate('SellerOrderDetails', { orderId: order.id })}
              activeOpacity={0.7}
            >
              <View style={styles.orderCardHeader}>
                <Text style={[styles.orderIdText, { color: colors.text }]}>
                  #{order.orderNumber.slice(-6)}
                </Text>
                <View style={[styles.statusDot, { backgroundColor: getStatusColor(order.status) }]} />
              </View>
              <Text style={[styles.orderCustomer, { color: colors.textSecondary }]}>
                {order.customerName}
              </Text>
              <View style={styles.orderCardfooter}>
                <Text style={[styles.orderTotal, { color: colors.text }]}>
                  {formatPrice(order.total)}
                </Text>
                <Text style={[styles.orderDate, { color: colors.textSecondary }]}>
                  {mapOrderStatus(order.status)}
                </Text>
              </View>
            </TouchableOpacity>
          ))
        )}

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
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.md,
      marginTop: SPACING.lg,
    },
    sectionTitle: {
      fontSize: FONT_SIZE.xl,
      fontWeight: FONT_WEIGHT.bold,
    },
    seeAll: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    quickActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: SPACING.md,
      marginBottom: SPACING.md,
    },
    actionBtn: {
      width: '48%',
      padding: SPACING.lg,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      alignItems: 'center',
      gap: SPACING.sm,
      ...shadow(1),
    },
    actionIconBox: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconBoxCyan: { backgroundColor: '#E1F5FE' },
    iconBoxPink: { backgroundColor: '#F3E5F5' },
    iconBoxBlue: { backgroundColor: '#E3F2FD' },
    iconBoxGreen: { backgroundColor: '#E8F5E9' },
    iconBoxOrange: { backgroundColor: '#FFF3E0' },
    iconBoxRed: { backgroundColor: '#FFEBEE' },
    iconBoxPurple: { backgroundColor: '#EDE9FE' },
    actionBtnText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.medium,
    },
    emptyText: {
      fontSize: FONT_SIZE.md,
      textAlign: 'center',
      marginTop: SPACING.lg,
    },
    orderCard: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: SPACING.lg,
      marginBottom: SPACING.md,
      ...shadow(1),
    },
    orderCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.xs,
    },
    orderIdText: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
    },
    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    orderCustomer: {
      fontSize: FONT_SIZE.md,
      marginBottom: SPACING.xs,
    },
    orderCardfooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    orderTotal: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
    },
    orderDate: {
      fontSize: FONT_SIZE.sm,
    },
    bottomSpacing: { height: SPACING.xl },
  });

export default SellerDashboardScreen;
