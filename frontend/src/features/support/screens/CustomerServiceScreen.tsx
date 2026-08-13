import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Linking,
  LayoutAnimation,
} from 'react-native';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import { useTheme } from '../../../app/theme/ThemeContext';
import Ionicons from 'react-native-vector-icons/Ionicons';
import ScreenHeader from '../../../components/common/ScreenHeader';
import type { RootStackParamList } from '../../../navigation/AppNavigator';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  FONT_LINE_HEIGHT,
  shadow,
} from '../../../app/theme/design';

const FAQS = [
  {
    q: 'How do I track my order?',
    a: 'Go to My Orders in your Profile and tap on any order to see its current status.',
  },
  {
    q: 'What payment methods are accepted?',
    a: 'We accept credit/debit cards (Visa, Mastercard, Amex) and digital wallets.',
  },
  {
    q: 'How do I return an item?',
    a: 'Contact our Customer Support within 14 days of delivery to initiate a return.',
  },
  {
    q: 'How long does shipping take?',
    a: 'Standard shipping takes 3-5 business days. Express shipping is available at checkout.',
  },
  {
    q: 'Is my data secure?',
    a: 'Yes, we use industry-standard encryption to protect all your personal and payment information.',
  },
];

type Props = NativeStackScreenProps<RootStackParamList, 'CustomerService'>;

const CONTACT_OPTIONS = [
  {
    icon: 'mail-outline',
    title: 'Email Support',
    desc: 'laplot8@gmail.com',
    action: () => Linking.openURL('mailto:laplot8@gmail.com'),
  },
  {
    icon: 'chatbubbles-outline',
    title: 'Live Chat',
    desc: 'Chat with our support team',
    action: () => showAlert({ title: 'Live Chat', message: 'Live chat will be available soon!', variant: 'info' }),
  },
  {
    icon: 'warning-outline',
    title: 'Report an Issue',
    desc: 'Let us know about a problem',
    action: () =>
      showAlert({
        title: 'Report Issue',
        message:
          'Please email us at laplot8@gmail.com with details about the issue you are facing.',
        variant: 'default',
      }),
  },
];

const CustomerServiceScreen = ({}: Props) => {
  const { colors } = useTheme();
  const styles = createStyles();
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const toggleFaq = (index: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedIndex(prev => (prev === index ? null : index));
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Customer Service" />

      <ModalScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          CONTACT US
        </Text>

        <FlatList
          data={CONTACT_OPTIONS}
          keyExtractor={item => item.title}
          scrollEnabled={false}
          initialNumToRender={CONTACT_OPTIONS.length}
          maxToRenderPerBatch={CONTACT_OPTIONS.length}
          removeClippedSubviews={true}
          renderItem={({ item: opt }) => (
            <TouchableOpacity
              style={[styles.listCard, { backgroundColor: colors.surface }]}
              onPress={opt.action}
              activeOpacity={0.8}
            >
              <Ionicons
                name={opt.icon as any}
                size={24}
                color={colors.primary}
                style={styles.optionIcon}
              />
              <View style={styles.optionBody}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  {opt.title}
                </Text>
                <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
                  {opt.desc}
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
          )}
        />

        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          FAQS
        </Text>

        <FlatList
          data={FAQS}
          keyExtractor={item => item.q}
          scrollEnabled={false}
          initialNumToRender={FAQS.length}
          maxToRenderPerBatch={FAQS.length}
          removeClippedSubviews={true}
          renderItem={({ item: faq, index }) => {
            const expanded = expandedIndex === index;
            return (
              <View
                style={[styles.faqItem, { backgroundColor: colors.surface }]}
              >
                <TouchableOpacity
                  style={styles.faqHeader}
                  onPress={() => toggleFaq(index)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.faqQuestion, { color: colors.text }]}>
                    {faq.q}
                  </Text>
                  <Ionicons
                    name={expanded ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
                {expanded && (
                  <Text style={[styles.faqAnswer, { color: colors.textSecondary }]}>
                    {faq.a}
                  </Text>
                )}
              </View>
            );
          }}
        />
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = () =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    content: {
      paddingHorizontal: SPACING.screen,
      paddingBottom: SPACING.xxxl,
    },
    sectionLabel: {
      fontSize: FONT_SIZE.xs,
      fontWeight: FONT_WEIGHT.bold,
      letterSpacing: 1,
      marginTop: SPACING.md,
      marginBottom: SPACING.sm,
    },
    listCard: {
      borderRadius: RADIUS.md,
      padding: SPACING.lg,
      marginBottom: SPACING.sm,
      flexDirection: 'row',
      alignItems: 'center',
      ...shadow(1),
    },
    optionIcon: {
      marginRight: 16,
    },
    optionBody: {
      flex: 1,
    },
    cardTitle: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
    },
    cardDesc: {
      fontSize: FONT_SIZE.md,
      marginTop: SPACING.xxs,
    },
    faqItem: {
      borderRadius: RADIUS.md,
      padding: SPACING.lg,
      marginBottom: SPACING.sm,
      ...shadow(1),
    },
    faqHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.sm,
    },
    faqQuestion: {
      flex: 1,
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
    },
    faqAnswer: {
      fontSize: FONT_SIZE.md,
      lineHeight: FONT_LINE_HEIGHT.normal,
      marginTop: SPACING.xs,
    },
  });

export default CustomerServiceScreen;
