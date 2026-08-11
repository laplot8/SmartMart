import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import StatusBadge from '../../../components/common/StatusBadge';
import EmptyState from '../../../components/common/EmptyState';
import ModalSheet from '../../../components/layouts/ModalSheet';
import Button from '../../../components/buttons/Button';
import InputField from '../../../components/inputs/InputField';
import Dropdown from '../../../components/forms/Dropdown';
import DatePicker from '../../../components/forms/DatePicker';
import { adminApi, AdminCouponData } from '../../../features/admin/api/adminApi';
import { showToast } from '../../../utils/toast';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';
import { formatPrice } from '../../../utils/format';

type Props = NativeStackScreenProps<AdminStackParamList, 'Coupons'>;

const STATUS_BADGE_MAP: Record<string, string> = { active: 'Active', expired: 'Expired', paused: 'Paused' };

const DISCOUNT_TYPE_OPTIONS = [
  { value: 'percentage', label: 'Percentage off' },
  { value: 'fixed', label: 'Fixed amount off' },
];

const todayIso = () => new Date().toISOString().split('T')[0];
const oneYearFromNowIso = () => new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

const emptyForm = () => ({
  code: '',
  discountType: 'percentage' as 'percentage' | 'fixed',
  discountValue: '',
  minPurchase: '',
  maxDiscount: '',
  usageLimit: '',
  perUserLimit: '1',
  startDate: todayIso(),
  endDate: oneYearFromNowIso(),
});

const formFromCoupon = (c: AdminCouponData): ReturnType<typeof emptyForm> => ({
  code: c.code,
  discountType: c.discountType,
  discountValue: String(c.discountValue),
  minPurchase: c.minPurchase ? String(c.minPurchase) : '',
  maxDiscount: c.maxDiscount != null ? String(c.maxDiscount) : '',
  usageLimit: String(c.usageLimit),
  perUserLimit: String(c.perUserLimit ?? 1),
  startDate: c.startDate.split('T')[0],
  endDate: c.endDate.split('T')[0],
});

const RowSeparator = () => {
  const { colors } = useTheme();
  return <View style={[rowSeparatorStyles.separator, { backgroundColor: colors.border }]} />;
};

const rowSeparatorStyles = StyleSheet.create({
  separator: { height: SPACING.sm },
});

const CouponsScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [coupons, setCoupons] = useState<AdminCouponData[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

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

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchCoupons();
    }, [fetchCoupons]),
  );

  const toggleStatus = async (id: string, currentStatus: string) => {
    setBusyId(id);
    try {
      const newStatus = currentStatus === 'active' ? 'paused' : 'active';
      await adminApi.updateCoupon(id, { status: newStatus });
      showToast.success(`Coupon ${newStatus === 'active' ? 'activated' : 'paused'}`);
      fetchCoupons();
    } catch {
      showToast.error('Failed to update coupon');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = (id: string, code: string) => {
    showAlert({
      title: 'Delete Coupon',
      message: `Are you sure you want to delete ${code}? This cannot be undone.`,
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBusyId(id);
            try {
              await adminApi.deleteCoupon(id);
              showToast.success('Coupon deleted');
              fetchCoupons();
            } catch {
              showToast.error('Failed to delete coupon');
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
    });
  };

  const openAddForm = () => {
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(true);
  };

  const openEditForm = (item: AdminCouponData) => {
    setEditingId(item._id);
    setForm(formFromCoupon(item));
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm());
  };

  const handleSave = async () => {
    const code = form.code.trim();
    const discountValue = Number(form.discountValue);
    const perUserLimit = form.perUserLimit ? Number(form.perUserLimit) : 1;
    const usageLimit = form.usageLimit ? Number(form.usageLimit) : 1000;
    if (!code) {
      showToast.error('Enter a coupon code');
      return;
    }
    if (!discountValue || discountValue <= 0) {
      showToast.error('Enter a valid discount value');
      return;
    }
    if (form.discountType === 'percentage' && discountValue > 100) {
      showToast.error('A percentage discount cannot exceed 100');
      return;
    }
    if (!perUserLimit || perUserLimit <= 0) {
      showToast.error('Per-customer limit must be at least 1');
      return;
    }
    if (perUserLimit > usageLimit) {
      showToast.error("Per-customer limit can't exceed the total usage limit");
      return;
    }
    if (form.endDate < form.startDate) {
      showToast.error('End date must be after the start date');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await adminApi.updateCoupon(editingId, {
          discountType: form.discountType,
          discountValue,
          minPurchase: form.minPurchase ? Number(form.minPurchase) : 0,
          maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : undefined,
          usageLimit,
          perUserLimit,
          startDate: form.startDate,
          endDate: form.endDate,
        });
        showToast.success('Coupon updated');
      } else {
        await adminApi.createCoupon({
          code,
          discountType: form.discountType,
          discountValue,
          minPurchase: form.minPurchase ? Number(form.minPurchase) : 0,
          maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : undefined,
          usageLimit,
          perUserLimit,
          startDate: form.startDate,
          endDate: form.endDate,
        });
        showToast.success('Coupon added');
      }
      closeForm();
      fetchCoupons();
    } catch (e: any) {
      showToast.error(e?.response?.data?.error?.message || `Failed to ${editingId ? 'update' : 'add'} coupon`);
    } finally {
      setSaving(false);
    }
  };

  const renderItem = ({ item }: { item: AdminCouponData }) => {
    const isTargeted = !!item.eligibleUserIds?.length;
    return (
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View style={styles.codeRow}>
              <Text style={[styles.couponCode, { color: colors.text }]}>{item.code}</Text>
              {isTargeted && (
                <View style={[styles.targetedBadge, { backgroundColor: colors.primary + '18' }]}>
                  <Ionicons name="people" size={11} color={colors.primary} />
                  <Text style={[styles.targetedBadgeText, { color: colors.primary }]}>
                    {item.eligibleUserIds!.length}
                  </Text>
                </View>
              )}
            </View>
            <Text style={[styles.couponDetail, { color: colors.textSecondary }]}>
              {item.discountType === 'percentage' ? `${item.discountValue}% off` : `${formatPrice(item.discountValue)} off`}
            </Text>
          </View>
          <StatusBadge status={STATUS_BADGE_MAP[item.status] ?? item.status} />
        </View>
        <View style={styles.cardBody}>
          <Text style={[styles.detail, { color: colors.textSecondary }]}>Min purchase: {formatPrice(item.minPurchase)}</Text>
          <Text style={[styles.detail, { color: colors.textSecondary }]}>Used: {item.usedCount} / {item.usageLimit}</Text>
          <Text style={[styles.detail, { color: colors.textSecondary }]}>
            Limit per customer: {item.perUserLimit ?? 1} time{(item.perUserLimit ?? 1) === 1 ? '' : 's'}
          </Text>
          <Text style={[styles.detail, { color: colors.textSecondary }]}>Expires: {item.endDate?.split('T')[0] || item.endDate}</Text>
        </View>
        <View style={styles.actions}>
          <Button
            title="Edit"
            onPress={() => openEditForm(item)}
            variant="secondary"
            size="sm"
            disabled={busyId === item._id}
            style={styles.actionBtn}
          />
          <Button
            title={item.status === 'active' ? 'Pause' : 'Activate'}
            onPress={() => toggleStatus(item._id, item.status)}
            variant="secondary"
            size="sm"
            loading={busyId === item._id}
            disabled={busyId === item._id}
            style={styles.actionBtn}
          />
          <Button
            title="Delete"
            onPress={() => handleDelete(item._id, item.code)}
            variant="danger-outline"
            size="sm"
            disabled={busyId === item._id}
            style={styles.actionBtn}
          />
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader
        title="Coupons"
        right={
          <TouchableOpacity onPress={openAddForm} activeOpacity={0.7}>
            <Ionicons name="add-circle" size={28} color={colors.primary} />
          </TouchableOpacity>
        }
      />
      <ModalScrollView
        contentContainerStyle={styles.content}
        refreshControl={<ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
        ) : coupons.length === 0 ? (
          <EmptyState icon="pricetag-outline" title="No coupons yet" />
        ) : (
          <FlatList data={coupons} keyExtractor={item => item._id} renderItem={renderItem} scrollEnabled={false} ItemSeparatorComponent={RowSeparator} />
        )}
      </ModalScrollView>

      <ModalSheet visible={showForm} onClose={closeForm} title={editingId ? 'Edit Coupon' : 'Add Coupon'}>
        <ModalScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
          <InputField
            label="Coupon Code"
            value={form.code}
            onChangeText={(t) => setForm(prev => ({ ...prev, code: t.toUpperCase() }))}
            placeholder="e.g. SUMMER25"
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!editingId}
            required
          />
          {editingId ? (
            <Text style={[styles.editCodeHint, { color: colors.textSecondary }]}>
              The code itself can't be changed once created — delete and re-add if you need a different code.
            </Text>
          ) : null}
          <Dropdown
            label="Discount Type"
            value={form.discountType}
            options={DISCOUNT_TYPE_OPTIONS}
            onChange={(v) => setForm(prev => ({ ...prev, discountType: v as 'percentage' | 'fixed' }))}
            required
          />
          <InputField
            label={form.discountType === 'percentage' ? 'Discount Value (%)' : 'Discount Value ($)'}
            value={form.discountValue}
            onChangeText={(t) => setForm(prev => ({ ...prev, discountValue: t }))}
            placeholder={form.discountType === 'percentage' ? 'e.g. 20' : 'e.g. 10.00'}
            type="decimal"
            required
          />
          <InputField
            label="Minimum Purchase ($)"
            value={form.minPurchase}
            onChangeText={(t) => setForm(prev => ({ ...prev, minPurchase: t }))}
            placeholder="0 (no minimum)"
            type="decimal"
          />
          {form.discountType === 'percentage' && (
            <InputField
              label="Max Discount Cap ($)"
              value={form.maxDiscount}
              onChangeText={(t) => setForm(prev => ({ ...prev, maxDiscount: t }))}
              placeholder="Optional"
              type="decimal"
            />
          )}
          <InputField
            label="Total Usage Limit"
            value={form.usageLimit}
            onChangeText={(t) => setForm(prev => ({ ...prev, usageLimit: t }))}
            placeholder="1000"
            type="number"
          />
          <InputField
            label="Limit Per Customer"
            value={form.perUserLimit}
            onChangeText={(t) => setForm(prev => ({ ...prev, perUserLimit: t }))}
            placeholder="1"
            type="number"
            required
          />
          <Text style={[styles.fieldHint, { color: colors.textSecondary }]}>
            How many times one customer may use this code. Most coupons should stay at 1 — raise it only for
            repeat-use promotions.
          </Text>
          <View style={styles.dateRow}>
            <View style={styles.dateField}>
              <DatePicker
                label="Start Date"
                value={form.startDate}
                onChange={(d) => setForm(prev => ({ ...prev, startDate: d }))}
              />
            </View>
            <View style={styles.dateField}>
              <DatePicker
                label="End Date"
                value={form.endDate}
                onChange={(d) => setForm(prev => ({ ...prev, endDate: d }))}
                minDate={form.startDate}
              />
            </View>
          </View>

          <Button
            title={editingId ? 'Save Changes' : 'Add Coupon'}
            onPress={handleSave}
            loading={saving}
            disabled={saving}
            style={styles.saveButton}
          />
        </ModalScrollView>
      </ModalSheet>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    card: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, ...shadow(1) },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: SPACING.sm },
    cardHeaderLeft: { flex: 1, marginRight: SPACING.sm },
    codeRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
    couponCode: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    targetedBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: SPACING.xs, paddingVertical: 2, borderRadius: RADIUS.pill },
    targetedBadgeText: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold },
    couponDetail: { fontSize: FONT_SIZE.md, marginTop: SPACING.xxs },
    cardBody: { marginBottom: SPACING.md },
    detail: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    actions: { flexDirection: 'row', gap: SPACING.sm },
    actionBtn: { flex: 1 },
    modalContent: { padding: SPACING.screen, paddingTop: 0 },
    editCodeHint: { fontSize: FONT_SIZE.xs, marginTop: -SPACING.sm, marginBottom: SPACING.md },
    fieldHint: { fontSize: FONT_SIZE.xs, marginTop: -SPACING.sm, marginBottom: SPACING.md, lineHeight: 16 },
    dateRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md },
    dateField: { flex: 1 },
    saveButton: { marginTop: SPACING.md },
  });

export default CouponsScreen;
