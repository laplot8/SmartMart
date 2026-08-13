import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import InputField from '../../../components/inputs/InputField';
import Dropdown from '../../../components/forms/Dropdown';
import Button from '../../../components/buttons/Button';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { showToast } from '../../../utils/toast';
import { orderApi, CancelCategory } from '../api/orderApi';
import { logger } from '../../../utils/logger';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'CancelOrder'>;

const CANCEL_REASONS: { label: string; value: CancelCategory }[] = [
  { label: 'Changed my mind', value: 'changed_mind' },
  { label: 'Found a better price elsewhere', value: 'found_better_price' },
  { label: 'Ordered by mistake', value: 'ordered_by_mistake' },
  { label: 'Delivery is taking too long', value: 'shipping_too_slow' },
  { label: 'Other', value: 'other' },
];

const SectionCard = ({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) => {
  const { colors } = useTheme();
  return (
    <View style={[sectionCardStyles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={sectionCardStyles.cardHeader}>
        <View style={[sectionCardStyles.cardIconBox, { backgroundColor: colors.primary + '18' }]}>
          <Ionicons name={icon} size={16} color={colors.primary} />
        </View>
        <View style={sectionCardStyles.cardHeaderText}>
          <Text style={[sectionCardStyles.cardTitle, { color: colors.text }]}>{title}</Text>
          {subtitle ? (
            <Text style={[sectionCardStyles.cardSubtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
          ) : null}
        </View>
      </View>
      {children}
    </View>
  );
};

const sectionCardStyles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    ...shadow(1),
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  cardIconBox: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.xs,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  cardHeaderText: { flex: 1 },
  cardTitle: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold },
  cardSubtitle: { fontSize: FONT_SIZE.sm, marginTop: 1 },
});

const CancelOrderScreen = ({ route, navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { orderId } = route.params;

  const [orderInfo, setOrderInfo] = useState<{ orderNumber?: string; date?: string; time?: string } | null>(null);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ reason?: string; details?: string }>({});

  useEffect(() => {
    let active = true;
    orderApi
      .getOrderTracking(orderId)
      .then(res => {
        if (active) {
          setOrderInfo({
            orderNumber: res.data.trackingNumber ?? undefined,
            date: res.data.orderDate,
            time: res.data.orderTime,
          });
        }
      })
      .catch(e => logger.error('CancelOrderScreen: fetch order info error', e));
    return () => {
      active = false;
    };
  }, [orderId]);

  const doSubmit = useCallback(() => {
    setSubmitting(true);
    orderApi
      .cancel(orderId, reason as CancelCategory, details.trim())
      .then(() => {
        showToast.success('Order cancelled. Stock has been updated.');
        // goBack() assumes this screen was reached by pushing from MyOrders,
        // which is true for the normal in-app flow — but this screen is
        // also a valid deep-link target (e.g. a "delivered but not
        // received" reminder notification), where it can be the only entry
        // on the stack. canGoBack() tells the two apart instead of assuming.
        if (navigation.canGoBack()) {
          navigation.goBack();
        } else {
          navigation.navigate('MyOrders');
        }
      })
      .catch(() => showToast.error('Failed to cancel order'))
      .finally(() => setSubmitting(false));
  }, [reason, details, orderId, navigation]);

  const handleSubmit = useCallback(() => {
    const nextErrors: { reason?: string; details?: string } = {};
    if (!reason) nextErrors.reason = 'Please select a reason for cancelling';
    if (!details.trim()) {
      nextErrors.details = 'Please provide additional details';
    } else if (details.trim().length < 10) {
      nextErrors.details = 'Please provide a little more detail (at least 10 characters)';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    showAlert({
      title: 'Cancel This Order?',
      message:
        'The seller will be notified and the items will be returned to stock. This cannot be undone.',
      variant: 'warning',
      actions: [
        { text: 'No, Keep Order', style: 'cancel' },
        {
          text: 'Cancel Order',
          style: 'destructive',
          onPress: doSubmit,
        },
      ],
    });
  }, [reason, details, doSubmit]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Cancel Order" />
      <KeyboardScreen contentContainerStyle={styles.content}>
        <SectionCard icon="receipt-outline" title="Order" subtitle="This order will be cancelled">
          <View style={styles.orderRow}>
            <View style={[styles.orderIconBox, { backgroundColor: colors.primary + '12' }]}>
              <Ionicons name="cube-outline" size={22} color={colors.primary} />
            </View>
            <View style={styles.orderText}>
              <Text style={[styles.orderNumber, { color: colors.text }]}>
                {orderInfo?.orderNumber
                  ? `Order #${orderInfo.orderNumber}`
                  : `Order #${orderId.slice(-6)}`}
              </Text>
              {orderInfo?.date ? (
                <Text style={[styles.orderDate, { color: colors.textSecondary }]}>
                  Placed on {orderInfo.date} at {orderInfo.time}
                </Text>
              ) : null}
            </View>
          </View>
        </SectionCard>

        <SectionCard icon="alert-circle-outline" title="Reason for Cancelling" subtitle="Tell us why you want to cancel">
          <Dropdown
            label="Select a reason"
            value={reason}
            options={CANCEL_REASONS}
            onChange={value => {
              setReason(value);
              if (errors.reason) setErrors(e => ({ ...e, reason: '' }));
            }}
            placeholder="Choose a reason"
            error={errors.reason}
            searchable
            compact
            required
          />

          <InputField
            label="Additional Details"
            placeholder="Anything else you'd like us to know..."
            value={details}
            onChangeText={text => {
              setDetails(text);
              if (errors.details) setErrors(e => ({ ...e, details: '' }));
            }}
            error={errors.details}
            multiline
            numberOfLines={4}
            maxLength={500}
            returnKeyType="default"
            compact
            required
          />
        </SectionCard>

        <View style={[styles.infoBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
          <Text style={[styles.infoText, { color: colors.textSecondary }]}>
            No payment was charged and the items will be returned to stock. The
            seller will be notified that this order was cancelled.
          </Text>
        </View>

        <Button
          title="Cancel Order"
          onPress={handleSubmit}
          loading={submitting}
          disabled={submitting}
        />
      </KeyboardScreen>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen, paddingBottom: SPACING.xxxl },
    orderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: SPACING.xs,
    },
    orderIconBox: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACING.md,
    },
    orderText: { flex: 1 },
    orderNumber: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.semibold },
    orderDate: { fontSize: FONT_SIZE.sm, marginTop: SPACING.xxs },
    infoBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      padding: SPACING.md,
      marginTop: SPACING.xs,
      marginBottom: SPACING.lg,
    },
    infoText: { flex: 1, fontSize: FONT_SIZE.sm, lineHeight: 18 },
  });

export default CancelOrderScreen;
