import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../../app/theme/design';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';

type Props = NativeStackScreenProps<RootStackParamList, 'HonorScoreHowItWorks'>;

const RULES = [
  {
    icon: 'close-circle-outline',
    color: '#EF4444',
    title: 'Cancelling an order',
    desc: 'A single cancellation barely dents your score. Repeated cancellations within 30 days escalate quickly: -2, then -4, -6, and -10.',
  },
  {
    icon: 'flag-outline',
    color: '#EF4444',
    title: 'A report you filed gets rejected',
    desc: 'If a report you submitted is reviewed and found invalid or misleading, -8 points.',
  },
  {
    icon: 'checkmark-circle-outline',
    color: '#16A34A',
    title: 'Completing an order cleanly',
    desc: 'When an order is received without being cancelled, both the buyer and the seller earn +1 point, up to a maximum of 100.',
  },
  {
    icon: 'trending-up-outline',
    color: '#16A34A',
    title: 'Gradual recovery over time',
    desc: 'If your score is below 100 and nothing new has happened for 14 days, it automatically recovers +3 points — and keeps recovering every 14 days until it reaches 100.',
  },
  {
    icon: 'warning-outline',
    color: '#EF4444',
    title: 'Low score risk',
    desc: 'If your Honor Score drops below 30, your account may be suspended. Keep it in good standing to avoid interruptions.',
  },
];

const HonorScoreHowItWorksScreen = ({}: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScreenHeader title="How It Works" />
      <ModalScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.intro, { color: colors.textSecondary }]}>
          Your Honor Score reflects your trustworthiness as a SmartMart user — it starts at 100 and
          changes based on your activity below.
        </Text>

        <View style={[styles.rulesCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {RULES.map((rule, i) => (
            <View key={rule.title} style={[styles.ruleRow, i > 0 && { marginTop: SPACING.md }]}>
              <View style={[styles.ruleIconBox, { backgroundColor: rule.color + '18' }]}>
                <Ionicons name={rule.icon as any} size={18} color={rule.color} />
              </View>
              <View style={styles.ruleText}>
                <Text style={[styles.ruleTitle, { color: colors.text }]}>{rule.title}</Text>
                <Text style={[styles.ruleDesc, { color: colors.textSecondary }]}>{rule.desc}</Text>
              </View>
            </View>
          ))}
        </View>
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: SPACING.screen, paddingBottom: SPACING.xxxl },
    intro: {
      fontSize: FONT_SIZE.md,
      lineHeight: 20,
      marginBottom: SPACING.lg,
    },
    rulesCard: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: SPACING.md,
      ...shadow(1),
    },
    ruleRow: { flexDirection: 'row', alignItems: 'flex-start' },
    ruleIconBox: {
      width: 32,
      height: 32,
      borderRadius: RADIUS.sm,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACING.sm,
    },
    ruleText: { flex: 1 },
    ruleTitle: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.xxs },
    ruleDesc: { fontSize: FONT_SIZE.sm, lineHeight: 18 },
  });

export default HonorScoreHowItWorksScreen;
