import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import StatCard from '../../../components/cards/StatCard';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import { DUMMY_DAILY_REVENUE, DUMMY_CATEGORY_REVENUE, DUMMY_ADMIN_ORDERS, DUMMY_ADMIN_USERS } from '../../../utils/adminData';
import { formatPrice } from '../../../utils/format';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminAnalytics'>;

const AdminAnalyticsScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const totalRevenue = DUMMY_ADMIN_ORDERS.filter(o => o.status !== 'Cancelled').reduce((sum, o) => sum + o.total, 0);
  const totalOrders = DUMMY_ADMIN_ORDERS.length;
  const totalUsers = DUMMY_ADMIN_USERS.length;
  const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  const maxRevenue = Math.max(...DUMMY_DAILY_REVENUE.map(d => d.revenue));

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Analytics" />
      <ModalScrollView contentContainerStyle={styles.content}>
        <View style={styles.statGrid}>
          <StatCard title="Total Revenue" value={formatPrice(totalRevenue)} subtitle="All time" icon="cash-outline" iconBgColor="#E8F5E9" trend="up" trendValue="+18.2%" />
          <StatCard title="Total Orders" value={String(totalOrders)} subtitle="All time" icon="cart-outline" iconBgColor="#E3F2FD" trend="up" trendValue="+12.5%" />
          <StatCard title="Total Users" value={String(totalUsers)} subtitle="Registered" icon="people-outline" iconBgColor="#FFF3E0" trend="up" trendValue="+8.7%" />
          <StatCard title="Avg Order Value" value={formatPrice(avgOrderValue)} subtitle="Per order" icon="calculator-outline" iconBgColor="#EDE9FE" trend="neutral" trendValue="0%" />
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Daily Revenue</Text>
        <View style={[styles.chartContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.chart}>
            {DUMMY_DAILY_REVENUE.map((day, i) => {
              const heightPct = (day.revenue / maxRevenue) * 100;
              return (
                <View key={i} style={styles.barWrapper}>
                  <View style={[styles.bar, { height: heightPct, backgroundColor: colors.primary }]} />
                  <Text style={[styles.barLabel, { color: colors.textSecondary }]}>{day.date.slice(0, 3)}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text, marginTop: SPACING.lg }]}>Revenue by Category</Text>
        {DUMMY_CATEGORY_REVENUE.map((cat, i) => (
          <View key={i} style={[styles.categoryRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.catRowLeft}>
              <View style={[styles.catBarBg, { backgroundColor: colors.border }]}>
                <View style={[styles.catBarFill, { width: ((cat.revenue / maxRevenue) * 100) as any, backgroundColor: colors.primary }]} />
              </View>
            </View>
            <View style={styles.catRowRight}>
              <Text style={[styles.catName, { color: colors.text }]}>{cat.category}</Text>
              <Text style={[styles.catValue, { color: colors.textSecondary }]}>{formatPrice(cat.revenue)}</Text>
            </View>
          </View>
        ))}

        <View style={styles.bottomSpacing} />
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    statGrid: { gap: SPACING.md },
    sectionTitle: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.md },
    chartContainer: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md },
    chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', height: 120, gap: SPACING.xs },
    barWrapper: { alignItems: 'center', flex: 1 },
    bar: { width: 24, borderTopLeftRadius: RADIUS.xs, borderTopRightRadius: RADIUS.xs },
    barLabel: { fontSize: FONT_SIZE.xs, marginTop: SPACING.xs },
    categoryRow: { flexDirection: 'row', alignItems: 'center', padding: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, marginBottom: SPACING.sm },
    catRowLeft: { flex: 1 },
    catBarBg: { height: 8, borderRadius: RADIUS.pill, overflow: 'hidden' },
    catBarFill: { height: '100%', borderRadius: RADIUS.pill },
    catRowRight: { marginLeft: SPACING.md, alignItems: 'flex-end' },
    catName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    catValue: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    bottomSpacing: { height: SPACING.xl },
  });

export default AdminAnalyticsScreen;