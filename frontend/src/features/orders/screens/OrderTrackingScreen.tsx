import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import Button from '../../../components/buttons/Button';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
} from '../../../app/theme/design';
import { orderApi } from '../../../features/orders/api/orderApi';

type Props = NativeStackScreenProps<RootStackParamList, 'OrderTracking'>;

const ALL_STEPS = [
  { key: 'placed', label: 'Order Placed', icon: 'checkmark-circle' },
  { key: 'packed', label: 'Packed', icon: 'cube' },
  { key: 'shipped', label: 'Shipped', icon: 'airplane' },
  { key: 'delivered', label: 'Delivered', icon: 'home' },
];

const REFUND_BTN_MAP: Record<string, string> = {
  none: 'Request Refund',
  requested: 'Refund Requested',
  approved: 'Refund Approved',
  rejected: 'Refund Rejected',
  processed: 'Refund Processed',
};

const OrderTrackingScreen = ({ route, navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { orderId } = route.params;
  const [tracking, setTracking] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchTracking = useCallback(async () => {
    try {
      setLoading(true);
      const res = await orderApi.getOrderTracking(orderId);
      setTracking(res.data);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  // Refresh on every focus so returning from the refund screen reflects
  // the latest refund status without a manual pull-to-refresh.
  useFocusEffect(
    useCallback(() => {
      fetchTracking();
    }, [fetchTracking]),
  );

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchTracking();
    }, [fetchTracking]),
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Track Order" />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!tracking) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <ScreenHeader title="Track Order" />
        <View style={styles.centeredPadded}>
          <Text style={[styles.noData, { color: colors.textSecondary }]}>Unable to load tracking information</Text>
        </View>
      </SafeAreaView>
    );
  }

  const activeStepIdx = ALL_STEPS.findIndex(s => s.key === tracking.currentStatus);
  const isCancelled = tracking.cancelled;
  const refundRequestCount = tracking.refundRequestCount ?? 0;
  const isDelivered = tracking.currentStatus === 'delivered' || tracking.currentStatus === 'received';
  // First request, or exactly one re-request after a rejection.
  const canRequestRefund =
    isDelivered &&
    (tracking.refundStatus === 'none' ||
      (tracking.refundStatus === 'rejected' && refundRequestCount < 2));
  const isReRequest = tracking.refundStatus === 'rejected' && canRequestRefund;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Track Order" />
      <ModalScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={[styles.orderInfoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.orderIdText, { color: colors.text }]}>
            Order #{tracking.trackingNumber || orderId.slice(-6)}
          </Text>
          <Text style={[styles.orderDateText, { color: colors.textSecondary }]}>
            {tracking.orderDate} at {tracking.orderTime}
          </Text>
        </View>

        {tracking.refundStatus !== 'none' && (
          <View style={[styles.refundBanner, {
            backgroundColor: tracking.refundStatus === 'approved' || tracking.refundStatus === 'processed'
              ? SEMANTIC.success + '15'
              : tracking.refundStatus === 'rejected'
                ? SEMANTIC.danger + '15'
                : colors.primary + '15',
          }]}>
            <Ionicons
              name={
                tracking.refundStatus === 'approved' || tracking.refundStatus === 'processed'
                  ? 'checkmark-circle'
                  : tracking.refundStatus === 'rejected'
                    ? 'close-circle'
                    : 'time'
              }
              size={20}
              color={
                tracking.refundStatus === 'approved' || tracking.refundStatus === 'processed'
                  ? SEMANTIC.success
                  : tracking.refundStatus === 'rejected'
                    ? SEMANTIC.danger
                    : colors.primary
              }
            />
            <Text style={[styles.refundBannerText, {
              color:
                tracking.refundStatus === 'approved' || tracking.refundStatus === 'processed'
                  ? SEMANTIC.success
                  : tracking.refundStatus === 'rejected'
                    ? SEMANTIC.danger
                    : colors.primary,
            }]}>
              {REFUND_BTN_MAP[tracking.refundStatus] || tracking.refundStatus}
            </Text>
          </View>
        )}

        {isCancelled ? (
          <View style={[styles.cancelledBox, { backgroundColor: SEMANTIC.danger + '15' }]}>
            <Ionicons name="close-circle" size={32} color={SEMANTIC.danger} />
            <Text style={[styles.cancelledText, { color: SEMANTIC.danger }]}>
              This order has been cancelled
            </Text>
          </View>
        ) : (
          <View style={styles.timeline}>
            {ALL_STEPS.map((step, index) => {
              const isActive = index <= activeStepIdx;
              const isCurrent = index === activeStepIdx;
              const stepData = tracking.steps?.find((s: any) => s.key === step.key);
              return (
                <View key={step.key} style={styles.stepRow}>
                  <View style={styles.stepIndicator}>
                    <View
                      style={[
                        styles.stepDot,
                        {
                          backgroundColor: isActive ? colors.primary : colors.border,
                          borderColor: isActive ? colors.primary : colors.border,
                        },
                        isCurrent && styles.currentDot,
                      ]}
                    >
                      <Ionicons
                        name={isActive ? step.icon : 'ellipse-outline'}
                        size={isActive ? 18 : 14}
                        color={isActive ? '#fff' : colors.textSecondary}
                      />
                    </View>
                    {index < ALL_STEPS.length - 1 && (
                      <View
                        style={[
                          styles.stepLine,
                          { backgroundColor: isActive ? colors.primary : colors.border },
                        ]}
                      />
                    )}
                  </View>
                  <View style={styles.stepContent}>
                    <Text
                      style={[
                        styles.stepLabel,
                        { color: isActive ? colors.text : colors.textSecondary },
                        isCurrent && { fontWeight: FONT_WEIGHT.bold },
                      ]}
                    >
                      {step.label}
                    </Text>
                    {stepData?.date ? (
                      <Text style={[styles.stepDate, { color: colors.textSecondary }]}>
                        {stepData.date} at {stepData.time}
                      </Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {canRequestRefund && (
          <View style={styles.refundActionArea}>
            {isReRequest ? (
              <View style={[styles.reRequestHint, { backgroundColor: colors.primary + '12' }]}>
                <Ionicons name="refresh-circle-outline" size={18} color={colors.primary} />
                <Text style={[styles.reRequestHintText, { color: colors.primary }]}>
                  Your previous refund request was not approved. You have one
                  more chance to submit a new request.
                </Text>
              </View>
            ) : null}
            <Button
              title={isReRequest ? 'Request Again' : 'Request Refund'}
              onPress={() => navigation.navigate('RefundRequest', { orderId })}
              variant={isReRequest ? 'primary' : 'secondary'}
            />
          </View>
        )}
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    centeredPadded: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: SPACING.screen },
    content: { padding: SPACING.screen },
    noData: { fontSize: FONT_SIZE.lg, textAlign: 'center' },
    orderInfoCard: {
      borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg,
      marginBottom: SPACING.xl, alignItems: 'center',
    },
    orderIdText: { fontSize: FONT_SIZE['2xl'], fontWeight: FONT_WEIGHT.bold },
    orderDateText: { fontSize: FONT_SIZE.md, marginTop: SPACING.xs },
    refundBanner: {
      flexDirection: 'row', alignItems: 'center', gap: SPACING.sm,
      borderRadius: RADIUS.lg, padding: SPACING.md,
      marginBottom: SPACING.lg,
    },
    refundBannerText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    cancelledBox: {
      borderRadius: RADIUS.lg, padding: SPACING.xl, alignItems: 'center', gap: SPACING.md,
    },
    cancelledText: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold, textAlign: 'center' },
    timeline: { paddingLeft: SPACING.sm },
    stepRow: { flexDirection: 'row', alignItems: 'flex-start' },
    stepIndicator: { alignItems: 'center', width: 40 },
    stepDot: {
      width: 32, height: 32, borderRadius: 16, alignItems: 'center',
      justifyContent: 'center', borderWidth: 2,
    },
    currentDot: { width: 36, height: 36, borderRadius: 18, borderWidth: 3 },
    stepLine: { width: 2, flex: 1, minHeight: 40 },
    stepContent: { flex: 1, paddingLeft: SPACING.md, paddingBottom: SPACING.xl },
    stepLabel: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.semibold },
    stepDate: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    refundActionArea: { marginTop: SPACING.xl },
    reRequestHint: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      marginBottom: SPACING.md,
    },
    reRequestHintText: { flex: 1, fontSize: FONT_SIZE.sm, lineHeight: 18, fontWeight: FONT_WEIGHT.medium },
  });

export default OrderTrackingScreen;
