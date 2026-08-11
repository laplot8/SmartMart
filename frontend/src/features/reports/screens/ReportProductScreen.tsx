import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import ScreenHeader from '../../../components/common/ScreenHeader';
import Button from '../../../components/buttons/Button';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import { showToast } from '../../../utils/toast';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { useAuth } from '../../../context/AuthContext';
import { logger } from '../../../utils/logger';
import {
  reportApi,
  ApiReport,
  ReportCategory,
  REPORT_CATEGORY_OPTIONS,
  reportCategoryLabel,
} from '../api/reportApi';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'ReportProduct'>;

const getErrorMessage = (e: any): string =>
  e?.response?.data?.error?.message || e?.message || 'Something went wrong';

const ReportProductScreen = ({ route, navigation }: Props) => {
  const { productId, productName } = route.params;
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { isAuthenticated } = useAuth();
  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pastReports, setPastReports] = useState<ApiReport[]>([]);
  const [loadingPast, setLoadingPast] = useState(true);

  const fetchPastReports = useCallback(async () => {
    if (!isAuthenticated) {
      setLoadingPast(false);
      return;
    }
    try {
      setLoadingPast(true);
      const res = await reportApi.mine();
      const forThisProduct = res.data.reports.filter((r) => {
        const pid =
          typeof r.productId === 'string' ? r.productId : r.productId?._id;
        return pid === productId;
      });
      setPastReports(forThisProduct);
    } catch (e) {
      logger.error('ReportProductScreen: fetchPastReports error', e);
    } finally {
      setLoadingPast(false);
    }
  }, [productId, isAuthenticated]);

  useEffect(() => {
    fetchPastReports();
  }, [fetchPastReports]);

  const handleSubmit = async () => {
    if (!isAuthenticated) {
      showAlert({
        title: 'Login Required',
        message: 'Please login or create an account to report a product.',
        variant: 'default',
        actions: [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Sign In',
            onPress: () => navigation.navigate('Login', { from: 'ReportProduct', returnTo: 'ProductDetail' }),
          },
        ],
      });
      return;
    }
    if (!category) {
      showToast.error('Please select what this report is about');
      return;
    }
    if (!reason.trim()) {
      showToast.error('Please describe the issue');
      return;
    }
    setSubmitting(true);
    try {
      await reportApi.create(productId, category, reason.trim());
      showToast.success('Your report has been received — our team will review it.');
      setCategory(null);
      setReason('');
      fetchPastReports();
    } catch (e) {
      const message = getErrorMessage(e);
      if (message.includes('purchased')) {
        showToast.error('You can only report the quality of products you have purchased');
      } else {
        showToast.error(message);
      }
      logger.error('ReportProductScreen: create report error', e);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Report Product" />
      <KeyboardScreen contentContainerStyle={styles.content}>
        <Text style={[styles.productName, { color: colors.text }]}>{productName}</Text>
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          Tell us what's wrong with this listing. Our team and the seller will be notified.
        </Text>

        <Text style={[styles.label, { color: colors.text }]}>What is this report about?</Text>
        {REPORT_CATEGORY_OPTIONS.map((option) => {
          const selected = category === option.value;
          return (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.categoryRow,
                { borderColor: selected ? colors.primary : colors.border, backgroundColor: colors.card },
              ]}
              onPress={() => setCategory(option.value)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={selected ? 'radio-button-on' : 'radio-button-off'}
                size={20}
                color={selected ? colors.primary : colors.textSecondary}
              />
              <Text style={[styles.categoryLabel, { color: colors.text }]}>{option.label}</Text>
            </TouchableOpacity>
          );
        })}
        {category && REPORT_CATEGORY_OPTIONS.find((o) => o.value === category)?.requiresPurchase && (
          <View style={[styles.purchaseNotice, { backgroundColor: SEMANTIC.warning + '18' }]}>
            <Text style={[styles.purchaseNoticeText, { color: SEMANTIC.warning }]}>
              You can only report the quality of products you've purchased. For anything else about
              this listing, pick a different category above.
            </Text>
          </View>
        )}

        <Text style={[styles.label, { color: colors.text }]}>Describe the issue</Text>
        <TextInput
          style={[styles.reasonInput, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
          placeholder="Describe the issue..."
          placeholderTextColor={colors.textSecondary}
          value={reason}
          onChangeText={setReason}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
        />
        <Button title="Submit Report" onPress={handleSubmit} loading={submitting} disabled={submitting} />

        {loadingPast ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: SPACING.xl }} />
        ) : pastReports.length > 0 ? (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Your Reports on This Product</Text>
            {pastReports.map((report) => (
              <View key={report._id} style={[styles.reportCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.reportHeaderRow}>
                  <Text style={[styles.reportStatus, { color: report.status === 'open' ? SEMANTIC.warning : SEMANTIC.success }]}>
                    {report.status === 'open' ? 'Under Review' : 'Resolved'}
                  </Text>
                  <Text style={[styles.reportDate, { color: colors.textSecondary }]}>
                    {new Date(report.createdAt).toLocaleDateString()}
                  </Text>
                </View>
                <Text style={[styles.categoryTag, { color: colors.textSecondary }]}>
                  {reportCategoryLabel(report.category)}
                </Text>
                {report.messages.map((msg, idx) => (
                  <View key={idx} style={styles.messageRow}>
                    <Text style={[styles.messageFrom, { color: colors.textSecondary }]}>
                      {msg.from === 'customer' ? 'You' : msg.from === 'seller' ? 'Seller' : 'Support'}
                    </Text>
                    <Text style={[styles.messageText, { color: colors.text }]}>{msg.text}</Text>
                  </View>
                ))}
              </View>
            ))}
          </>
        ) : null}
      </KeyboardScreen>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen, paddingBottom: SPACING.xxxl },
    productName: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.xs },
    hint: { fontSize: FONT_SIZE.md, marginBottom: SPACING.lg },
    label: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.sm, marginTop: SPACING.md },
    categoryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      borderWidth: 1,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      marginBottom: SPACING.sm,
    },
    categoryLabel: { fontSize: FONT_SIZE.md, flex: 1 },
    purchaseNotice: { borderRadius: RADIUS.md, padding: SPACING.md, marginBottom: SPACING.md },
    purchaseNoticeText: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
    categoryTag: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.xs },
    reasonInput: {
      borderRadius: RADIUS.md,
      borderWidth: 1,
      padding: SPACING.md,
      minHeight: 120,
      fontSize: FONT_SIZE.lg,
      marginBottom: SPACING.md,
    },
    sectionTitle: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold, marginTop: SPACING.xl, marginBottom: SPACING.md },
    reportCard: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md, ...shadow(1) },
    reportHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: SPACING.sm },
    reportStatus: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold },
    reportDate: { fontSize: FONT_SIZE.sm },
    messageRow: { marginTop: SPACING.sm },
    messageFrom: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.xxs },
    messageText: { fontSize: FONT_SIZE.md },
  });

export default ReportProductScreen;
