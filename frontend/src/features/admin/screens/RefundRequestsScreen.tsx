import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import StatusBadge from '../../../components/common/StatusBadge';
import Button from '../../../components/buttons/Button';
import { adminApi, AdminRefundData } from '../../../features/admin/api/adminApi';
import { showToast } from '../../../utils/toast';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';
import { formatPrice } from '../../../utils/format';

type Props = NativeStackScreenProps<AdminStackParamList, 'RefundRequests'>;

const STATUS_BADGE_MAP: Record<string, string> = { pending: 'Processing', approved: 'Delivered', rejected: 'Cancelled' };

const ItemSpacer = () => <View style={itemSpacerStyles.spacer} />;

const itemSpacerStyles = StyleSheet.create({
  spacer: { height: SPACING.sm },
});

const RefundRequestsScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [refunds, setRefunds] = useState<AdminRefundData[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  const fetchRefunds = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getRefundRequests({ status: filter === 'all' ? undefined : filter });
      setRefunds(res.data.refunds);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchRefunds();
  }, [fetchRefunds]);

  const handleApprove = async (id: string) => {
    try {
      await adminApi.updateRefundRequest(id, 'approve');
      showToast.success('Refund approved');
      fetchRefunds();
    } catch { showToast.error('Failed to approve refund'); }
  };

  const handleReject = async (id: string) => {
    try {
      await adminApi.updateRefundRequest(id, 'reject');
      showToast.success('Refund rejected');
      fetchRefunds();
    } catch { showToast.error('Failed to reject refund'); }
  };

  const renderItem = ({ item }: { item: AdminRefundData }) => (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.cardHeader}>
        <View>
          <Text style={[styles.refundId, { color: colors.text }]}>Refund {item._id.slice(-4)}</Text>
          <Text style={[styles.customerName, { color: colors.text }]}>{item.customerName}</Text>
        </View>
        <StatusBadge status={STATUS_BADGE_MAP[item.status] ?? item.status} />
      </View>
      <View style={styles.cardBody}>
        <Text style={[styles.detail, { color: colors.textSecondary }]}>Order: {item.orderId}</Text>
        <Text style={[styles.detail, { color: colors.textSecondary }]}>Reason: {item.reason}</Text>
        <Text style={[styles.amount, { color: colors.primary }]}>Amount: {formatPrice(item.amount)}</Text>
      </View>
      {item.status === 'pending' && (
        <View style={styles.actions}>
          <Button title="Approve" onPress={() => handleApprove(item._id)} variant="primary" />
          <Button title="Reject" onPress={() => handleReject(item._id)} variant="secondary" />
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Refund Requests" />
      <ModalScrollView contentContainerStyle={styles.content}>
        <View style={styles.filterRow}>
          {(['all', 'pending', 'approved', 'rejected'] as const).map(f => (
            <TouchableOpacity key={f} onPress={() => setFilter(f)} activeOpacity={0.5}>
              <Text style={[styles.filterBtn, { color: filter === f ? colors.primary : colors.textSecondary }, filter === f && { fontWeight: FONT_WEIGHT.bold }]}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
        ) : (
          <FlatList data={refunds} keyExtractor={item => item._id} renderItem={renderItem} scrollEnabled={false} ItemSeparatorComponent={ItemSpacer} />
        )}
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    filterRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md },
    filterBtn: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, borderRadius: RADIUS.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
    card: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.sm, ...shadow(1) },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: SPACING.sm },
    refundId: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    customerName: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs },
    cardBody: { marginBottom: SPACING.sm },
    detail: { fontSize: FONT_SIZE.md, marginBottom: SPACING.xs },
    amount: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    actions: { flexDirection: 'row', gap: SPACING.sm },
  });

export default RefundRequestsScreen;
