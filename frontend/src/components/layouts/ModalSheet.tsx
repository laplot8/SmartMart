import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  StyleSheet,
  useWindowDimensions,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';

interface ModalSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  right?: React.ReactNode;
}

const ModalSheet = ({
  visible,
  onClose,
  title,
  children,
  right,
}: ModalSheetProps) => {
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const showHeader = !!title || !!right;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              maxHeight: height * 0.92,
            },
          ]}
        >
          {showHeader && (
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={onClose}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
              {title ? (
                <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
              ) : (
                <View style={styles.titleSpacer} />
              )}
              <View style={styles.headerRight}>{right}</View>
            </View>
          )}
          {/* Keyboard-avoidance is scoped to just this body area (below the
              header) so only the inner content shrinks/scrolls when the
              keyboard opens — the sheet's position and header never move. */}
          <KeyboardAvoidingView style={styles.body} behavior="padding">
            <SafeAreaView style={styles.bodyInner} edges={['bottom']}>
              {children}
            </SafeAreaView>
          </KeyboardAvoidingView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    width: '96%',
    height: '60%',
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  closeBtn: {
    padding: SPACING.xxs,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: FONT_SIZE['2xl'],
    fontWeight: FONT_WEIGHT.bold,
  },
  titleSpacer: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  body: {
    flex: 1,
  },
  bodyInner: {
    flex: 1,
    // Default top spacing for modal body content so it never sits flush
    // against the header's bottom border. Callers with content that needs
    // its own top spacing (e.g. their own ScrollView contentContainerStyle)
    // should design around this base gap rather than re-adding their own,
    // to avoid stacking two top paddings.
    paddingTop: SPACING.md,
  },
});

export default ModalSheet;
