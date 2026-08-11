import React, { useState, useCallback, useEffect } from 'react';
import { Modal, View, Text, TouchableOpacity, TouchableWithoutFeedback, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../app/theme/ThemeContext';
import { SEMANTIC, SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';

export type AlertVariant =
  | 'default'
  | 'info'
  | 'success'
  | 'error'
  | 'warning'
  | 'question';

export interface AlertAction {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

export interface AlertOptions {
  title?: string;
  message?: string;
  
  icon?: string;
  variant?: AlertVariant;
  actions?: AlertAction[];
  
  onRequestClose?: () => void;
}

const VARIANT_META: Record<
  AlertVariant,
  { color: string; icon: string }
> = {
  default: { color: '#4A90E2', icon: 'information-circle-outline' },
  info: { color: SEMANTIC.info, icon: 'information-circle-outline' },
  success: { color: SEMANTIC.success, icon: 'checkmark-circle-outline' },
  error: { color: SEMANTIC.danger, icon: 'alert-circle-outline' },
  warning: { color: SEMANTIC.warning, icon: 'warning-outline' },
  question: { color: '#8B5CF6', icon: 'help-circle-outline' },
};


let alertRef: { show: (opts: AlertOptions) => void } | null = null;

export const showAlert = (opts: AlertOptions) => {
  if (alertRef) alertRef.show(opts);
  else console.warn('[showAlert] AlertRoot is not mounted');
};

export const AlertRoot = () => {
  const { colors } = useTheme();
  const [options, setOptions] = useState<AlertOptions | null>(null);
  const [visible, setVisible] = useState(false);

  const show = useCallback((opts: AlertOptions) => {
    setOptions(opts);
    setVisible(true);
  }, []);

  useEffect(() => {
    alertRef = { show };
    return () => {
      alertRef = null;
    };
  }, [show]);

  const close = useCallback(() => setVisible(false), []);

  const handleDismiss = useCallback(() => {
    const cancel = options?.actions?.find(a => a.style === 'cancel');
    close();
    cancel?.onPress?.();
  }, [options, close]);

  if (!options) return null;

  const variant = options.variant ?? 'default';
  const meta = VARIANT_META[variant];
  const actions =
    options.actions && options.actions.length > 0
      ? options.actions
      : [{ text: 'OK' }];
  const isSingle = actions.length === 1;
  const isRow = actions.length === 2;
  const iconName = options.icon ?? meta.icon;

  const renderActions = () =>
    actions.map((action, index) => {
      const isCancel = action.style === 'cancel';
      const fill = isCancel
        ? colors.border
        : action.style === 'destructive'
        ? SEMANTIC.danger
        : meta.color;
      const textColor = isCancel ? colors.text : '#FFFFFF';

      return (
        <TouchableOpacity
          key={`${action.text}-${index}`}
          style={[
            styles.actionBtn,
            { backgroundColor: fill },
            isSingle && styles.actionSingle,
            !isSingle && styles.actionRowItem,
            !isSingle && !isRow && styles.actionStacked,
          ]}
          onPress={() => {
            action.onPress?.();
            close();
          }}
          activeOpacity={0.8}
        >
          <Text style={[styles.actionText, { color: textColor }]}>
            {action.text}
          </Text>
        </TouchableOpacity>
      );
    });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleDismiss}
    >
      <View style={styles.overlay}>
        <TouchableWithoutFeedback onPress={handleDismiss}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <View
            style={[styles.iconCircle, { backgroundColor: meta.color + '18' }]}
          >
            <Ionicons name={iconName} size={30} color={meta.color} />
          </View>
          {options.title ? (
            <Text style={[styles.title, { color: colors.text }]}>
              {options.title}
            </Text>
          ) : null}
          {options.message ? (
            <Text style={[styles.message, { color: colors.textSecondary }]}>
              {options.message}
            </Text>
          ) : null}
          <View
            style={[
              styles.actions,
              isSingle ? styles.actionsColumn : styles.actionsRow,
            ]}
          >
            {renderActions()}
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default AlertRoot;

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
    alignItems: 'center',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  title: {
    fontSize: FONT_SIZE['2xl'],
    fontWeight: FONT_WEIGHT.bold,
    color: '#111111',
    textAlign: 'center',
  },
  message: {
    fontSize: FONT_SIZE.md,
    color: '#555555',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: SPACING.xs,
  },
  actions: {
    width: '100%',
    marginTop: SPACING.xl,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.sm,
  },
  actionsColumn: {
    flexDirection: 'column',
  },
  actionBtn: {
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionSingle: {
    alignSelf: 'stretch',
  },
  actionRowItem: {
    flex: 0,
  },
  actionStacked: {
    marginBottom: SPACING.sm,
  },
  actionText: {
    fontSize: FONT_SIZE.lg,
    fontWeight: FONT_WEIGHT.semibold,
    textAlign: 'center',
  },
});
