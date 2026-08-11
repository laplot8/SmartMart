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
import EmptyState from '../../../components/common/EmptyState';
import ModalSheet from '../../../components/layouts/ModalSheet';
import Button from '../../../components/buttons/Button';
import InputField from '../../../components/inputs/InputField';
import Dropdown from '../../../components/forms/Dropdown';
import { showToast } from '../../../utils/toast';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { adminApi, ChurnCustomerData } from '../../../features/admin/api/adminApi';
import { logger } from '../../../utils/logger';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'CustomerChurn'>;

const BUCKETS = [
  { minDays: 7, label: '7+ days' },
  { minDays: 10, label: '10+ days' },
  { minDays: 20, label: '20+ days' },
  { minDays: 30, label: '30+ days' },
];

const DISCOUNT_TYPE_OPTIONS = [
  { value: 'percentage', label: 'Percentage off' },
  { value: 'fixed', label: 'Fixed amount off' },
];

const RowSeparator = () => {
  const { colors } = useTheme();
  return <View style={[rowSeparatorStyles.separator, { backgroundColor: colors.border }]} />;
};

const rowSeparatorStyles = StyleSheet.create({
  separator: { height: 1, marginVertical: SPACING.xxs },
});

const CustomerChurnScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [minDays, setMinDays] = useState(7);
  const [customers, setCustomers] = useState<ChurnCustomerData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [composeVisible, setComposeVisible] = useState(false);
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState('20');
  const [minPurchase, setMinPurchase] = useState('');
  const [validDays, setValidDays] = useState('30');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getChurnedCustomers(minDays);
      setCustomers(res.data.customers);
      setSelectedIds(new Set());
    } catch (e) {
      logger.error('CustomerChurnScreen: fetchCustomers error', e);
    } finally {
      setLoading(false);
    }
  }, [minDays]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchCustomers();
    }, [fetchCustomers]),
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = customers.length > 0 && selectedIds.size === customers.length;
  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? new Set() : new Set(customers.map((c) => c._id)));
  };

  const openCompose = () => {
    if (selectedIds.size === 0) {
      showToast.error('Select at least one customer first');
      return;
    }
    setComposeVisible(true);
  };

  const closeCompose = () => {
    setComposeVisible(false);
    setDiscountType('percentage');
    setDiscountValue('20');
    setMinPurchase('');
    setValidDays('30');
    setNote('');
  };

  const parsedDiscount = Number(discountValue);
  const canSend =
    !sending &&
    parsedDiscount > 0 &&
    (discountType !== 'percentage' || parsedDiscount <= 100);

  const handleSend = () => {
    if (!canSend) return;
    const discountLabel =
      discountType === 'percentage' ? `${parsedDiscount}% off` : `$${parsedDiscount.toFixed(2)} off`;
    showAlert({
      title: `Send ${discountLabel} to ${selectedIds.size} customer${selectedIds.size === 1 ? '' : 's'}?`,
      message:
        'A new coupon code will be generated, redeemable once per selected customer, and a notification with the code will be sent immediately. This cannot be undone.',
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send',
          onPress: async () => {
            setSending(true);
            try {
              const res = await adminApi.sendChurnCouponOffer({
                userIds: Array.from(selectedIds),
                discountType,
                discountValue: parsedDiscount,
                minPurchase: minPurchase ? Number(minPurchase) : undefined,
                validDays: validDays ? Number(validDays) : undefined,
                message: note.trim() || undefined,
              });
              showToast.success(`Coupon ${res.data.coupon.code} sent to ${res.data.sent} customer${res.data.sent === 1 ? '' : 's'}`);
              closeCompose();
              fetchCustomers();
            } catch (e: any) {
              logger.error('CustomerChurnScreen: sendChurnCouponOffer error', e);
              showToast.error(e?.response?.data?.error?.message || 'Failed to send offer');
            } finally {
              setSending(false);
            }
          },
        },
      ],
    });
  };

  const renderRow = ({ item }: { item: ChurnCustomerData }) => {
    const selected = selectedIds.has(item._id);
    return (
      <TouchableOpacity
        style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}
        onPress={() => toggleSelect(item._id)}
        activeOpacity={0.7}
      >
        <View style={[styles.checkbox, { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primary : 'transparent' }]}>
          {selected ? <Ionicons name="checkmark" size={14} color={colors.primaryText} /> : null}
        </View>
        <View style={styles.rowInfo}>
          <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
          <Text style={[styles.rowEmail, { color: colors.textSecondary }]} numberOfLines={1}>{item.email}</Text>
        </View>
        <Text style={[styles.daysInactive, { color: colors.textSecondary }]}>{item.daysInactive}d inactive</Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Customer Churn" />
      <ModalScrollView
        contentContainerStyle={styles.content}
        refreshControl={<ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          Customers who haven't opened the app in a while — send them a coupon to bring them back.
        </Text>

        <View style={styles.bucketRow}>
          {BUCKETS.map((b) => (
            <TouchableOpacity
              key={b.minDays}
              style={[
                styles.bucketChip,
                { borderColor: colors.border },
                minDays === b.minDays && { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}
              onPress={() => setMinDays(b.minDays)}
            >
              <Text style={[styles.bucketChipText, { color: minDays === b.minDays ? colors.primaryText : colors.text }]}>
                {b.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
        ) : customers.length === 0 ? (
          <EmptyState icon="happy-outline" title="No inactive customers in this range" />
        ) : (
          <>
            <TouchableOpacity onPress={toggleSelectAll} style={styles.selectAllRow}>
              <Text style={[styles.selectAllText, { color: colors.primary }]}>
                {allSelected ? 'Deselect All' : `Select All (${customers.length})`}
              </Text>
            </TouchableOpacity>
            <FlatList
              data={customers}
              keyExtractor={(item) => item._id}
              renderItem={renderRow}
              ItemSeparatorComponent={RowSeparator}
              scrollEnabled={false}
            />
          </>
        )}
      </ModalScrollView>

      {selectedIds.size > 0 && (
        <View style={[styles.footer, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
          <Button
            title={`Send Coupon Offer (${selectedIds.size})`}
            onPress={openCompose}
            variant="primary"
          />
        </View>
      )}

      <ModalSheet visible={composeVisible} onClose={closeCompose} title="Send Coupon Offer">
        <ModalScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
          <Text style={[styles.modalHint, { color: colors.textSecondary }]}>
            A coupon code will be generated for these {selectedIds.size} selected customer{selectedIds.size === 1 ? '' : 's'} only —
            each can redeem it once, nobody else can use it. The notification text (with the code and discount) is
            written for you automatically.
          </Text>

          <Dropdown
            label="Discount Type"
            value={discountType}
            options={DISCOUNT_TYPE_OPTIONS}
            onChange={(v) => setDiscountType(v as 'percentage' | 'fixed')}
            required
          />
          <InputField
            label={discountType === 'percentage' ? 'Discount Value (%)' : 'Discount Value ($)'}
            value={discountValue}
            onChangeText={setDiscountValue}
            placeholder={discountType === 'percentage' ? 'e.g. 20' : 'e.g. 10.00'}
            type="decimal"
            required
          />
          <InputField
            label="Minimum Purchase ($)"
            value={minPurchase}
            onChangeText={setMinPurchase}
            placeholder="0 (no minimum)"
            type="decimal"
          />
          <InputField
            label="Valid For (days)"
            value={validDays}
            onChangeText={setValidDays}
            placeholder="30"
            type="number"
          />
          <InputField
            label="Additional Note (optional)"
            value={note}
            onChangeText={setNote}
            placeholder="A short personal note to add before the offer details"
            multiline
            numberOfLines={3}
            maxLength={300}
          />

          {parsedDiscount > 0 && (discountType !== 'percentage' || parsedDiscount <= 100) && (
            <View style={[styles.previewBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.previewLabel, { color: colors.textSecondary }]}>NOTIFICATION PREVIEW</Text>
              <Text style={[styles.previewTitle, { color: colors.text }]}>
                We miss you! {discountType === 'percentage' ? `${parsedDiscount}%` : `$${parsedDiscount}`} off just for you
              </Text>
              <Text style={[styles.previewBody, { color: colors.textSecondary }]}>
                {note.trim() ? `${note.trim()} ` : ''}
                Use code {'{'}CODE{'}'} at checkout for {discountType === 'percentage' ? `${parsedDiscount}% off` : `$${parsedDiscount} off`} your next order
                {minPurchase ? ` (minimum purchase $${Number(minPurchase).toFixed(2)})` : ''}. Valid until {'{'}date{'}'}.
              </Text>
            </View>
          )}

          <Button
            title={sending ? 'Sending...' : 'Generate Coupon & Send'}
            onPress={handleSend}
            loading={sending}
            disabled={!canSend}
            style={styles.sendButton}
          />
        </ModalScrollView>
      </ModalSheet>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen, paddingBottom: SPACING.xxxl },
    hint: { fontSize: FONT_SIZE.md, marginBottom: SPACING.md, lineHeight: 20 },
    bucketRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md },
    bucketChip: { flex: 1, paddingVertical: SPACING.sm, borderRadius: RADIUS.pill, borderWidth: 1, alignItems: 'center' },
    bucketChipText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    selectAllRow: { alignSelf: 'flex-end', marginBottom: SPACING.sm },
    selectAllText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    row: { flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, gap: SPACING.md, ...shadow(1) },
    checkbox: { width: 22, height: 22, borderRadius: RADIUS.xs, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
    rowInfo: { flex: 1 },
    rowName: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    rowEmail: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    daysInactive: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.medium },
    footer: { padding: SPACING.screen, borderTopWidth: 1 },
    modalContent: { padding: SPACING.screen, paddingTop: 0 },
    modalHint: { fontSize: FONT_SIZE.sm, marginBottom: SPACING.md, lineHeight: 18 },
    previewBox: { borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, marginTop: SPACING.sm, marginBottom: SPACING.md },
    previewLabel: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold, letterSpacing: 1, marginBottom: SPACING.xs },
    previewTitle: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.xxs },
    previewBody: { fontSize: FONT_SIZE.sm, lineHeight: 18 },
    sendButton: { marginTop: SPACING.md },
  });

export default CustomerChurnScreen;
