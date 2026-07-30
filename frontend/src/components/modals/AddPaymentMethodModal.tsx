import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Switch,
  StyleSheet,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import ModalSheet from '../layouts/ModalSheet';
import InputField from '../inputs/InputField';
import Button from '../buttons/Button';
import KeyboardScreen from '../layouts/KeyboardScreen';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../app/theme/design';
import { CardBrand } from './types';

interface CardFormValues {
  cardholderName: string;
  cardNumber: string;
  expiry: string;
  cvv: string;
}

interface AddPaymentMethodModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (values: CardFormValues, setAsDefault: boolean) => Promise<void>;
}

const detectBrand = (digits: string): CardBrand => {
  if (/^4/.test(digits)) return 'visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'mastercard';
  if (/^3[47]/.test(digits)) return 'amex';
  return 'unknown';
};

const formatCardNumber = (raw: string, brand: CardBrand) => {
  const digits = raw.replace(/\D/g, '').slice(0, brand === 'amex' ? 15 : 16);
  if (brand === 'amex') {
    return digits.replace(/^(\d{4})(\d{0,6})(\d{0,5})/, (_, a, b, c) =>
      [a, b, c].filter(Boolean).join(' '),
    );
  }
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
};

const formatExpiry = (raw: string) => {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
};

const AddPaymentMethodModal = ({ visible, onClose, onSubmit }: AddPaymentMethodModalProps) => {
  const { colors } = useTheme();
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [setAsDefault, setSetAsDefault] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const digits = cardNumber.replace(/\D/g, '');
  const brand = detectBrand(digits);

  const reset = () => {
    setCardholderName('');
    setCardNumber('');
    setExpiry('');
    setCvv('');
    setSetAsDefault(false);
    setErrors({});
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!cardholderName.trim()) next.cardholderName = 'Required';
    const expectedLen = brand === 'amex' ? 15 : 16;
    if (digits.length !== expectedLen) next.cardNumber = 'Enter a valid card number';
    const [mm, yy] = expiry.split('/');
    if (!mm || !yy || Number(mm) < 1 || Number(mm) > 12 || yy.length !== 2) {
      next.expiry = 'Enter a valid expiry (MM/YY)';
    }
    const expectedCvvLen = brand === 'amex' ? 4 : 3;
    if (cvv.length !== expectedCvvLen) next.cvv = `${expectedCvvLen}-digit code`;
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      await onSubmit({ cardholderName, cardNumber, expiry, cvv }, setAsDefault);
      handleClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet visible={visible} onClose={handleClose} title="Add Payment Method">
      <KeyboardScreen contentContainerStyle={styles.content}>
        <InputField
          label="Cardholder Name"
          value={cardholderName}
          onChangeText={setCardholderName}
          placeholder="Name as shown on card"
          type="name"
          autoCapitalize="words"
          error={errors.cardholderName}
        />

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>Card Number</Text>
          <View
            style={[
              styles.inputRow,
              { borderColor: errors.cardNumber ? SEMANTIC.danger : colors.border, backgroundColor: colors.surface },
            ]}
          >
            <Ionicons name="card-outline" size={18} color={colors.textSecondary} />
            <TextInput
              value={cardNumber}
              onChangeText={(t) => setCardNumber(formatCardNumber(t, detectBrand(t.replace(/\D/g, ''))))}
              placeholder="1234 5678 9012 3456"
              placeholderTextColor={colors.textSecondary}
              keyboardType="number-pad"
              style={[styles.inputInner, { color: colors.text }]}
            />
          </View>
          {errors.cardNumber && (
            <Text style={[styles.errorText, { color: SEMANTIC.danger }]}>{errors.cardNumber}</Text>
          )}
        </View>

        <View style={styles.row2}>
          <View style={styles.half}>
            <Text style={[styles.label, { color: colors.text }]}>Expiry</Text>
            <TextInput
              value={expiry}
              onChangeText={(t) => setExpiry(formatExpiry(t))}
              placeholder="MM/YY"
              placeholderTextColor={colors.textSecondary}
              keyboardType="number-pad"
              style={[
                styles.input,
                { borderColor: errors.expiry ? SEMANTIC.danger : colors.border, backgroundColor: colors.surface, color: colors.text },
              ]}
            />
            {errors.expiry && (
              <Text style={[styles.errorText, { color: SEMANTIC.danger }]}>{errors.expiry}</Text>
            )}
          </View>
          <View style={styles.half}>
            <Text style={[styles.label, { color: colors.text }]}>CVV</Text>
            <TextInput
              value={cvv}
              onChangeText={(t) => setCvv(t.replace(/\D/g, '').slice(0, brand === 'amex' ? 4 : 3))}
              placeholder={brand === 'amex' ? '1234' : '123'}
              placeholderTextColor={colors.textSecondary}
              keyboardType="number-pad"
              secureTextEntry
              style={[
                styles.input,
                { borderColor: errors.cvv ? SEMANTIC.danger : colors.border, backgroundColor: colors.surface, color: colors.text },
              ]}
            />
            {errors.cvv && (
              <Text style={[styles.errorText, { color: SEMANTIC.danger }]}>{errors.cvv}</Text>
            )}
          </View>
        </View>

        <View style={styles.defaultRow}>
          <Text style={[styles.label, { color: colors.text }]}>Set as default payment method</Text>
          <Switch value={setAsDefault} onValueChange={setSetAsDefault} trackColor={{ false: colors.border, true: colors.primary }} />
        </View>

        <View style={styles.secureNote}>
          <Ionicons name="lock-closed-outline" size={14} color={colors.textSecondary} />
          <Text style={[styles.secureText, { color: colors.textSecondary }]}>
            Your card details are encrypted and processed securely — they are never stored on our servers.
          </Text>
        </View>

        <Button
          title={saving ? 'Saving…' : 'Save Card'}
          onPress={handleSave}
          loading={saving}
          disabled={saving}
        />
      </KeyboardScreen>
    </ModalSheet>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xl,
  },
  field: {
    marginBottom: SPACING.md,
  },
  label: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.medium,
    marginBottom: SPACING.xs,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  inputInner: {
    flex: 1,
    fontSize: FONT_SIZE.lg,
    padding: 0,
  },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    fontSize: FONT_SIZE.lg,
  },
  errorText: {
    fontSize: FONT_SIZE.sm,
    marginTop: 4,
  },
  row2: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  half: {
    flex: 1,
    marginBottom: SPACING.md,
  },
  defaultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.xs,
    marginBottom: SPACING.md,
  },
  secureNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginBottom: SPACING.lg,
  },
  secureText: {
    fontSize: FONT_SIZE.sm,
    flex: 1,
  },
});

export default AddPaymentMethodModal;
