import React, { useState, useCallback, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, ScrollView, LayoutChangeEvent } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import StatCard from '../../../components/cards/StatCard';
import AnimatedBarChart from '../../../components/charts/AnimatedBarChart';
import LineChart from '../../../components/charts/LineChart';
import PieChart from '../../../components/charts/PieChart';
import PeriodFilter, { PeriodFilterValue } from '../../../components/forms/PeriodFilter';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { adminApi, AdminAnalyticsData } from '../api/adminApi';
import { formatPrice } from '../../../utils/format';
import { logger } from '../../../utils/logger';
import { mapOrderStatus } from '../../../utils/orderStatus';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminAnalytics'>;

type SectionKey = 'revenue' | 'orders' | 'users' | 'products' | 'refunds';

const AdminAnalyticsScreen = ({ route, navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<PeriodFilterValue>({ mode: 'period', period: 'month' });

  const scrollRef = useRef<ScrollView>(null);
  const sectionOffsets = useRef<Partial<Record<SectionKey, number>>>({});
  const pendingScrollTo = useRef<string | undefined>(route.params?.scrollTo);

  const fetchAnalytics = useCallback(async () => {
    try {
      const params =
        period.mode === 'custom'
          ? { startDate: period.startDate, endDate: period.endDate }
          : { period: period.period };
      const res = await adminApi.getAnalytics(params);
      setAnalytics(res.data);
    } catch (e) {
      logger.error('AdminAnalyticsScreen: fetchAnalytics error', e);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useFocusEffect(
    useCallback(() => {
      fetchAnalytics();
    }, [fetchAnalytics]),
  );

  // A push from the dashboard cards always carries a fresh `scrollTo` param
  // even if it's the same section as last time (React Navigation won't
  // re-fire a `useEffect` keyed on an unchanged param), so this reads
  // directly off `route.params` on every navigation event instead.
  useEffect(() => {
    pendingScrollTo.current = route.params?.scrollTo;
  }, [route.params?.scrollTo]);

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

  // Every StatCard value below is scoped to the selected period, so the
  // subtitle must say so instead of the old hardcoded "All time"/"Registered"
  // labels, which would otherwise contradict data that now moves with the
  // Week/Month/Year/Custom filter.
  const periodSubtitle =
    period.mode === 'custom'
      ? 'Custom range'
      : period.period === 'week'
        ? 'This week'
        : period.period === 'year'
          ? 'This year'
          : 'This month';

  const orderStatusData = analytics.orderStatusDistribution.map((s) => ({
    label: mapOrderStatus(s.status),
    value: s.count,
  }));
  const categoryData = analytics.categoryPerformance.map((c) => ({ label: c.category, value: c.revenue }));
  const refundByCategoryData = analytics.refundAnalytics.byCategory.map((r) => ({
    label: r.category,
    value: r.count,
  }));
  const customerActivityData = [
    { label: 'New', value: analytics.customerActivity.newCustomers },
    { label: 'Returning', value: analytics.customerActivity.returningCustomers },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Analytics" />
      <ModalScrollView
        ref={scrollRef as any}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <PeriodFilter value={period} onChange={setPeriod} />

        <View onLayout={registerSection('revenue')}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Revenue</Text>
          <View style={styles.statRow}>
            <View style={styles.statCardWrapper}>
              <StatCard title="Total Revenue" value={formatPrice(analytics.totalRevenue)} subtitle={periodSubtitle} icon="cash-outline" iconBgColor="#E8F5E9" />
            </View>
            <View style={styles.statCardWrapper}>
              <StatCard title="Avg Order Value" value={formatPrice(analytics.avgOrderValue)} subtitle="Per order" icon="calculator-outline" iconBgColor="#EDE9FE" />
            </View>
          </View>
          <View style={[styles.chartContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.chartLabel, { color: colors.textSecondary }]}>{analytics.revenueChartLabel}</Text>
            <LineChart
              data={analytics.monthlyRevenue.map((d) => ({ label: d.month, value: d.revenue }))}
              formatValue={formatPrice}
              emptyLabel="No revenue in this period."
            />
          </View>
        </View>

        <View onLayout={registerSection('orders')}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Orders</Text>
          <View style={styles.statCardWrapper}>
            <StatCard
              title="Total Orders"
              value={String(analytics.totalOrders)}
              subtitle={periodSubtitle}
              icon="cart-outline"
              iconBgColor="#E3F2FD"
              onPress={() => navigation.navigate('AdminOrders')}
            />
          </View>
          <View style={[styles.chartContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.chartLabel, { color: colors.textSecondary }]}>{analytics.ordersChartLabel}</Text>
            <AnimatedBarChart
              data={analytics.ordersChart.map((d) => ({ label: d.month, value: d.orders }))}
              emptyLabel="No orders in this period."
            />
          </View>
          <Text style={[styles.subsectionTitle, { color: colors.text }]}>Order Status Distribution</Text>
          <View style={[styles.chartContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <PieChart data={orderStatusData} centerLabel="Orders" emptyLabel="No orders yet." />
          </View>
        </View>

        <View onLayout={registerSection('users')}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Users</Text>
          <View style={styles.statRow}>
            <View style={styles.statCardWrapper}>
              <StatCard
                title="Total Users"
                value={String(analytics.totalUsers)}
                subtitle={periodSubtitle}
                icon="people-outline"
                iconBgColor="#FFF3E0"
                onPress={() => navigation.navigate('Users')}
              />
            </View>
          </View>
          <Text style={[styles.subsectionTitle, { color: colors.text }]}>Customer Activity</Text>
          <View style={[styles.chartContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <PieChart data={customerActivityData} donut={false} centerLabel="Customers" emptyLabel="No customer activity yet." />
          </View>
        </View>

        <View onLayout={registerSection('products')}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Products</Text>
          <Text style={[styles.subsectionTitle, { color: colors.text }]}>Revenue by Category</Text>
          <View style={[styles.chartContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <PieChart data={categoryData} formatValue={formatPrice} centerLabel="Revenue" emptyLabel="No category sales yet." />
          </View>
          <Text style={[styles.subsectionTitle, { color: colors.text }]}>Top Products</Text>
          <View style={[styles.chartContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <AnimatedBarChart
              data={analytics.topProducts.map((p) => ({ label: p.name, value: p.sold }))}
              emptyLabel="No product sales yet."
            />
          </View>
          {analytics.bottomProducts.length > 0 && (
            <>
              <Text style={[styles.subsectionTitle, { color: colors.text }]}>Lowest Performing Products</Text>
              <View style={[styles.chartContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <AnimatedBarChart
                  data={analytics.bottomProducts.map((p) => ({ label: p.name, value: p.sold }))}
                  barColor={colors.textSecondary}
                  emptyLabel="No product sales yet."
                />
              </View>
            </>
          )}
        </View>

        <View onLayout={registerSection('refunds')}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Refunds</Text>
          <View style={styles.statRow}>
            <View style={styles.statCardWrapper}>
              <StatCard
                title="Refund Rate"
                value={`${analytics.refundAnalytics.refundRate.toFixed(1)}%`}
                subtitle={`${analytics.refundAnalytics.refundedCount} of ${analytics.refundAnalytics.totalOrders} orders`}
                icon="cash-back-outline"
                iconBgColor="#FDECEA"
                onPress={() => navigation.navigate('RefundRequests')}
              />
            </View>
          </View>
          {refundByCategoryData.length > 0 && (
            <View style={[styles.chartContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <PieChart data={refundByCategoryData} centerLabel="Refunds" emptyLabel="No refunds in this period." />
            </View>
          )}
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
    statRow: { flexDirection: 'row', gap: SPACING.md },
    statCardWrapper: { flex: 1, marginBottom: SPACING.md },
    sectionTitle: { fontSize: FONT_SIZE['2xl'], fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.md, marginTop: SPACING.xl },
    subsectionTitle: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.sm, marginTop: SPACING.sm },
    chartLabel: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.medium, marginBottom: SPACING.md },
    chartContainer: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md },
    bottomSpacing: { height: SPACING.xl },
  });

export default AdminAnalyticsScreen;
