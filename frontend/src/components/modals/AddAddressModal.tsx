import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Switch,
  StyleSheet,
} from 'react-native';
import ModalSheet from '../layouts/ModalSheet';
import InputField from '../inputs/InputField';
import Button from '../buttons/Button';
import KeyboardScreen from '../layouts/KeyboardScreen';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';
import { Address, AddressLabel } from './types';

interface AddAddressModalProps {
  visible: boolean;
  onClose: () => void;
  initialValue?: Address | null;
  onSave: (address: Omit<Address, 'id'> & { id?: string }) => Promise<void> | void;
}

const LABELS: AddressLabel[] = ['Home', 'Work', 'Other'];

const EMPTY_FORM = {
  label: 'Home' as AddressLabel,
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  zip: '',
  isDefault: false,
};

const AddAddressModal = ({ visible, onClose, initialValue, onSave }: AddAddressModalProps) => {
  const { colors } = useTheme();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setForm(initialValue ? { ...initialValue, line2: initialValue.line2 ?? '' } : EMPTY_FORM);
      setErrors({});
    }
  }, [visible, initialValue]);

  const set = <K extends keyof typeof form>(key: K, val: (typeof form)[K]) =>
    setForm((p) => ({ ...p, [key]: val }));

  const validate = () => {
    const next: Record<string, string> = {};
    if (!form.fullName.trim()) next.fullName = 'Required';
    if (!/^[0-9+()\- ]{7,15}$/.test(form.phone.trim())) next.phone = 'Enter a valid phone number';
    if (!form.line1.trim()) next.line1 = 'Required';
    if (!form.city.trim()) next.city = 'Required';
    if (!form.state.trim()) next.state = 'Required';
    if (!/^[0-9A-Za-z\- ]{3,10}$/.test(form.zip.trim())) next.zip = 'Enter a valid postal code';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      await onSave({ ...form, id: initialValue?.id });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet visible={visible} onClose={onClose} title={initialValue ? 'Edit Address' : 'Add Address'}>
      <KeyboardScreen contentContainerStyle={styles.content}>
        <Text style={[styles.label, { color: colors.text }]}>Address Type</Text>
        <View style={styles.labelRow}>
          {LABELS.map((l) => {
            const selected = form.label === l;
            return (
              <TouchableOpacity
                key={l}
                onPress={() => set('label', l)}
                style={[
                  styles.labelChip,
                  {
                    borderColor: selected ? colors.primary : colors.border,
                  },
                  selected ? { backgroundColor: colors.primary + '1a' } : styles.labelChipTransparent,
                ]}
              >
                <Text style={{ color: selected ? colors.primary : colors.text, fontSize: FONT_SIZE.md }}>
                  {l}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <InputField
          label="Full Name"
          value={form.fullName}
          onChangeText={(t) => set('fullName', t)}
          placeholder="e.g. Alex Rivera"
          type="name"
          error={errors.fullName}
        />
        <InputField
          label="Phone Number"
          value={form.phone}
          onChangeText={(t) => set('phone', t)}
          placeholder="e.g. +1 555 123 4567"
          type="phone"
          error={errors.phone}
        />
        <InputField
          label="Address Line 1"
          value={form.line1}
          onChangeText={(t) => set('line1', t)}
          placeholder="Street address"
          error={errors.line1}
        />
        <InputField
          label="Address Line 2 (optional)"
          value={form.line2}
          onChangeText={(t) => set('line2', t)}
          placeholder="Apartment, suite, etc."
        />
        <View style={styles.row2}>
          <View style={styles.half}>
            <InputField
              label="City"
              value={form.city}
              onChangeText={(t) => set('city', t)}
              placeholder="City"
              type="name"
              error={errors.city}
            />
          </View>
          <View style={styles.half}>
            <InputField
              label="State"
              value={form.state}
              onChangeText={(t) => set('state', t)}
              placeholder="State"
              type="name"
              error={errors.state}
            />
          </View>
        </View>
        <InputField
          label="ZIP / Postal Code"
          value={form.zip}
          onChangeText={(t) => set('zip', t)}
          placeholder="Postal code"
          error={errors.zip}
        />

        <View style={styles.defaultRow}>
          <Text style={[styles.label, { color: colors.text }]}>Set as default address</Text>
          <Switch
            value={form.isDefault}
            onValueChange={(v) => set('isDefault', v)}
            trackColor={{ false: colors.border, true: colors.primary }}
          />
        </View>

        <Button
          title={saving ? 'Saving…' : 'Save Address'}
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
  label: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.medium,
    marginBottom: SPACING.xs,
  },
  labelRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  labelChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  labelChipTransparent: {
    backgroundColor: 'transparent',
  },
  row2: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  half: {
    flex: 1,
  },
  defaultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.sm,
    marginBottom: SPACING.lg,
  },
});

export default AddAddressModal;
