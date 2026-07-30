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
import { DUMMY_ANALYTICS, DUMMY_ORDERS } from '../../../utils/sellerData';
import { formatPrice } from '../../../utils/format';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerAnalytics'>;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const SellerAnalyticsScreen = ({}: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'year'>('month');

  const analytics = DUMMY_ANALYTICS;
  const maxRevenue = Math.max(...analytics.monthlyRevenue.map(m => m.revenue));

  const periodStats = {
    week: { revenue: 3200, orders: 42, customers: 18, products: 3 },
    month: { revenue: 18789, orders: 156, customers: 89, products: 12 },
    year: { revenue: 145200, orders: 1240, customers: 560, products: 24 },
  };

  const currentStats = periodStats[selectedPeriod];

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    DUMMY_ORDERS.forEach(o => {
      counts[o.status] = (counts[o.status] || 0) + 1;
    });
    return counts;
  }, []);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Analytics" />
      <ModalScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.periodRow}>
          {(['week', 'month', 'year'] as const).map(period => (
            <TouchableOpacity
              key={period}
              style={[
                styles.periodChip,
                { borderColor: colors.border },
                selectedPeriod === period && { backgroundColor: colors.primary },
              ]}
              onPress={() => setSelectedPeriod(period)}
            >
              <Text
                style={[
                  styles.periodChipText,
                  {
                    color: selectedPeriod === period ? colors.primaryText : colors.textSecondary,
                  },
                ]}
              >
                {period.charAt(0).toUpperCase() + period.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.statRow}>
          <StatCard
            title="Revenue"
            value={formatPrice(currentStats.revenue)}
            subtitle={`${currentStats.orders} orders`}
            icon="cash-outline"
            iconBgColor="#E8F5E9"
            trend="up"
            trendValue="+12.5%"
          />
          <StatCard
            title="Orders"
            value={String(currentStats.orders)}
            subtitle={`${currentStats.customers} customers`}
            icon="cart-outline"
            iconBgColor="#E3F2FD"
            trend="up"
            trendValue="+8.2%"
          />
        </View>

        <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>Monthly Revenue</Text>
          <View style={styles.barChart}>
            {analytics.monthlyRevenue.map((item, idx) => {
              const height = (item.revenue / maxRevenue) * 120;
              const isLast = idx === analytics.monthlyRevenue.length - 1;
              return (
                <View key={idx} style={styles.barContainer}>
                  <View style={[styles.bar, { height, backgroundColor: isLast ? colors.primary : colors.border }]} />
                  <Text style={[styles.barLabel, { color: colors.textSecondary }]}>{item.month}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>Top Products</Text>
          {analytics.topProducts.map((product, idx) => (
            <View key={product.name} style={styles.topProductRow}>
              <Text style={[styles.topProductRank, { color: colors.textSecondary }]}>#{idx + 1}</Text>
              <View style={styles.topProductInfo}>
                <Text style={[styles.topProductName, { color: colors.text }]}>{product.name}</Text>
                <Text style={[styles.topProductSold, { color: colors.textSecondary }]}>
                  {product.sold} sold
                </Text>
              </View>
              <Text style={[styles.topProductRevenue, { color: colors.primary }]}>
                {formatPrice(product.revenue)}
              </Text>
            </View>
          ))}
        </View>

        <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>Order Status Breakdown</Text>
          {Object.entries(statusCounts).map(([status, count]) => (
            <View key={status} style={styles.statusBreakdownRow}>
              <View style={styles.statusBreakdownLeft}>
                <View style={[styles.statusDot, { backgroundColor: getStatusColor(status) }]} />
                <Text style={[styles.statusName, { color: colors.text }]}>{status}</Text>
              </View>
              <Text style={[styles.statusCount, { color: colors.textSecondary }]}>{count} orders</Text>
            </View>
          ))}
        </View>

        <View style={styles.bottomSpacing} />
      </ModalScrollView>
    </SafeAreaView>
  );
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'Order Placed': return '#3B82F6';
    case 'Confirmed': return '#8B5CF6';
    case 'Processing': return '#F59E0B';
    case 'Packed': return '#0EA5E9';
    case 'Shipped': return '#16A34A';
    case 'Delivered': return '#16A34A';
    case 'Cancelled': return '#EF4444';
    default: return '#6B7280';
  }
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    periodRow: {
      flexDirection: 'row',
      marginBottom: SPACING.lg,
      gap: SPACING.sm,
    },
    periodChip: {
      paddingHorizontal: SPACING.lg,
      paddingVertical: SPACING.sm,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
    },
    periodChipText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    statRow: {
      flexDirection: 'row',
      gap: SPACING.md,
      marginBottom: SPACING.lg,
    },
    chartCard: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: SPACING.lg,
      marginBottom: SPACING.md,
      ...shadow(1),
    },
    chartTitle: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.md,
    },
    barChart: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      height: 140,
      gap: SPACING.xs,
    },
    barContainer: {
      flex: 1,
      alignItems: 'center',
      gap: SPACING.xxs,
    },
    bar: {
      width: '100%',
      borderRadius: RADIUS.xs,
      minHeight: 4,
    },
    barLabel: {
      fontSize: FONT_SIZE.xs,
      fontWeight: FONT_WEIGHT.medium,
    },
    topProductRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: SPACING.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    topProductRank: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
      width: 30,
    },
    topProductInfo: {
      flex: 1,
      marginLeft: SPACING.sm,
    },
    topProductName: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    topProductSold: {
      fontSize: FONT_SIZE.sm,
      marginTop: SPACING.xxs,
    },
    topProductRevenue: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
    },
    statusBreakdownRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: SPACING.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    statusBreakdownLeft: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      marginRight: SPACING.sm,
    },
    statusName: {
      fontSize: FONT_SIZE.md,
    },
    statusCount: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    bottomSpacing: { height: SPACING.xl },
  });

export default SellerAnalyticsScreen;