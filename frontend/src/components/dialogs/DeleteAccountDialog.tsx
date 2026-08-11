import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { sellerApi } from '../../features/seller/api/sellerApi';
import { logger } from '../../utils/logger';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../app/theme/design';

const CONFIRM_DELAY_SECONDS = 5;

interface DeleteAccountDialogProps {
  visible: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

type Scope = 'account' | 'shop';
type Step = 'choice' | 'reason' | 'confirm';

// Shared by customer Settings and seller Settings. Sellers first pick what
// they're deleting (just the shop, or the whole account); either choice is
// checked against unfinished orders/earnings before a reason can even be
// entered. The final confirm button is deliberately disabled for 5 seconds
// (with a visible countdown) so this can never be a single accidental tap.
const DeleteAccountDialog = ({ visible, onClose, onDeleted }: DeleteAccountDialogProps) => {
  const { colors } = useTheme();
  const { user, deleteAccount } = useAuth();
  const isSeller = user?.role === 'seller';

  const [step, setStep] = useState<Step>('choice');
  const [scope, setScope] = useState<Scope>('account');
  const [checkingEligibility, setCheckingEligibility] = useState(false);
  const [blockReason, setBlockReason] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(CONFIRM_DELAY_SECONDS);
  const [deleting, setDeleting] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!visible) return;
    setStep(isSeller ? 'choice' : 'reason');
    setScope('account');
    setBlockReason(null);
    setReason('');
    setReasonError('');
  }, [visible, isSeller]);

  useEffect(() => {
    if (step !== 'confirm') return;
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
  }, [step]);

  const proceedToReason = async (chosenScope: Scope) => {
    setScope(chosenScope);
    if (!isSeller) {
      setStep('reason');
      return;
    }
    setCheckingEligibility(true);
    setBlockReason(null);
    try {
      const res = await sellerApi.getShopDeletionEligibility();
      if (!res.data.canDelete) {
        setBlockReason(res.data.blockReason || 'You have unfinished business on your shop.');
      }
      setStep('reason');
    } catch (e) {
      logger.error('DeleteAccountDialog: eligibility check error', e);
      setBlockReason('Could not check your shop status. Please try again.');
      setStep('reason');
    } finally {
      setCheckingEligibility(false);
    }
  };

  const handleReasonNext = () => {
    if (!reason.trim()) {
      setReasonError('Please tell us why you are deleting this');
      return;
    }
    setReasonError('');
    setStep('confirm');
  };

  const handleConfirm = async () => {
    if (secondsLeft > 0 || deleting) return;
    setDeleting(true);
    try {
      await deleteAccount(scope, reason.trim());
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
      : scope === 'shop'
        ? 'Delete My Shop'
        : 'Delete Account';

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableWithoutFeedback onPress={() => !deleting && onClose()}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <ScrollView keyboardShouldPersistTaps="handled">
            {step === 'choice' && (
              <>
                <Text style={[styles.title, { color: colors.text }]}>What do you want to delete?</Text>
                <TouchableOpacity
                  style={[styles.choiceBtn, { borderColor: colors.border }]}
                  onPress={() => proceedToReason('shop')}
                  disabled={checkingEligibility}
                >
                  <Text style={[styles.choiceTitle, { color: colors.text }]}>Just My Shop</Text>
                  <Text style={[styles.choiceSubtitle, { color: colors.textSecondary }]}>
                    Stop selling — you keep your customer account and can still log in and shop.
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.choiceBtn, { borderColor: colors.border }]}
                  onPress={() => proceedToReason('account')}
                  disabled={checkingEligibility}
                >
                  <Text style={[styles.choiceTitle, { color: colors.text }]}>My Whole Account</Text>
                  <Text style={[styles.choiceSubtitle, { color: colors.textSecondary }]}>
                    This will also permanently delete your shop and all its products.
                  </Text>
                </TouchableOpacity>
                {checkingEligibility && (
                  <ActivityIndicator color={colors.primary} style={{ marginTop: SPACING.sm }} />
                )}
                <TouchableOpacity onPress={onClose} disabled={checkingEligibility}>
                  <Text style={[styles.cancelLink, { color: colors.textSecondary }]}>Cancel</Text>
                </TouchableOpacity>
              </>
            )}

            {step === 'reason' && (
              <>
                <Text style={[styles.title, { color: colors.text }]}>
                  {scope === 'shop' ? 'Delete My Shop' : 'Delete Account'}
                </Text>
                {blockReason ? (
                  <>
                    <View style={[styles.blockBox, { backgroundColor: SEMANTIC.dangerBg }]}>
                      <Text style={[styles.blockText, { color: SEMANTIC.danger }]}>{blockReason}</Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.cancelBtn, { borderColor: colors.border, marginTop: SPACING.md }]}
                      onPress={onClose}
                    >
                      <Text style={[styles.cancelText, { color: colors.text }]}>OK</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <Text style={[styles.message, { color: colors.textSecondary }]}>
                      Please tell us why — this helps us understand what to improve.
                    </Text>
                    <TextInput
                      style={[
                        styles.reasonInput,
                        { borderColor: reasonError ? SEMANTIC.danger : colors.border, color: colors.text },
                      ]}
                      value={reason}
                      onChangeText={(text) => {
                        setReason(text);
                        if (reasonError) setReasonError('');
                      }}
                      placeholder="Your reason..."
                      placeholderTextColor={colors.textSecondary}
                      multiline
                      numberOfLines={3}
                      maxLength={500}
                    />
                    {reasonError ? (
                      <Text style={[styles.errorText, { color: SEMANTIC.danger }]}>{reasonError}</Text>
                    ) : null}
                    <View style={styles.actions}>
                      <TouchableOpacity
                        style={[styles.cancelBtn, { borderColor: colors.border }]}
                        onPress={onClose}
                      >
                        <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.confirmBtn} onPress={handleReasonNext}>
                        <Text style={styles.confirmText}>Next</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </>
            )}

            {step === 'confirm' && (
              <>
                <Text style={[styles.title, { color: colors.text }]}>
                  {scope === 'shop' ? 'Delete My Shop?' : 'Delete Account?'}
                </Text>
                <Text style={[styles.message, { color: colors.textSecondary }]}>
                  {scope === 'shop'
                    ? "This will schedule your shop for deletion. You'll have 2 days — email support from the email address you log in with if you want it back — after that, your products cannot be recovered."
                    : isSeller
                      ? "This will also permanently delete your shop and all its products. You'll have 2 days — email support from the email address you log in with if you want your account back — after that, your data cannot be recovered."
                      : "This will schedule your account for deletion. You'll have 2 days — email support from the email address you log in with if you want it back — after that, your data cannot be recovered."}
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
              </>
            )}
          </ScrollView>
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
    maxHeight: '80%',
    borderRadius: RADIUS.lg,
    padding: SPACING.xl,
  },
  title: {
    fontSize: FONT_SIZE.xl,
    fontWeight: FONT_WEIGHT.bold,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  message: {
    fontSize: FONT_SIZE.md,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  choiceBtn: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  choiceTitle: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.semibold,
    marginBottom: SPACING.xxs,
  },
  choiceSubtitle: {
    fontSize: FONT_SIZE.sm,
    lineHeight: 18,
  },
  cancelLink: {
    textAlign: 'center',
    fontSize: FONT_SIZE.md,
    marginTop: SPACING.sm,
  },
  blockBox: {
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  blockText: {
    fontSize: FONT_SIZE.md,
    lineHeight: 20,
  },
  reasonInput: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    fontSize: FONT_SIZE.md,
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: SPACING.xs,
  },
  errorText: {
    fontSize: FONT_SIZE.sm,
    marginBottom: SPACING.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.sm,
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
