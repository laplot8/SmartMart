import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import Button from '../../../components/buttons/Button';
import InputField from '../../../components/inputs/InputField';
import { showToast } from '../../../utils/toast';
import { sellerApi } from '../../../features/seller/api/sellerApi';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<SellerStackParamList, 'Withdraw'>;

const WithdrawScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('');
  const [loading, setLoading] = useState(false);
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [availableBalance, setAvailableBalance] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const res = await sellerApi.getEarnings();
        setAvailableBalance(res.data.summary.availableBalance);
      } catch {
      }
    })();
  }, []);

  const handleWithdraw = () => {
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
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      showToast.success(`Withdrawal of $${numAmount.toFixed(2)} submitted`);
      setAmount('');
      setMethod('');
      setAccountNumber('');
      setAccountName('');
    }, 1500);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Withdraw" />
      <View style={styles.content}>
        <View style={[styles.balanceCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.balanceLabel, { color: colors.textSecondary }]}>Available Balance</Text>
          <Text style={[styles.balanceValue, { color: colors.primary }]}>${availableBalance.toFixed(2)}</Text>
        </View>

        <InputField label="Amount ($)" placeholder="0.00" value={amount} onChangeText={setAmount} error={amount && parseFloat(amount) > availableBalance ? 'Insufficient balance' : undefined} type="decimal" />

        <Text style={[styles.label, { color: colors.text }]}>Withdrawal Method</Text>
        <View style={styles.methodRow}>
          {['Bank Transfer', 'PayPal', 'Stripe'].map(m => (
            <TouchableOpacity key={m} style={[styles.methodOption, { backgroundColor: colors.surface, borderColor: colors.border }, method === m && { backgroundColor: colors.primary, borderColor: colors.primary }]} onPress={() => setMethod(m)} activeOpacity={0.7}>
              <Text style={[styles.methodText, { color: method === m ? colors.primaryText : colors.text }]}>{m}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <InputField label="Account Number" placeholder="Enter account number" value={accountNumber} onChangeText={setAccountNumber} type="text" />
        <InputField label="Account Holder Name" placeholder="Enter holder name" value={accountName} onChangeText={setAccountName} type="text" />

        <Button title="Request Withdrawal" onPress={handleWithdraw} loading={loading} disabled={loading} style={{ marginTop: SPACING.lg }} />
      </View>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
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
  });

export default WithdrawScreen;
