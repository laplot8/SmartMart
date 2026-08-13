import React, { useState, useCallback, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, ScrollView, LayoutChangeEvent } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import StatCard from '../../../components/cards/StatCard';
import AnimatedBarChart from '../../../components/charts/AnimatedBarChart';
import LineChart from '../../../components/charts/LineChart';
import PieChart from '../../../components/charts/PieChart';
import PeriodFilter, { PeriodFilterValue } from '../../../components/forms/PeriodFilter';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { sellerApi, SellerAnalyticsData, mapOrderStatus } from '../../../features/seller/api/sellerApi';
import { formatPrice } from '../../../utils/format';
import { logger } from '../../../utils/logger';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerAnalytics'>;

type SectionKey = 'revenue' | 'orders' | 'products' | 'customers';

// A brand-new seller has nothing meaningful to show in a "Year" view — the
// chip only appears once there's actually a year's worth of history to look
// back on: 6 months into the account, or as soon as the calendar has rolled
// over into a new year since signup (whichever comes first).
const isYearFilterEligible = (createdAt: string | undefined): boolean => {
  if (!createdAt) return true;
  const created = new Date(createdAt);
  if (isNaN(created.getTime())) return true;
  const now = new Date();
  const monthsSinceCreation =
    (now.getFullYear() - created.getFullYear()) * 12 + (now.getMonth() - created.getMonth());
  const crossedIntoNewYear = now.getFullYear() > created.getFullYear();
  return monthsSinceCreation >= 6 || crossedIntoNewYear;
};

