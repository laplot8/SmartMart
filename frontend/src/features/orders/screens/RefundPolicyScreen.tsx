import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'RefundPolicy'>;

interface PolicySection {
  icon: string;
  title: string;
  body: string;
}

// The refund window is per-product (set by the seller, shown on every
// product's detail page) — never a single fixed number app-wide, so the
// copy here deliberately never states a specific day count.
const SECTIONS: PolicySection[] = [
  {
    icon: 'time-outline',
    title: 'Refund Window',
    body:
      'Each product has its own refund window, set by the seller and shown on the product’s detail page (for example, "7-day refund window after delivery"). The window starts counting from the day your order is marked delivered — not the day you placed it. Once a product’s window has passed, a refund can no longer be requested for that order, so it’s worth checking the window before you buy if it matters to you.',
  },
  {
    icon: 'checkmark-circle-outline',
    title: 'What Qualifies',
    body:
      'You can request a refund for items that arrive damaged or defective, are the wrong item, don’t match their description, are missing parts, fall short on quality, or arrived unreasonably late. Pick the category that best matches your situation and describe the issue — clear details (and photos, if you have them) help our team review your request faster.',
  },
  {
    icon: 'reload-outline',
    title: 'One Chance to Re-Request',
    body:
      'If your first refund request is reviewed and not approved, you get exactly one more chance to submit a new request for the same order (still within the product’s refund window). A second rejection, or any approval, ends the refund process for that order.',
  },
  {
    icon: 'card-outline',
    title: 'How Refunds Are Paid',
    body:
      'Approved refunds are returned using your original payment method. Processing typically takes 3–5 business days after approval, though your bank or card provider may take a little longer to reflect it.',
  },
  {
    icon: 'shield-checkmark-outline',
    title: 'Fair Use',
    body:
      'Refund requests are reviewed individually. Reports or refund requests found to be inaccurate or made in bad faith may affect your account’s standing — we ask that every request be a genuine, accurate account of what happened with your order.',
  },
];

const RefundPolicyScreen = ({}: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Refund Policy" />
      <ModalScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.intro, { color: colors.textSecondary }]}>
          This policy explains how refunds work on SmartMart. It applies to every order, though the exact
          refund window varies by product.
        </Text>

        {SECTIONS.map((section) => (
          <View key={section.title} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.cardHeader}>
              <View style={[styles.iconBox, { backgroundColor: colors.primary + '18' }]}>
                <Ionicons name={section.icon as any} size={18} color={colors.primary} />
              </View>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{section.title}</Text>
            </View>
            <Text style={[styles.cardBody, { color: colors.textSecondary }]}>{section.body}</Text>
          </View>
        ))}

        <Text style={[styles.footer, { color: colors.textSecondary }]}>
          Questions about a specific order? Reach out from your Order Details screen and our support team
          will help.
        </Text>
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen, paddingBottom: SPACING.xxxl },
    intro: {
      fontSize: FONT_SIZE.md,
      lineHeight: 20,
      marginBottom: SPACING.lg,
    },
    card: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: SPACING.md,
      marginBottom: SPACING.md,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: SPACING.sm,
    },
    iconBox: {
      width: 32,
      height: 32,
      borderRadius: RADIUS.sm,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACING.sm,
    },
    cardTitle: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
      flex: 1,
    },
    cardBody: {
      fontSize: FONT_SIZE.sm,
      lineHeight: 20,
    },
    footer: {
      fontSize: FONT_SIZE.sm,
      lineHeight: 20,
      textAlign: 'center',
      marginTop: SPACING.md,
    },
  });

export default RefundPolicyScreen;
