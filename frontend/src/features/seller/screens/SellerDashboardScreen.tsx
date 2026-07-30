import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import StatCard from '../../../components/cards/StatCard';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import Button from '../../../components/buttons/Button';
import { DUMMY_ORDERS, DUMMY_PRODUCTS, DUMMY_ANALYTICS } from '../../../utils/sellerData';
import { formatPrice } from '../../../utils/format';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerDashboard'>;

const SellerDashboardScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const totalRevenue = useMemo(
    () => DUMMY_ORDERS.filter(o => o.status !== 'Cancelled').reduce((sum, o) => sum + o.total, 0),
    [],
  );
  const totalOrders = DUMMY_ORDERS.length;
  const activeOrders = DUMMY_ORDERS.filter(
    o => !['Delivered', 'Received', 'Cancelled'].includes(o.status),
  ).length;
  const totalCustomers = DUMMY_ANALYTICS.totalCustomers;

  const recentOrders = DUMMY_ORDERS.slice(0, 5);

  const statCards = [
    {
      title: 'Total Revenue',
      value: formatPrice(totalRevenue),
      subtitle: 'All time',
      icon: 'cash-outline',
      iconBgColor: '#E8F5E9',
      trend: 'up' as const,
      trendValue: '+12.5%',
    },
    {
      title: 'Total Orders',
      value: String(totalOrders),
      subtitle: `${activeOrders} active`,
      icon: 'cart-outline',
      iconBgColor: '#E3F2FD',
      trend: 'up' as const,
      trendValue: '+8.2%',
    },
    {
      title: 'Products',
      value: String(DUMMY_PRODUCTS.length),
      subtitle: 'Listed',
      icon: 'cube-outline',
      iconBgColor: '#F3E5F5',
      trend: 'neutral' as const,
      trendValue: '0%',
    },
    {
      title: 'Customers',
      value: String(totalCustomers),
      subtitle: 'Total',
      icon: 'people-outline',
      iconBgColor: '#FFF3E0',
      trend: 'up' as const,
      trendValue: '+15.3%',
    },
  ];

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
      <ScreenHeader title="Seller Dashboard" />
      <ModalScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <FlatList
          data={statCards}
          keyExtractor={(_, i) => String(i)}
          numColumns={2}
          key={2}
          scrollEnabled={false}
          contentContainerStyle={styles.statGrid}
          renderItem={({ item }) => (
            <View style={[styles.statCardWrapper, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <StatCard
                title={item.title}
                value={item.value}
                subtitle={item.subtitle}
                icon={item.icon}
                iconBgColor={item.iconBgColor}
                trend={item.trend}
                trendValue={item.trendValue}
              />
            </View>
          )}
        />

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Orders</Text>
          <TouchableOpacity onPress={() => navigation.navigate('SellerOrderList')}>
            <Text style={[styles.seeAll, { color: colors.primary }]}>See All</Text>
          </TouchableOpacity>
        </View>

        {recentOrders.map(order => (
          <TouchableOpacity
            key={order.id}
            style={[styles.orderCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => navigation.navigate('SellerOrderDetails', { orderId: order.id })}
            activeOpacity={0.7}
          >
            <View style={styles.orderCardHeader}>
              <Text style={[styles.orderIdText, { color: colors.text }]}>
                #{order.id.slice(-6)}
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
                {order.date}
              </Text>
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
    statCardWrapper: {
      flex: 1,
      minWidth: '48%',
      borderRadius: RADIUS.lg,
      borderWidth: StyleSheet.hairlineWidth,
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