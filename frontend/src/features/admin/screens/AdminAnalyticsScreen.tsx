import React, { useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import StatCard from '../../../components/cards/StatCard';
import AnimatedBarChart from '../../../components/charts/AnimatedBarChart';
import AnimatedProgressList from '../../../components/charts/AnimatedProgressList';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { adminApi, AdminAnalyticsData } from '../api/adminApi';
import { formatPrice } from '../../../utils/format';
import { logger } from '../../../utils/logger';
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
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = useCallback(async () => {
    try {
      const res = await adminApi.getAnalytics();
      setAnalytics(res.data);
    } catch (e) {
      logger.error('AdminAnalyticsScreen: fetchAnalytics error', e);
    } finally {
      setLoading(false);
    }
  }, []);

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
        <FlatList
          data={[
            { title: 'Total Revenue', value: formatPrice(analytics.totalRevenue), subtitle: 'All time', icon: 'cash-outline', iconBgColor: '#E8F5E9' },
            { title: 'Total Orders', value: String(analytics.totalOrders), subtitle: 'All time', icon: 'cart-outline', iconBgColor: '#E3F2FD' },
            { title: 'Total Users', value: String(analytics.totalUsers), subtitle: 'Registered', icon: 'people-outline', iconBgColor: '#FFF3E0' },
            { title: 'Avg Order Value', value: formatPrice(analytics.avgOrderValue), subtitle: 'Per order', icon: 'calculator-outline', iconBgColor: '#EDE9FE' },
          ]}
          keyExtractor={(_, i) => String(i)}
          numColumns={2}
          key={2}
          scrollEnabled={false}
          contentContainerStyle={styles.statGrid}
          renderItem={({ item }) => (
            <View style={[styles.statCardWrapper, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <StatCard title={item.title} value={item.value} subtitle={item.subtitle} icon={item.icon} iconBgColor={item.iconBgColor} />
            </View>
          )}
        />

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Daily Revenue</Text>
        <View style={[styles.chartContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <AnimatedBarChart
            data={analytics.dailyRevenue.map(d => ({ label: d.date.slice(0, 3), value: d.revenue }))}
            formatValue={formatPrice}
            emptyLabel="No revenue yet."
          />
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text, marginTop: SPACING.lg }]}>Revenue by Category</Text>
        <AnimatedProgressList
          data={analytics.categoryRevenue.map(c => ({ label: c.category, value: c.revenue }))}
          formatValue={formatPrice}
          emptyLabel="No sales yet."
        />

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
    statCardWrapper: {
      flex: 1,
      minWidth: '48%',
      borderRadius: RADIUS.lg,
      borderWidth: StyleSheet.hairlineWidth,
    },
    sectionTitle: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.md, marginTop: SPACING.lg },
    chartContainer: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md },
    bottomSpacing: { height: SPACING.xl },
  });

export default AdminAnalyticsScreen;
