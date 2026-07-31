import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import StatusBadge from '../../../components/common/StatusBadge';
import Button from '../../../components/buttons/Button';
import { adminApi, AdminCouponData } from '../../../features/admin/api/adminApi';
import { showToast } from '../../../utils/toast';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC, shadow } from '../../../app/theme/design';
import { formatPrice } from '../../../utils/format';

type Props = NativeStackScreenProps<AdminStackParamList, 'Coupons'>;

const STATUS_BADGE_MAP: Record<string, string> = { active: 'Delivered', expired: 'Cancelled', paused: 'Processing' };

const ItemSpacer = () => <View style={itemSpacerStyles.spacer} />;

const itemSpacerStyles = StyleSheet.create({
  spacer: { height: SPACING.sm },
});

const CouponsScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [coupons, setCoupons] = useState<AdminCouponData[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ code: '', discountType: 'percentage' as const, discountValue: '', minPurchase: '', maxDiscount: '', usageLimit: '', startDate: '', endDate: '' });

  const fetchCoupons = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getCoupons();
      setCoupons(res.data.coupons);
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCoupons();
  }, [fetchCoupons]);

  const toggleStatus = async (id: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'active' ? 'paused' : 'active';
      await adminApi.updateCoupon(id, { status: newStatus });
      showToast.success(`Coupon ${newStatus === 'active' ? 'activated' : 'paused'}`);
      fetchCoupons();
    } catch { showToast.error('Failed to update coupon'); }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminApi.deleteCoupon(id);
      showToast.success('Coupon deleted');
      fetchCoupons();
    } catch { showToast.error('Failed to delete coupon'); }
  };

  const handleAdd = async () => {
    if (!form.code.trim() || !form.discountValue) return;
    try {
      await adminApi.createCoupon({
        code: form.code,
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minPurchase: Number(form.minPurchase) || 0,
        maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : undefined,
        usageLimit: Number(form.usageLimit) || 1000,
        startDate: form.startDate || new Date().toISOString().split('T')[0],
        endDate: form.endDate || '2026-12-31',
      });
      showToast.success('Coupon added');
      setForm({ code: '', discountType: 'percentage', discountValue: '', minPurchase: '', maxDiscount: '', usageLimit: '', startDate: '', endDate: '' });
      setShowAdd(false);
      fetchCoupons();
    } catch { showToast.error('Failed to add coupon'); }
  };

  const renderItem = ({ item }: { item: AdminCouponData }) => (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.cardHeader}>
        <View>
          <Text style={[styles.couponCode, { color: colors.text }]}>{item.code}</Text>
          <Text style={[styles.couponDetail, { color: colors.textSecondary }]}>{item.discountType === 'percentage' ? `${item.discountValue}% off` : `$${item.discountValue} off`}</Text>
        </View>
        <StatusBadge status={STATUS_BADGE_MAP[item.status] ?? item.status} />
      </View>
      <View style={styles.cardBody}>
        <Text style={[styles.detail, { color: colors.textSecondary }]}>Min purchase: {formatPrice(item.minPurchase)}</Text>
        <Text style={[styles.detail, { color: colors.textSecondary }]}>Used: {item.usedCount} / {item.usageLimit}</Text>
        <Text style={[styles.detail, { color: colors.textSecondary }]}>Expires: {item.endDate?.split('T')[0] || item.endDate}</Text>
      </View>
      <View style={styles.actions}>
        <Button title={item.status === 'active' ? 'Pause' : 'Activate'} onPress={() => toggleStatus(item._id, item.status)} variant="secondary" />
        <TouchableOpacity onPress={() => handleDelete(item._id)} activeOpacity={0.5}>
          <Text style={[styles.deleteBtn, { color: SEMANTIC.danger }]}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Coupons" />
      <ModalScrollView contentContainerStyle={styles.content}>
        <Button title={showAdd ? 'Cancel' : '+ Add Coupon'} onPress={() => setShowAdd(!showAdd)} variant="primary" />

        {showAdd && (
          <View style={[styles.addForm, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <TextInput value={form.code} onChangeText={t => setForm(prev => ({ ...prev, code: t }))} placeholder="Coupon code" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
            <TextInput value={form.discountValue} onChangeText={t => setForm(prev => ({ ...prev, discountValue: t }))} placeholder="Discount value" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} keyboardType="numeric" />
            <TextInput value={form.minPurchase} onChangeText={t => setForm(prev => ({ ...prev, minPurchase: t }))} placeholder="Min purchase amount" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} keyboardType="numeric" />
            <TextInput value={form.maxDiscount} onChangeText={t => setForm(prev => ({ ...prev, maxDiscount: t }))} placeholder="Max discount (optional)" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} keyboardType="numeric" />
            <TextInput value={form.usageLimit} onChangeText={t => setForm(prev => ({ ...prev, usageLimit: t }))} placeholder="Usage limit" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} keyboardType="numeric" />
            <TextInput value={form.startDate} onChangeText={t => setForm(prev => ({ ...prev, startDate: t }))} placeholder="Start date (YYYY-MM-DD)" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
            <TextInput value={form.endDate} onChangeText={t => setForm(prev => ({ ...prev, endDate: t }))} placeholder="End date (YYYY-MM-DD)" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
            <View style={styles.addActions}>
              <Button title="Add Coupon" onPress={handleAdd} variant="primary" />
              <Button title="Cancel" onPress={() => setShowAdd(false)} variant="secondary" />
            </View>
          </View>
        )}

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
        ) : (
          <FlatList data={coupons} keyExtractor={item => item._id} renderItem={renderItem} scrollEnabled={false} ItemSeparatorComponent={ItemSpacer} />
        )}
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    card: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.sm, ...shadow(1) },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: SPACING.sm },
    couponCode: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    couponDetail: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs },
    cardBody: { marginBottom: SPACING.sm },
    detail: { fontSize: FONT_SIZE.md, marginBottom: SPACING.xs },
    actions: { flexDirection: 'row', gap: SPACING.sm, alignItems: 'center' },
    deleteBtn: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    addForm: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md },
    input: { borderWidth: 1, borderRadius: RADIUS.sm, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, marginBottom: SPACING.sm, fontSize: FONT_SIZE.md },
    addActions: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.sm },
  });

export default CouponsScreen;
