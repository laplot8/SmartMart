import React, { useState, useCallback, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, TextInput } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import Button from '../../../components/buttons/Button';
import InputField from '../../../components/inputs/InputField';
import StatusBadge from '../../../components/common/StatusBadge';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import { showToast } from '../../../utils/toast';
import { sellerApi, SellerWithdrawalItem } from '../../../features/seller/api/sellerApi';
import { formatPrice } from '../../../utils/format';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'Withdraw'>;

const STATUS_BADGE_MAP: Record<string, string> = {
  pending: 'Pending',
  approved: 'Approved',
  paid: 'Paid',
  rejected: 'Rejected',
};

const WithdrawScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [availableBalance, setAvailableBalance] = useState(0);
  const [history, setHistory] = useState<SellerWithdrawalItem[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyPage, setHistoryPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const accountNumberRef = useRef<TextInput>(null);
  const accountNameRef = useRef<TextInput>(null);

  const fetchData = useCallback(async () => {
    try {
      const [earningsRes, withdrawalsRes] = await Promise.all([
        sellerApi.getEarnings(),
        sellerApi.getWithdrawals({ page: 1 }),
      ]);
      setAvailableBalance(earningsRes.data.summary.availableBalance);
      setHistory(withdrawalsRes.data.withdrawals);
      setHistoryTotal(withdrawalsRes.data.pagination.total);
      setHistoryPage(1);
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData]),
  );

  const loadMoreHistory = useCallback(async () => {
    if (loadingMore || history.length >= historyTotal) return;
    setLoadingMore(true);
    try {
      const next = historyPage + 1;
      const res = await sellerApi.getWithdrawals({ page: next });
      setHistory(prev => [...prev, ...res.data.withdrawals]);
      setHistoryTotal(res.data.pagination.total);
      setHistoryPage(next);
    } catch {
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, history.length, historyTotal, historyPage]);

  const handleWithdraw = async () => {
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) {
      showToast.error('Enter a valid amount');
      return;
    }
    if (numAmount > availableBalance) {
      showToast.error('Insufficient balance');
      return;
    }
    if (!method.trim()) {
      showToast.error('Select a withdrawal method');
      return;
    }
    if (!accountNumber.trim() || !accountName.trim()) {
      showToast.error('Fill in all account details');
      return;
    }
    setSubmitting(true);
    try {
      await sellerApi.createWithdrawal({
        amount: numAmount,
        method,
        note: `Account: ${accountName} (${accountNumber})`,
      });
      showToast.success(`Withdrawal of ${formatPrice(numAmount)} submitted`);
      setAmount('');
      setMethod('');
      setAccountNumber('');
      setAccountName('');
      await fetchData();
    } catch (e: any) {
      const message = e?.response?.data?.error?.message || 'Failed to submit withdrawal request';
      showToast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Withdraw" />
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Withdraw" />
      <KeyboardScreen contentContainerStyle={styles.content}>
        <View style={[styles.balanceCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.balanceLabel, { color: colors.textSecondary }]}>Available Balance</Text>
          <Text style={[styles.balanceValue, { color: colors.primary }]}>{formatPrice(availableBalance)}</Text>
        </View>

        <InputField
          label="Amount ($)"
          placeholder="0.00"
          value={amount}
          onChangeText={setAmount}
          error={amount && parseFloat(amount) > availableBalance ? 'Insufficient balance' : undefined}
          type="decimal"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => accountNumberRef.current?.focus()}
          required
        />

        <Text style={[styles.label, { color: colors.text }]}>Withdrawal Method</Text>
        <View style={styles.methodRow}>
          {['Bank Transfer', 'PayPal', 'Stripe'].map(m => (
            <TouchableOpacity key={m} style={[styles.methodOption, { backgroundColor: colors.surface, borderColor: colors.border }, method === m && { backgroundColor: colors.primary, borderColor: colors.primary }]} onPress={() => setMethod(m)} activeOpacity={0.7}>
              <Text style={[styles.methodText, { color: method === m ? colors.primaryText : colors.text }]}>{m}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <InputField
          ref={accountNumberRef}
          label="Account Number"
          placeholder="Enter account number"
          value={accountNumber}
          onChangeText={setAccountNumber}
          type="text"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => accountNameRef.current?.focus()}
          required
        />
        <InputField
          ref={accountNameRef}
          label="Account Holder Name"
          placeholder="Enter holder name"
          value={accountName}
          onChangeText={setAccountName}
          type="text"
          returnKeyType="done"
          onSubmitEditing={handleWithdraw}
          required
        />

        <Button title="Request Withdrawal" onPress={handleWithdraw} loading={submitting} disabled={submitting || availableBalance <= 0} style={{ marginTop: SPACING.lg }} />

        <Text style={[styles.historyTitle, { color: colors.text }]}>Withdrawal History</Text>
        {history.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No withdrawal requests yet.</Text>
        ) : (
          <>
            {history.map((w) => (
              <View key={w._id} style={[styles.historyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.historyRow}>
                  <Text style={[styles.historyAmount, { color: colors.text }]}>{formatPrice(w.amount)}</Text>
                  <StatusBadge status={STATUS_BADGE_MAP[w.status] ?? w.status} size="sm" />
                </View>
                <Text style={[styles.historyMeta, { color: colors.textSecondary }]}>
                  {w.method} • {new Date(w.createdAt).toLocaleDateString()}
                </Text>
              </View>
            ))}
            {history.length < historyTotal && (
              <TouchableOpacity
                style={[styles.loadMoreBtn, { borderColor: colors.border }]}
                onPress={loadMoreHistory}
                disabled={loadingMore}
                activeOpacity={0.7}
              >
                {loadingMore ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Text style={[styles.loadMoreText, { color: colors.primary }]}>
                    Load More ({history.length} of {historyTotal})
                  </Text>
                )}
              </TouchableOpacity>
            )}
          </>
        )}

        <View style={styles.bottomSpacing} />
      </KeyboardScreen>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen, paddingBottom: SPACING.xl },
    balanceCard: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.xl, alignItems: 'center', marginBottom: SPACING.lg, ...shadow(2) },
    balanceLabel: { fontSize: FONT_SIZE.md },
    balanceValue: { fontSize: FONT_SIZE['3xl'], fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.xs },
    label: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, marginTop: SPACING.md, marginBottom: SPACING.xs },
    methodRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md },
    methodOption: { flex: 1, paddingVertical: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, alignItems: 'center' },
    methodText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    historyTitle: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.xl, marginBottom: SPACING.md },
    emptyText: { fontSize: FONT_SIZE.md, textAlign: 'center', marginTop: SPACING.md },
    historyCard: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.sm, ...shadow(1) },
    historyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    historyAmount: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    historyMeta: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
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

export default WithdrawScreen;
