import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import Button from '../../../components/buttons/Button';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ListRowSkeleton from '../../../components/skeletons/ListRowSkeleton';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import { sellerApi, SellerEarningItem } from '../../../features/seller/api/sellerApi';
import { formatPrice } from '../../../utils/format';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerEarnings'>;

const SellerEarningsScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [filter, setFilter] = useState<'all' | 'paid' | 'pending' | 'withdrawn'>('all');
  const [earnings, setEarnings] = useState<SellerEarningItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [summary, setSummary] = useState({ totalPaid: 0, totalPending: 0, totalHeld: 0, totalWithdrawn: 0, availableBalance: 0 });
  const [loading, setLoading] = useState(true);

  const fetchEarnings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await sellerApi.getEarnings({ page: 1, status: filter === 'all' ? undefined : filter });
      setEarnings(res.data.earnings);
      setSummary(res.data.summary);
      setTotal(res.data.pagination.total);
      setPage(1);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchEarnings();
  }, [fetchEarnings]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchEarnings();
    }, [fetchEarnings]),
  );

  const loadMore = useCallback(async () => {
    if (loadingMore || earnings.length >= total) return;
    setLoadingMore(true);
    try {
      const next = page + 1;
      const res = await sellerApi.getEarnings({ page: next, status: filter === 'all' ? undefined : filter });
      setEarnings(prev => [...prev, ...res.data.earnings]);
      setTotal(res.data.pagination.total);
      setPage(next);
    } catch {
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, earnings.length, total, page, filter]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Earnings" />
      <ModalScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.statsRow}>
          <View style={[styles.miniStatCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.miniStatLabel, { color: colors.textSecondary }]}>Total Paid</Text>
            <Text style={[styles.miniStatValue, { color: SEMANTIC.success }]}>{formatPrice(summary.totalPaid)}</Text>
          </View>
          <View style={[styles.miniStatCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.miniStatLabel, { color: colors.textSecondary }]}>Pending</Text>
            <Text style={[styles.miniStatValue, { color: SEMANTIC.warning }]}>{formatPrice(summary.totalPending)}</Text>
          </View>
          <View style={[styles.miniStatCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.miniStatLabel, { color: colors.textSecondary }]}>Withdrawn</Text>
            <Text style={[styles.miniStatValue, { color: colors.primary }]}>{formatPrice(summary.totalWithdrawn)}</Text>
          </View>
        </View>

        {summary.totalHeld > 0 ? (
          <View style={[styles.heldNotice, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.heldText, { color: colors.textSecondary }]}>
              {formatPrice(summary.totalHeld)} is still inside its refund window and isn't withdrawable yet.
            </Text>
          </View>
        ) : null}

        <View style={styles.withdrawRow}>
          <View>
            <Text style={[styles.availableLabel, { color: colors.textSecondary }]}>Available Balance</Text>
            <Text style={[styles.availableValue, { color: colors.text }]}>{formatPrice(summary.availableBalance)}</Text>
          </View>
          <Button
            title="Withdraw"
            onPress={() => navigation.navigate('Withdraw')}
            disabled={summary.availableBalance <= 0}
            style={styles.withdrawBtn}
            fullWidth={false}
          />
        </View>

        <FlatList
          data={['all', 'paid', 'pending', 'withdrawn']}
          horizontal
          keyExtractor={item => item}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          renderItem={({ item }) => (
            <TouchableOpacity style={[styles.filterChip, { borderColor: colors.border }, filter === item && { backgroundColor: colors.primary }]} onPress={() => setFilter(item as any)} activeOpacity={0.7}>
              <Text style={[styles.filterChipText, { color: filter === item ? colors.primaryText : colors.textSecondary }]}>{item.charAt(0).toUpperCase() + item.slice(1)}</Text>
            </TouchableOpacity>
          )}
        />

        {loading ? (
          <ListRowSkeleton count={5} />
        ) : earnings.length === 0 ? (
          <View style={styles.emptyState}><Text style={{ color: colors.textSecondary }}>No earnings found</Text></View>
        ) : (
          <>
            {earnings.map(earning => (
              <View key={earning._id} style={[styles.earningCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.earningHeader}>
                  <View>
                    <Text style={[styles.earningOrderId, { color: colors.text }]}>Order #{earning.orderNumber?.slice(-6) || earning._id.slice(-6)}</Text>
                    <Text style={[styles.earningDate, { color: colors.textSecondary }]}>{new Date(earning.date).toLocaleDateString()}</Text>
                  </View>
                  {/* Deliberately not a StatusBadge pill here: this reflects this
                      order's delivery state, not a withdrawal-request status —
                      rendering it as a colored pill (like the Paid/Pending/
                      Approved/Rejected withdrawal-status pills used elsewhere)
                      would make the two easy to mistake for one another. */}
                  <View style={styles.deliveryStatusRow}>
                    <View
                      style={[
                        styles.deliveryStatusDot,
                        { backgroundColor: earning.deliveryStatus === 'delivered' ? SEMANTIC.success : colors.textSecondary },
                      ]}
                    />
                    <Text
                      style={[
                        styles.deliveryStatusText,
                        { color: earning.deliveryStatus === 'delivered' ? SEMANTIC.success : colors.textSecondary },
                      ]}
                    >
                      {earning.deliveryStatus === 'delivered' ? 'Order Delivered' : 'Awaiting Delivery'}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.earningAmount, { color: colors.primary }]}>{formatPrice(earning.amount)}</Text>
              </View>
            ))}
            {earnings.length < total && (
              <TouchableOpacity
                style={[styles.loadMoreBtn, { borderColor: colors.border }]}
                onPress={loadMore}
                disabled={loadingMore}
                activeOpacity={0.7}
              >
                {loadingMore ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Text style={[styles.loadMoreText, { color: colors.primary }]}>
                    Load More ({earnings.length} of {total})
                  </Text>
                )}
              </TouchableOpacity>
            )}
          </>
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
    statsRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.lg },
    miniStatCard: { flex: 1, borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.md, alignItems: 'center' },
    miniStatLabel: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.medium },
    miniStatValue: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.xs },
    heldNotice: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.sm, marginBottom: SPACING.lg },
    heldText: { fontSize: FONT_SIZE.sm, lineHeight: 18 },
    withdrawRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.lg },
    availableLabel: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.medium },
    availableValue: { fontSize: FONT_SIZE['2xl'], fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.xxs },
    withdrawBtn: { paddingHorizontal: SPACING.xl },
    filterRow: { gap: SPACING.sm, paddingBottom: SPACING.sm },
    filterChip: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.xs, borderRadius: RADIUS.pill, borderWidth: 1 },
    filterChipText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: SPACING.xl },
    earningCard: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md, ...shadow(1) },
    earningHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: SPACING.xs },
    earningOrderId: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    earningDate: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    deliveryStatusRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xxs, marginTop: SPACING.xxs },
    deliveryStatusDot: { width: 6, height: 6, borderRadius: RADIUS.pill },
    deliveryStatusText: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.medium },
    earningAmount: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    bottomSpacing: { height: SPACING.xl },
    loadMoreBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderRadius: RADIUS.md,
      paddingVertical: SPACING.md,
      marginTop: SPACING.xs,
    },
    loadMoreText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
  });

export default SellerEarningsScreen;
