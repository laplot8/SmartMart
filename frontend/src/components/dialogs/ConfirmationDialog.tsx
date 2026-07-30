import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC, shadow } from '../../app/theme/design';
import Button from '../buttons/Button';

interface ConfirmationDialogProps {
  visible: boolean;
  title?: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'danger' | 'warning';
  onConfirm: () => void;
  onCancel?: () => void;
  loading?: boolean;
  destructive?: boolean;
}

const ConfirmationDialog = ({
  visible,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'default',
  onConfirm,
  onCancel,
  loading = false,
  destructive = false,
}: ConfirmationDialogProps) => {
  const { colors } = useTheme();

  const confirmVariant = destructive ? 'danger' : variant === 'danger' ? 'danger' : 'primary';
  const confirmColor = variant === 'danger' ? SEMANTIC.danger : variant === 'warning' ? SEMANTIC.warning : colors.primary;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => onCancel?.()}>
      <View style={styles.overlay}>
        <View style={[styles.dialog, { backgroundColor: colors.card }, shadow(3)]}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
          <View style={styles.actions}>
            {onCancel ? (
              <Button title={cancelLabel} onPress={onCancel} variant="secondary" style={{ flex: 1 }} />
            ) : null}
            <Button
              title={confirmLabel}
              onPress={onConfirm}
              variant={confirmVariant}
              loading={loading}
              disabled={loading}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    borderRadius: RADIUS.lg,
    padding: SPACING.xl,
  },
  title: {
    fontSize: FONT_SIZE['2xl'],
    fontWeight: FONT_WEIGHT.bold,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
  message: {
    fontSize: FONT_SIZE.md,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: SPACING.lg,
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
});

export default ConfirmationDialog;