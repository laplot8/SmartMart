import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import ScreenHeader from '../../../components/common/ScreenHeader';
import EmptyState from '../../../components/common/EmptyState';
import InputField from '../../../components/inputs/InputField';
import Button from '../../../components/buttons/Button';
import ModalSheet from '../../../components/layouts/ModalSheet';
import { ModalFlatList } from '../../../components/layouts/ModalScrollViews';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNotifications, OrderProductInfo } from '../../../context/NotificationContext';
import { logger } from '../../../utils/logger';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';
import { RootStackParamList } from '../../../navigation/AppNavigator';

interface PaymentMethod {
  id: string;
  cardType: string;
  cardHolderName: string;
  lastFourDigits: string;
  expiryMonth: string;
  expiryYear: string;
  isDefault: boolean;
}

type FormErrors = {
  cardHolder?: string;
  cardNumber?: string;
  expiryMonth?: string;
  expiryYear?: string;
};

const getPaymentKey = (userId: string) => `@payments_${userId}`;
const getCurrentUserId = async () => {
  const id = await AsyncStorage.getItem('@current_user_id');
  return id && id !== 'guest' ? id : 'guest';
};

const BRAND_COLORS: Record<string, string> = {
  Visa: '#1A1F71',
  Mastercard: '#B71C1C',
  Amex: '#0B6BCB',
};
const BRAND_ICONS: Record<string, string> = {
  Visa: 'logo-visa',
  Mastercard: 'logo-mastercard',
  Amex: 'card',
};

const getCardType = (num: string) => {
  if (num.startsWith('4')) return 'Visa';
  if (num.startsWith('5')) return 'Mastercard';
  if (num.startsWith('3')) return 'Amex';
  return 'Card';
};

const getBrand = (type: string, primary: string) => ({
  icon: BRAND_ICONS[type] ?? 'card',
  color: BRAND_COLORS[type] ?? primary,
});

const formatCardNumber = (text: string) => {
  const digits = text.replace(/\D/g, '').slice(0, 16);
  const groups = digits.match(/.{1,4}/g);
  return groups ? groups.join(' ') : '';
};

const maskNumber = (value: string) =>
  value.replace(/\d/g, '•').replace(/(.{4})/g, '$1 ').trim();

const PaymentMethodsScreen: React.FC<
  NativeStackScreenProps<RootStackParamList, 'PaymentMethods'>
