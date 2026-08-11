import React, { useEffect, useRef, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, TouchableWithoutFeedback, StyleSheet } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { logger } from '../../utils/logger';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../app/theme/design';

const CONFIRM_DELAY_SECONDS = 5;

interface DeleteAccountDialogProps {
  visible: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

// Shared by customer Settings and seller Settings — the confirm button is
// deliberately disabled for 5 seconds (with a visible countdown) so account
// deletion can never be a single accidental tap.
const DeleteAccountDialog = ({ visible, onClose, onDeleted }: DeleteAccountDialogProps) => {
  const { colors } = useTheme();
  const { deleteAccount } = useAuth();
  const [secondsLeft, setSecondsLeft] = useState(CONFIRM_DELAY_SECONDS);
  const [deleting, setDeleting] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!visible) return;
    setSecondsLeft(CONFIRM_DELAY_SECONDS);
    intervalRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [visible]);

  const handleConfirm = async () => {
    if (secondsLeft > 0 || deleting) return;
    setDeleting(true);
    try {
      await deleteAccount();
      onDeleted();
    } catch (e) {
      logger.error('DeleteAccountDialog: deleteAccount error', e);
    } finally {
      setDeleting(false);
    }
  };

  const confirmLabel = deleting
    ? 'Deleting...'
    : secondsLeft > 0
      ? `Confirm (${secondsLeft})`
      : 'Delete Account';

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableWithoutFeedback onPress={() => !deleting && onClose()}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <Text style={[styles.title, { color: colors.text }]}>Delete Account</Text>
          <Text style={[styles.message, { color: colors.textSecondary }]}>
            This will schedule your account for deletion. You'll have 2 days to contact our support
            team if you want your account back — after that, your data cannot be recovered.
          </Text>
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: colors.border }]}
              onPress={onClose}
              disabled={deleting}
            >
              <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmBtn, (secondsLeft > 0 || deleting) && styles.confirmBtnDisabled]}
              onPress={handleConfirm}
              disabled={secondsLeft > 0 || deleting}
            >
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default DeleteAccountDialog;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: RADIUS.lg,
    padding: SPACING.xl,
  },
  title: {
    fontSize: FONT_SIZE.xl,
    fontWeight: FONT_WEIGHT.bold,
    marginBottom: SPACING.xs,
    textAlign: 'center',
  },
  message: {
    fontSize: FONT_SIZE.md,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  cancelBtn: {
    flex: 1,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.semibold,
  },
  confirmBtn: {
    flex: 1,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: SEMANTIC.danger,
    alignItems: 'center',
  },
  confirmBtnDisabled: {
    opacity: 0.5,
  },
  confirmText: {
    color: '#fff',
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.bold,
  },
});
