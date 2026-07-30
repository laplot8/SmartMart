import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import ModalSheet from '../layouts/ModalSheet';
import InputField from '../inputs/InputField';
import Button from '../buttons/Button';
import KeyboardScreen from '../layouts/KeyboardScreen';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, FONT_SIZE, SEMANTIC } from '../../app/theme/design';

interface ChangePasswordModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (currentPassword: string, newPassword: string) => Promise<void>;
}

interface FieldState {
  current: string;
  next: string;
  confirm: string;
}

const MIN_LENGTH = 8;

const ChangePasswordModal = ({ visible, onClose, onSubmit }: ChangePasswordModalProps) => {
  const { colors } = useTheme();
  const [fields, setFields] = useState<FieldState>({ current: '', next: '', confirm: '' });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const reset = () => {
    setFields({ current: '', next: '', confirm: '' });
    setError(null);
    setSubmitting(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const validate = (): string | null => {
    if (!fields.current) return 'Enter your current password.';
    if (fields.next.length < MIN_LENGTH) return `New password must be at least ${MIN_LENGTH} characters.`;
    if (!/[0-9]/.test(fields.next) || !/[a-zA-Z]/.test(fields.next)) {
      return 'New password must include letters and numbers.';
    }
    if (fields.next === fields.current) return 'New password must be different from the current one.';
    if (fields.next !== fields.confirm) return "New passwords don't match.";
    return null;
  };

  const handleSubmit = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(fields.current, fields.next);
      handleClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalSheet visible={visible} onClose={handleClose} title="Change Password">
      <KeyboardScreen contentContainerStyle={styles.content}>
        <InputField
          label="Current Password"
          value={fields.current}
          onChangeText={(t) => setFields((p) => ({ ...p, current: t }))}
          placeholder="Enter current password"
          secure
          type="password"
        />
        <InputField
          label="New Password"
          value={fields.next}
          onChangeText={(t) => setFields((p) => ({ ...p, next: t }))}
          placeholder="Enter new password"
          secure
          type="password"
        />
        <InputField
          label="Confirm New Password"
          value={fields.confirm}
          onChangeText={(t) => setFields((p) => ({ ...p, confirm: t }))}
          placeholder="Re-enter new password"
          secure
          type="password"
        />

        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          Use at least {MIN_LENGTH} characters, including letters and numbers.
        </Text>

        {error && (
          <View style={styles.errorRow}>
            <Ionicons name="alert-circle-outline" size={16} color={SEMANTIC.danger} />
            <Text style={[styles.errorText, { color: SEMANTIC.danger }]}>{error}</Text>
          </View>
        )}

        <Button
          title={submitting ? 'Updating…' : 'Update Password'}
          onPress={handleSubmit}
          loading={submitting}
          disabled={submitting}
          style={styles.submitBtn}
        />
      </KeyboardScreen>
    </ModalSheet>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
  },
  hint: {
    fontSize: FONT_SIZE.sm,
    marginBottom: SPACING.md,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  errorText: {
    fontSize: FONT_SIZE.md,
    marginLeft: 6,
    flex: 1,
  },
  submitBtn: {
    marginTop: SPACING.sm,
    marginBottom: SPACING.xl,
  },
});

export default ChangePasswordModal;