> = ({}) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [editingPayment, setEditingPayment] = useState<PaymentMethod | null>(
    null,
  );

  const [payCardHolder, setPayCardHolder] = useState('');
  const [payCardNumber, setPayCardNumber] = useState('');
  const [payExpiryMonth, setPayExpiryMonth] = useState('');
  const [payExpiryYear, setPayExpiryYear] = useState('');
  const [payIsDefault, setPayIsDefault] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const { addNotification } = useNotifications();
  const notifyAccountChange = (title: string, message: string) =>
    addNotification({
      orderType: 'system',
      title,
      message,
      products: [] as OrderProductInfo[],
      totalQuantity: 0,
      totalBill: 0,
      date: '',
      time: '',
    });

  const loadPaymentMethods = useCallback(async () => {
    try {
      const userId = await getCurrentUserId();
      const json = await AsyncStorage.getItem(getPaymentKey(userId));
      if (json) setPaymentMethods(JSON.parse(json));
      else setPaymentMethods([]);
    } catch (e) {
      logger.log('Error loading payments', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadPaymentMethods();
    }, [loadPaymentMethods]),
  );

  const resetPaymentForm = () => {
    setPayCardHolder('');
    setPayCardNumber('');
    setPayExpiryMonth('');
    setPayExpiryYear('');
    setPayIsDefault(false);
    setEditingPayment(null);
    setErrors({});
  };

  const populatePaymentForm = useCallback((pm: PaymentMethod) => {
    setPayCardHolder(pm.cardHolderName);
    setPayCardNumber('**** **** **** ' + pm.lastFourDigits);
    setPayExpiryMonth(pm.expiryMonth);
    setPayExpiryYear(pm.expiryYear);
    setPayIsDefault(pm.isDefault);
    setErrors({});
  }, []);

  const validate = (): FormErrors => {
    const e: FormErrors = {};
    if (!payCardHolder.trim()) {
      e.cardHolder = 'Cardholder name is required';
    }
    const isMasked = payCardNumber.includes('*');
    const digits = payCardNumber.replace(/\D/g, '');
    if (!payCardNumber.trim()) {
      e.cardNumber = 'Card number is required';
    } else if (!isMasked && digits.length < 13) {
      e.cardNumber = 'Enter a valid card number';
    }
    if (!payExpiryMonth.trim()) {
      e.expiryMonth = 'Required';
    } else if (!/^(0[1-9]|1[0-2])$/.test(payExpiryMonth)) {
      e.expiryMonth = 'Use 01-12';
    }
    if (!payExpiryYear.trim()) {
      e.expiryYear = 'Required';
    } else if (!/^\d{2}$/.test(payExpiryYear)) {
      e.expiryYear = '2 digits';
    }
    return e;
  };

  const handleSavePaymentMethod = async () => {
    if (saving) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    const isMasked = payCardNumber.includes('*');
    const digits = payCardNumber.replace(/\D/g, '');
    const lastFour = isMasked ? digits.replace(/\*/g, '').slice(-4) : digits.slice(-4);
    const cardType =
      isMasked && editingPayment
        ? editingPayment.cardType
        : getCardType(digits);

    try {
      const userId = await getCurrentUserId();
      const newPayment: PaymentMethod = {
        id: editingPayment?.id || `pay_${Date.now()}`,
        cardType,
        cardHolderName: payCardHolder,
        lastFourDigits: lastFour,
        expiryMonth: payExpiryMonth,
        expiryYear: payExpiryYear,
        isDefault: payIsDefault,
      };

      let updated = [...paymentMethods];
      if (payIsDefault) {
        updated = updated.map(p => ({ ...p, isDefault: false }));
      }
      if (editingPayment) {
        const idx = updated.findIndex(p => p.id === editingPayment.id);
        if (idx >= 0) updated[idx] = newPayment;
      } else {
        updated.push(newPayment);
      }

      await AsyncStorage.setItem(
        getPaymentKey(userId),
        JSON.stringify(updated),
      );
      setPaymentMethods(updated);
      setShowPaymentModal(false);
      resetPaymentForm();

      notifyAccountChange(
        'Credit Card Updated',
        `Your ${cardType} card ending in ${lastFour} was ${
          editingPayment ? 'updated' : 'added'
        } successfully.`,
      );
    } catch (err) {
      logger.error('PaymentMethodsScreen: savePaymentMethod error', err);
      showAlert({ title: 'Error', message: 'Failed to save payment method', variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = useCallback(
    async (id: string) => {
    setSaving(true);
    try {
      const userId = await getCurrentUserId();
        const updated = paymentMethods.map(p => ({
          ...p,
          isDefault: p.id === id,
        }));
        await AsyncStorage.setItem(
          getPaymentKey(userId),
          JSON.stringify(updated),
        );
        setPaymentMethods(updated);
      } catch (e) {
        logger.error('PaymentMethodsScreen: setDefaultPayment error', e);
        showAlert({ title: 'Error', message: 'Could not update default payment method', variant: 'error' });
      } finally {
        setSaving(false);
      }
    },
    [paymentMethods, setPaymentMethods],
  );

  const handleDeletePayment = useCallback(
    (id: string) => {
      showAlert({
        title: 'Remove Payment Method',
        message: 'Are you sure?',
        variant: 'warning',
        actions: [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: async () => {
              const userId = await getCurrentUserId();
              const updated = paymentMethods.filter(p => p.id !== id);
              await AsyncStorage.setItem(
                getPaymentKey(userId),
                JSON.stringify(updated),
              );
              setPaymentMethods(updated);
            },
          },
        ],
      });
    },
    [paymentMethods, setPaymentMethods],
  );

  const cardDigits = payCardNumber.replace(/\D/g, '');
  const showCardHint = !payCardNumber.includes('*') && cardDigits.length > 0;
  const previewBrand = getBrand(
    payCardNumber.includes('*') && editingPayment
      ? editingPayment.cardType
      : getCardType(cardDigits),
    colors.primary,
  );
  const previewNumber =
    payCardNumber.trim() || '•••• •••• •••• ••••';

  const renderPaymentItem = useCallback(
    ({ item }: { item: PaymentMethod }) => {
      const brand = getBrand(item.cardType, colors.primary);
      return (
      <View style={styles.cardWrap}>
        <View style={[styles.card, { backgroundColor: brand.color }]}>
          <View style={styles.cardTop}>
            <View style={styles.chip}>
              <View style={styles.chipLine} />
              <View style={styles.chipLine} />
            </View>
            <Ionicons
              name={brand.icon}
              size={26}
              color="#FFFFFF"
            />
          </View>
          <Text style={styles.cardNumber}>
            •••• •••• •••• {item.lastFourDigits}
          </Text>
          <View style={styles.cardBottom}>
            <View style={styles.cardField}>
              <Text style={styles.cardLabel}>Card Holder</Text>
              <Text style={styles.cardValue} numberOfLines={1}>
                {item.cardHolderName}
              </Text>
            </View>
            <View style={styles.cardField}>
              <Text style={styles.cardLabel}>Expires</Text>
              <Text style={styles.cardValue}>
                {item.expiryMonth}/{item.expiryYear}
              </Text>
            </View>
          </View>
          {item.isDefault && (
            <View style={styles.defaultPill}>
              <Ionicons name="checkmark-circle" size={13} color="#FFFFFF" />
              <Text style={styles.defaultPillText}>Default</Text>
            </View>
          )}
        </View>

        <View style={[styles.actions, { borderColor: colors.border }]}>
          {!item.isDefault && (
            <TouchableOpacity
              style={styles.action}
              onPress={() => handleSetDefault(item.id)}
            >
              <Ionicons name="star-outline" size={18} color={colors.textSecondary} />
              <Text style={[styles.actionText, { color: colors.textSecondary }]}>
                Set default
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.action}
            onPress={() => {
              populatePaymentForm(item);
              setEditingPayment(item);
              setShowPaymentModal(true);
            }}
          >
            <Ionicons name="create-outline" size={18} color={colors.primary} />
            <Text style={[styles.actionText, { color: colors.primary }]}>
              Edit
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.action}
            onPress={() => handleDeletePayment(item.id)}
          >
            <Ionicons name="trash-outline" size={18} color={SEMANTIC.danger} />
            <Text style={[styles.actionText, { color: SEMANTIC.danger }]}>
              Remove
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
    },
    [styles, colors, handleSetDefault, handleDeletePayment, populatePaymentForm, setEditingPayment, setShowPaymentModal],
  );

  const defaultMethod = paymentMethods.find(p => p.isDefault);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Payment Methods" />

      <ModalFlatList
        data={paymentMethods}
        keyExtractor={item => item.id}
        renderItem={renderPaymentItem}
        contentContainerStyle={styles.listContent}
        initialNumToRender={6}
        removeClippedSubviews={true}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          paymentMethods.length > 0 ? (
            <View style={styles.summary}>
              <Text style={[styles.summaryTitle, { color: colors.text }]}>
                {paymentMethods.length}{' '}
                {paymentMethods.length === 1 ? 'method' : 'methods'} saved
              </Text>
              <Text style={[styles.summarySub, { color: colors.textSecondary }]}>
                {defaultMethod
                  ? `Default: ${defaultMethod.cardType} •••• ${defaultMethod.lastFourDigits}`
                  : 'No default method selected'}
              </Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <EmptyState
            icon="card-outline"
            title="No payment methods saved"
            subtitle="Add a card to check out faster and more securely."
          />
        }
      />

      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <Button
          title="Add Payment Method"
          leftIcon={<Ionicons name="add" size={20} color={colors.primaryText} />}
          onPress={() => {
            resetPaymentForm();
            setShowPaymentModal(true);
          }}
        />
      </View>

      <ModalSheet
        visible={showPaymentModal}
        onClose={() => {
          setShowPaymentModal(false);
          resetPaymentForm();
        }}
        title={editingPayment ? 'Edit Payment Method' : 'Add Payment Method'}
      >
        <KeyboardScreen contentContainerStyle={{ padding: SPACING.lg }}>
          <View style={[styles.card, { backgroundColor: previewBrand.color }]}>
            <View style={styles.cardTop}>
              <View style={styles.chip}>
                <View style={styles.chipLine} />
                <View style={styles.chipLine} />
              </View>
              <Ionicons name={previewBrand.icon} size={26} color="#FFFFFF" />
            </View>
            <Text style={styles.cardNumber}>{maskNumber(previewNumber)}</Text>
            <View style={styles.cardBottom}>
              <View style={styles.cardField}>
                <Text style={styles.cardLabel}>Card Holder</Text>
                <Text style={styles.cardValue} numberOfLines={1}>
                  {payCardHolder.trim().toUpperCase() || 'YOUR NAME'}
                </Text>
              </View>
              <View style={styles.cardField}>
                <Text style={styles.cardLabel}>Expires</Text>
                <Text style={styles.cardValue}>
                  {payExpiryMonth || '--'}/{payExpiryYear || '--'}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.form}>
            <InputField
              label="Cardholder Name"
              type="name"
              value={payCardHolder}
              onChangeText={text => {
                setPayCardHolder(text);
                if (errors.cardHolder) setErrors(e => ({ ...e, cardHolder: undefined }));
              }}
              placeholder="e.g. John Doe"
              autoCapitalize="words"
              error={errors.cardHolder}
            />

            <InputField
              label="Card Number"
              type="number"
              value={payCardNumber}
              onChangeText={text => {
                setPayCardNumber(formatCardNumber(text));
                if (errors.cardNumber) setErrors(e => ({ ...e, cardNumber: undefined }));
              }}
              placeholder="1234 5678 9012 3456"
              keyboardType="number-pad"
              maxLength={19}
              error={errors.cardNumber}
            />

            {showCardHint && (
              <Text style={[styles.cardHint, { color: colors.primary }]}>
                {getCardType(cardDigits)} detected
              </Text>
            )}

            <Text style={styles.sectionLabel}>Expiry Date</Text>
            <View style={styles.expiryRow}>
              <View style={styles.expiryField}>
                <InputField
                  label="MM"
                  type="number"
                  value={payExpiryMonth}
                  onChangeText={text => {
                    setPayExpiryMonth(text);
                    if (errors.expiryMonth)
                      setErrors(e => ({ ...e, expiryMonth: undefined }));
                  }}
                  placeholder="MM"
                  keyboardType="number-pad"
                  maxLength={2}
                  error={errors.expiryMonth}
                />
              </View>
              <View style={styles.expiryField}>
                <InputField
                  label="YY"
                  type="number"
                  value={payExpiryYear}
                  onChangeText={text => {
                    setPayExpiryYear(text);
                    if (errors.expiryYear)
                      setErrors(e => ({ ...e, expiryYear: undefined }));
                  }}
                  placeholder="YY"
                  keyboardType="number-pad"
                  maxLength={2}
                  error={errors.expiryYear}
                />
              </View>
            </View>

            <View style={[styles.toggleRow, { borderColor: colors.border }]}>
              <View>
                <Text style={[styles.toggleText, { color: colors.text }]}>
                  Set as default
                </Text>
                <Text
                  style={[styles.toggleSub, { color: colors.textSecondary }]}
                >
                  Use this card for future checkouts
                </Text>
              </View>
              <Switch
                value={payIsDefault}
                onValueChange={setPayIsDefault}
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>
            <Button
              title="Save Payment Method"
              onPress={handleSavePaymentMethod}
              loading={saving}
              disabled={saving}
            />
          </View>
        </KeyboardScreen>
      </ModalSheet>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
    },
    summary: {
      marginBottom: SPACING.lg,
    },
    summaryTitle: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
    },
    summarySub: {
      fontSize: FONT_SIZE.md,
      marginTop: SPACING.xs,
    },
    listContent: {
      padding: SPACING.screen,
      flexGrow: 1,
    },
    cardWrap: {
      marginBottom: SPACING.lg,
    },
    card: {
      borderRadius: RADIUS.lg,
      padding: SPACING.lg,
      minHeight: 170,
      justifyContent: 'space-between',
      ...shadow(3),
    },
    cardTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    chip: {
      width: 38,
      height: 28,
      borderRadius: RADIUS.xs,
      backgroundColor: 'rgba(255,255,255,0.85)',
      padding: SPACING.xs,
      justifyContent: 'space-between',
    },
    chipLine: {
      height: 1.5,
      backgroundColor: 'rgba(0,0,0,0.35)',
      borderRadius: 1,
    },
    cardNumber: {
      color: '#FFFFFF',
      fontSize: FONT_SIZE['2xl'],
      fontWeight: FONT_WEIGHT.bold,
      letterSpacing: 2,
      marginTop: SPACING.md,
    },
    cardBottom: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    cardField: {
      flex: 1,
      marginRight: SPACING.md,
    },
    cardLabel: {
      color: 'rgba(255,255,255,0.7)',
      fontSize: FONT_SIZE.xs,
      letterSpacing: 1,
      textTransform: 'uppercase',
    },
    cardValue: {
      color: '#FFFFFF',
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
      marginTop: SPACING.xxs,
    },
    defaultPill: {
      position: 'absolute',
      top: SPACING.lg,
      left: SPACING.lg,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(0,0,0,0.25)',
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xxs,
      borderRadius: RADIUS.pill,
    },
    defaultPillText: {
      color: '#FFFFFF',
      fontSize: FONT_SIZE.xs,
      fontWeight: FONT_WEIGHT.bold,
      marginLeft: SPACING.xxs,
    },
    actions: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      alignItems: 'center',
      borderWidth: 1,
      borderTopWidth: 0,
      borderBottomLeftRadius: RADIUS.md,
      borderBottomRightRadius: RADIUS.md,
      backgroundColor: colors.surface,
    },
    action: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: SPACING.md,
    },
    actionText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
      marginLeft: SPACING.xs,
    },
    footer: {
      paddingHorizontal: SPACING.screen,
      paddingVertical: SPACING.md,
      borderTopWidth: 1,
    },
    cardHint: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.semibold,
      marginTop: -SPACING.xs,
      marginBottom: SPACING.sm,
    },
    form: {
      marginTop: SPACING.md,
    },
    sectionLabel: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.bold,
      letterSpacing: 1,
      color: colors.textSecondary,
      marginTop: SPACING.sm,
      marginBottom: SPACING.xs,
    },
    expiryRow: {
      flexDirection: 'row',
      gap: SPACING.sm,
    },
    expiryField: {
      flex: 1,
    },
    toggleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderWidth: 1,
      borderRadius: RADIUS.md,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.md,
      marginVertical: SPACING.md,
    },
    toggleText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    toggleSub: {
      fontSize: FONT_SIZE.sm,
      marginTop: SPACING.xxs,
    },
  });

export default PaymentMethodsScreen;