const SellerAnalyticsScreen = ({ route, navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { user } = useAuth();
  const yearFilterEligible = isYearFilterEligible(user?.createdAt);
  const periodChips = yearFilterEligible ? (['week', 'month', 'year'] as const) : (['week', 'month'] as const);
  const [period, setPeriod] = useState<PeriodFilterValue>({ mode: 'period', period: 'month' });
  const [analytics, setAnalytics] = useState<SellerAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  const scrollRef = useRef<ScrollView>(null);
  const sectionOffsets = useRef<Partial<Record<SectionKey, number>>>({});
  const pendingScrollTo = useRef<string | undefined>(route.params?.scrollTo);

  const fetchAnalytics = useCallback(async () => {
    try {
      const params =
        period.mode === 'custom'
          ? { startDate: period.startDate, endDate: period.endDate }
          : { period: period.period };
      const res = await sellerApi.getAnalytics(params);
      setAnalytics(res.data);
    } catch (e) {
      logger.error('SellerAnalyticsScreen: fetchAnalytics error', e);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useFocusEffect(
    useCallback(() => {
      fetchAnalytics();
    }, [fetchAnalytics]),
  );

  useEffect(() => {
    pendingScrollTo.current = route.params?.scrollTo;
  }, [route.params?.scrollTo]);

  // Guard against a stale 'year' selection if eligibility is ever
  // re-evaluated (e.g. a fresh user object loads after this screen mounts).
  useEffect(() => {
    if (!yearFilterEligible && period.mode === 'period' && period.period === 'year') {
      setPeriod({ mode: 'period', period: 'month' });
    }
  }, [yearFilterEligible, period]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchAnalytics();
    }, [fetchAnalytics]),
  );

  const registerSection = (key: SectionKey) => (e: LayoutChangeEvent) => {
    sectionOffsets.current[key] = e.nativeEvent.layout.y;
    if (pendingScrollTo.current === key) {
      const y = e.nativeEvent.layout.y;
      pendingScrollTo.current = undefined;
      setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, y - SPACING.md), animated: true }), 80);
    }
  };

  if (loading && !analytics) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Analytics" />
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
      </SafeAreaView>
    );
  }
  if (!analytics) return null;

  const orderStatusData = analytics.orderStatusDistribution.map((s) => ({
    label: mapOrderStatus(s.status),
    value: s.count,
  }));
  const categoryData = analytics.categoryPerformance.map((c) => ({ label: c.category, value: c.revenue }));
  const refundByCategoryData = analytics.refundAnalytics.byCategory.map((r) => ({
    label: r.category,
    value: r.count,
  }));

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Analytics" />
      <ModalScrollView
        ref={scrollRef as any}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <PeriodFilter periods={[...periodChips]} value={period} onChange={setPeriod} />

        <View onLayout={registerSection('revenue')}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Revenue</Text>
          <View style={styles.statCardWrapper}>
            <StatCard title="Revenue" value={formatPrice(analytics.revenue)} subtitle="This period" icon="cash-outline" iconBgColor="#E8F5E9" />
          </View>
          <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.chartTitle, { color: colors.text }]}>{analytics.revenueChartLabel}</Text>
            <LineChart
              data={analytics.monthlyRevenue.map((m) => ({ label: m.month, value: m.revenue }))}
              formatValue={formatPrice}
              emptyLabel="No revenue in this period."
            />
          </View>
        </View>

        <View onLayout={registerSection('orders')}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Orders</Text>
          <View style={styles.statCardWrapper}>
            <StatCard
              title="Orders"
              value={String(analytics.orders)}
              subtitle="This period"
              icon="cart-outline"
              iconBgColor="#E3F2FD"
              onPress={() => navigation.navigate('SellerOrderList')}
            />
          </View>
          <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.chartTitle, { color: colors.text }]}>{analytics.ordersChartLabel}</Text>
            <AnimatedBarChart
              data={analytics.ordersChart.map((o) => ({ label: o.month, value: o.orders }))}
              emptyLabel="No orders in this period."
            />
          </View>
          <Text style={[styles.subsectionTitle, { color: colors.text }]}>Order Status Breakdown</Text>
          <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <PieChart data={orderStatusData} centerLabel="Orders" emptyLabel="No orders yet." />
          </View>

          {refundByCategoryData.length > 0 && (
            <>
              <Text style={[styles.subsectionTitle, { color: colors.text }]}>Refund Rate</Text>
              <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.refundRateText, { color: colors.text }]}>
                  {analytics.refundAnalytics.refundRate.toFixed(1)}% ({analytics.refundAnalytics.refundedCount} of{' '}
                  {analytics.refundAnalytics.totalOrders} orders)
                </Text>
                <PieChart data={refundByCategoryData} donut={false} emptyLabel="No refunds in this period." />
              </View>
            </>
          )}
        </View>

        <View onLayout={registerSection('products')}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Products</Text>
          <View style={styles.statCardWrapper}>
            <StatCard
              title="Products"
              value={String(analytics.products)}
              subtitle="Listed"
              icon="cube-outline"
              iconBgColor="#F3E5F5"
              onPress={() => navigation.navigate('SellerProductList')}
            />
          </View>
          {categoryData.length > 0 && (
            <>
              <Text style={[styles.subsectionTitle, { color: colors.text }]}>Revenue by Category</Text>
              <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <PieChart data={categoryData} formatValue={formatPrice} centerLabel="Revenue" emptyLabel="No category sales yet." />
              </View>
            </>
          )}

          <Text style={[styles.subsectionTitle, { color: colors.text }]}>Top Products</Text>
          <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {analytics.topProducts.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No sales yet.</Text>
            ) : (
              analytics.topProducts.map((product, idx) => (
                <View key={product.productId} style={[styles.topProductRow, { borderBottomColor: colors.border }]}>
                  <Text style={[styles.topProductRank, { color: colors.textSecondary }]}>#{idx + 1}</Text>
                  <View style={styles.topProductInfo}>
                    <Text style={[styles.topProductName, { color: colors.text }]}>{product.name}</Text>
                    <Text style={[styles.topProductSold, { color: colors.textSecondary }]}>{product.sold} sold</Text>
                  </View>
                  <Text style={[styles.topProductRevenue, { color: colors.primary }]}>{formatPrice(product.revenue)}</Text>
                </View>
              ))
            )}
          </View>

          {analytics.bottomProducts.length > 0 && (
            <>
              <Text style={[styles.subsectionTitle, { color: colors.text }]}>Lowest Performing Products</Text>
              <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                {analytics.bottomProducts.map((product) => (
                  <View key={product.productId} style={[styles.topProductRow, { borderBottomColor: colors.border }]}>
                    <View style={styles.topProductInfo}>
                      <Text style={[styles.topProductName, { color: colors.text }]}>{product.name}</Text>
                      <Text style={[styles.topProductSold, { color: colors.textSecondary }]}>{product.sold} sold</Text>
                    </View>
                    <Text style={[styles.topProductRevenue, { color: colors.textSecondary }]}>{formatPrice(product.revenue)}</Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>

        <View onLayout={registerSection('customers')}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Customers</Text>
          <View style={styles.statCardWrapper}>
            <StatCard
              title="Customers"
              value={String(analytics.customers)}
              subtitle="This period"
              icon="people-outline"
              iconBgColor="#FFF3E0"
              onPress={() => navigation.navigate('SellerCustomers')}
            />
          </View>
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
    statCardWrapper: { marginBottom: SPACING.md },
    sectionTitle: { fontSize: FONT_SIZE['2xl'], fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.md, marginTop: SPACING.xl },
    subsectionTitle: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.sm, marginTop: SPACING.sm },
    chartCard: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md },
    chartTitle: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.md },
    refundRateText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.md },
    emptyText: { fontSize: FONT_SIZE.md, textAlign: 'center' },
    topProductRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: SPACING.md,
      borderBottomWidth: 1,
    },
    topProductRank: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold, width: 30 },
    topProductInfo: { flex: 1, marginLeft: SPACING.sm },
    topProductName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    topProductSold: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    topProductRevenue: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    bottomSpacing: { height: SPACING.xl },
  });

export default SellerAnalyticsScreen;
