import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import StatCard from '../../../components/cards/StatCard';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import Button from '../../../components/buttons/Button';
import StatusBadge from '../../../components/common/StatusBadge';
import { DUMMY_ADMIN_USERS, DUMMY_ADMIN_SELLERS, DUMMY_ADMIN_PRODUCTS, DUMMY_ADMIN_ORDERS, DUMMY_REFUNDS, DUMMY_DAILY_REVENUE, DUMMY_CATEGORY_REVENUE } from '../../../utils/adminData';
import { formatPrice } from '../../../utils/format';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminDashboard'>;

const AdminDashboardScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const totalRevenue = useMemo(
    () => DUMMY_ADMIN_ORDERS.filter(o => o.status !== 'Cancelled').reduce((sum, o) => sum + o.total, 0),
    [],
  );
  const totalUsers = DUMMY_ADMIN_USERS.length;
  const totalSellers = DUMMY_ADMIN_SELLERS.length;
  const totalProducts = DUMMY_ADMIN_PRODUCTS.length;
  const totalOrders = DUMMY_ADMIN_ORDERS.length;
  const pendingRefunds = DUMMY_REFUNDS.filter(r => r.status === 'pending').length;

  const statCards = [
    { title: 'Total Revenue', value: formatPrice(totalRevenue), subtitle: 'All time', icon: 'cash-outline', iconBgColor: '#E8F5E9', trend: 'up' as const, trendValue: '+18.2%' },
    { title: 'Total Orders', value: String(totalOrders), subtitle: 'All time', icon: 'cart-outline', iconBgColor: '#E3F2FD', trend: 'up' as const, trendValue: '+12.5%' },
    { title: 'Users', value: String(totalUsers), subtitle: 'Registered', icon: 'people-outline', iconBgColor: '#FFF3E0', trend: 'up' as const, trendValue: '+8.7%' },
    { title: 'Sellers', value: String(totalSellers), subtitle: 'Approved', icon: 'storefront-outline', iconBgColor: '#EDE9FE', trend: 'up' as const, trendValue: '+3' },
    { title: 'Products', value: String(totalProducts), subtitle: 'Listed', icon: 'cube-outline', iconBgColor: '#F3E5F5', trend: 'neutral' as const, trendValue: '0%' },
    { title: 'Pending Refunds', value: String(pendingRefunds), subtitle: 'Awaiting review', icon: 'cash-back-outline', iconBgColor: '#FDECEA', trend: 'down' as const, trendValue: pendingRefunds > 0 ? 'Action needed' : 'All clear' },
  ];

  const recentOrders = DUMMY_ADMIN_ORDERS.slice(0, 5);
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Order Placed': return '#3B82F6';
      case 'Confirmed': return '#8B5CF6';
      case 'Processing': return '#F59E0B';
      case 'Packed': return '#0EA5E9';
      case 'Shipped': return '#16A34A';
      case 'Out for Delivery': return '#F97316';
      case 'Delivered': return '#16A34A';
      case 'Received': return '#059669';
      case 'Cancelled': return '#EF4444';
      default: return '#6B7280';
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Admin Dashboard" />
      <ModalScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Overview</Text>
        <View style={styles.statGrid}>
          {statCards.map((card, i) => (
            <View key={i} style={[styles.statCardWrapper, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <StatCard title={card.title} value={card.value} subtitle={card.subtitle} icon={card.icon} iconBgColor={card.iconBgColor} trend={card.trend} trendValue={card.trendValue} />
            </View>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
        </View>
        <View style={styles.quickActions}>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('Users')} activeOpacity={0.7}>
            <Ionicons name="people-outline" size={22} color={colors.primary} />
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Manage Users</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('AdminProducts')} activeOpacity={0.7}>
            <Ionicons name="cube-outline" size={22} color={colors.primary} />
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Manage Products</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('AdminOrders')} activeOpacity={0.7}>
            <Ionicons name="clipboard-outline" size={22} color={colors.primary} />
            <Text style={[styles.actionBtnText, { color: colors.text }]}>View Orders</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('RefundRequests')} activeOpacity={0.7}>
            <Ionicons name="cash-back-outline" size={22} color={SEMANTIC.danger} />
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Refunds</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.sectionHeader, { marginTop: SPACING.lg }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Orders</Text>
          <TouchableOpacity onPress={() => navigation.navigate('AdminOrders')}>
            <Text style={[styles.seeAll, { color: colors.primary }]}>See All</Text>
          </TouchableOpacity>
        </View>

        {recentOrders.map(order => (
          <TouchableOpacity key={order.id} style={[styles.orderCard, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => navigation.navigate('AdminOrders')} activeOpacity={0.7}>
            <View style={styles.orderCardHeader}>
              <Text style={[styles.orderIdText, { color: colors.text }]}>#{order.id.slice(-6)}</Text>
              <StatusBadge status={order.status} />
            </View>
            <Text style={[styles.orderCustomer, { color: colors.textSecondary }]}>{order.customerName}</Text>
            <View style={styles.orderCardfooter}>
              <Text style={[styles.orderTotal, { color: colors.text }]}>{formatPrice(order.total)}</Text>
              <Text style={[styles.orderDate, { color: colors.textSecondary }]}>{order.date}</Text>
            </View>
          </TouchableOpacity>
        ))}

        <View style={styles.bottomSpacing} />
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    statGrid: { gap: SPACING.md },
    sectionLabel: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.sm, marginTop: SPACING.sm },
    statCardWrapper: { borderRadius: RADIUS.lg, borderWidth: StyleSheet.hairlineWidth, ...shadow(1) },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md, marginTop: SPACING.lg },
    sectionTitle: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold },
    quickActions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginBottom: SPACING.md },
    actionBtn: { width: '48%', padding: SPACING.lg, borderRadius: RADIUS.lg, borderWidth: 1, alignItems: 'center', gap: SPACING.xs },
    actionBtnText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    orderCard: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md, ...shadow(1) },
    orderCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.xs },
    orderIdText: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.semibold },
    orderCustomer: { fontSize: FONT_SIZE.md, marginBottom: SPACING.xs },
    seeAll: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    orderCardfooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    orderTotal: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    orderDate: { fontSize: FONT_SIZE.sm },
    bottomSpacing: { height: SPACING.xl },
  });

export default AdminDashboardScreen;