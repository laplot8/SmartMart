import React, { useState, useCallback, useEffect } from 'react';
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
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import AnimatedBarChart from '../../../components/charts/AnimatedBarChart';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { sellerApi, SellerAnalyticsData, mapOrderStatus } from '../../../features/seller/api/sellerApi';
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

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerAnalytics'>;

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

const SellerAnalyticsScreen = ({}: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { user } = useAuth();
  const yearFilterEligible = isYearFilterEligible(user?.createdAt);
  const periods = yearFilterEligible ? (['week', 'month', 'year'] as const) : (['week', 'month'] as const);
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'year'>('month');
  const [analytics, setAnalytics] = useState<SellerAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  // Guard against a stale 'year' selection if eligibility is ever
  // re-evaluated (e.g. a fresh user object loads after this screen mounts).
  useEffect(() => {
    if (!yearFilterEligible && selectedPeriod === 'year') setSelectedPeriod('month');
  }, [yearFilterEligible, selectedPeriod]);

  const fetchAnalytics = useCallback(async () => {
    try {
      const res = await sellerApi.getAnalytics(selectedPeriod);
      setAnalytics(res.data);
    } catch (e) {
      logger.error('SellerAnalyticsScreen: fetchAnalytics error', e);
    } finally {
      setLoading(false);
    }
  }, [selectedPeriod]);

  useFocusEffect(
    useCallback(() => {
      fetchAnalytics();
    }, [fetchAnalytics]),
  );

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchAnalytics();
    }, [fetchAnalytics]),
  );

  if (loading || !analytics) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Analytics" />
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Analytics" />
      <ModalScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.periodRow}>
          {periods.map(period => (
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

        <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.chartHeaderRow}>
            <Text style={[styles.chartTitle, styles.chartTitleInline, { color: colors.text }]}>
              {analytics.revenueChartLabel}
            </Text>
            <Text style={[styles.chartHeaderTotal, { color: colors.primary }]}>
              {formatPrice(analytics.revenue)}
            </Text>
          </View>
          <AnimatedBarChart
            data={analytics.monthlyRevenue.map(m => ({ label: m.month, value: m.revenue }))}
            formatValue={formatPrice}
            emptyLabel="No revenue yet."
          />
        </View>

        <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.chartHeaderRow}>
            <Text style={[styles.chartTitle, styles.chartTitleInline, { color: colors.text }]}>
              {analytics.ordersChartLabel}
            </Text>
            <Text style={[styles.chartHeaderTotal, { color: SEMANTIC.success }]}>
              {analytics.orders} orders
            </Text>
          </View>
          <AnimatedBarChart
            data={analytics.ordersChart.map(o => ({ label: o.month, value: o.orders }))}
            formatValue={v => String(v)}
            barColor={SEMANTIC.success}
            emptyLabel="No orders yet."
          />
        </View>

        <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>Top Products</Text>
          {analytics.topProducts.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No sales yet.</Text>
          ) : (
            analytics.topProducts.map((product, idx) => (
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
            ))
          )}
        </View>

        <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>Order Status Breakdown</Text>
          {Object.entries(analytics.statusCounts).map(([status, count]) => (
            <View key={status} style={styles.statusBreakdownRow}>
              <View style={styles.statusBreakdownLeft}>
                <View style={[styles.statusDot, { backgroundColor: getStatusColor(status) }]} />
                <Text style={[styles.statusName, { color: colors.text }]}>{mapOrderStatus(status)}</Text>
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
    chartHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.md,
    },
    chartTitleInline: {
      marginBottom: 0,
    },
    chartHeaderTotal: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
    },
    emptyText: {
      fontSize: FONT_SIZE.md,
      textAlign: 'center',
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
