import React, { useImperativeHandle, useState } from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet, useWindowDimensions } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';
import Ionicons from 'react-native-vector-icons/Ionicons';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  snapPoints?: number[];
  enableDismissOnClose?: boolean;
}

export interface BottomSheetRef {
  open: () => void;
  close: () => void;
  toggle: () => void;
}

const BottomSheetModal = React.forwardRef<BottomSheetRef, BottomSheetProps>(({
  visible,
  onClose,
  title,
  children,
  snapPoints = [0.5, 0.75, 0.95],
  enableDismissOnClose = true,
}, ref) => {
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const [currentSnapIndex, _setCurrentSnapIndex] = useState(0);

  useImperativeHandle(ref, () => ({
    open: () => { },
    close: () => onClose(),
    toggle: () => { },
  }));

  const snapHeight = height * snapPoints[currentSnapIndex];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={enableDismissOnClose ? onClose : undefined}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={enableDismissOnClose ? onClose : undefined}>
        <View style={[styles.sheet, { backgroundColor: colors.card, height: snapHeight, borderColor: colors.border }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          {title ? (
            <View style={styles.header}>
              <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
              <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          ) : null}
          <View style={styles.body}>
            {children}
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
});

BottomSheetModal.displayName = 'BottomSheetModal';

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: SPACING.sm,
    marginBottom: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  title: {
    fontSize: FONT_SIZE.xl,
    fontWeight: FONT_WEIGHT.bold,
  },
  body: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    // Default top spacing so body content never sits flush against the
    // handle/header above it, mirroring ModalSheet's body default.
    paddingTop: SPACING.md,
  },
});

export default BottomSheetModal;