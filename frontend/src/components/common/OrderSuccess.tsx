import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LottieView from 'lottie-react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { OrderReceiptItem, OrderReceiptDiscount } from './OrderReceipt';
import ReceiptCapture, {
  ReceiptCaptureHandle,
} from './ReceiptCapture';
import ReceiptActions from './ReceiptActions';
import Button from '../buttons/Button';
import { ModalScrollView } from '../layouts/ModalScrollViews';
import { buildReceiptData } from '../../utils/printReceipt';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  FONT_LINE_HEIGHT,
  SEMANTIC,
  shadow,
} from '../../app/theme/design';

export interface OrderSuccessProps {
  orderId: string;
  date: string;
  time: string;
  customerName?: string;
  paymentMethod?: string;
  orderType?: string;
  items: OrderReceiptItem[];
  subtotal: number;
  discounts?: OrderReceiptDiscount[];
  grandTotal: number;
  storeName?: string;
  message?: string;
  onContinue: () => void;
  
  autoRedirectMs?: number;
}


const OrderSuccess = ({
  orderId,
  date,
  time,
  customerName,
  paymentMethod,
  orderType,
  items,
  subtotal,
  discounts,
  grandTotal,
  storeName = 'SmartMart',
  message,
  onContinue,
  autoRedirectMs = 30000,
}: OrderSuccessProps) => {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const receiptRef = useRef<ReceiptCaptureHandle>(null);
  const [secondsLeft, setSecondsLeft] = useState(
    Math.max(0, Math.ceil(autoRedirectMs / 1000)),
  );

  const receiptData = buildReceiptData({
    orderId,
    date,
    time,
    customerName,
    paymentMethod,
    orderType,
    products: items.map(i => ({
      name: i.name,
      quantity: i.quantity,
      subtotal: i.lineTotal,
      color: i.color,
    })),
    totalBill: grandTotal,
    subtotal,
    discounts,
    storeName,
  });

  useEffect(() => {
    if (autoRedirectMs <= 0) return;
    const id = setInterval(() => {
      setSecondsLeft(prev => prev - 1);
    }, 1000);
    return () => clearInterval(id);
  }, [autoRedirectMs]);

  useEffect(() => {
    if (autoRedirectMs <= 0) return;
    if (secondsLeft <= 0) {
      onContinue();
    }
  }, [secondsLeft, autoRedirectMs, onContinue]);

  return (
    <SafeAreaView style={styles.container}>
      <ModalScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={[styles.iconCircle, { backgroundColor: SEMANTIC.successBg }]}>
            <LottieView
              source={require('../../../assets/animations/success.json')}
              autoPlay
              loop={false}
              style={styles.successLottie}
            />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>
            Order Placed Successfully!
          </Text>
          <Text style={[styles.message, { color: colors.textSecondary }]}>
            {message ?? 'Your order has been placed. A confirmation has been sent.'}
          </Text>
        </View>

        <View style={styles.receiptShell}>
          <ReceiptCapture ref={receiptRef} data={receiptData} />
        </View>

        <View style={styles.actions}>
            <Text style={[styles.actionsLabel, { color: colors.textSecondary }]}>
              Save or print your receipt
            </Text>

            <ReceiptActions captureRef={receiptRef} data={receiptData} />

            <View style={styles.primaryRow}>
              <Button title="Continue Shopping" onPress={onContinue} />
            </View>

            {autoRedirectMs > 0 && secondsLeft > 0 && (
              <Text
                style={[styles.countdown, { color: colors.textSecondary }]}
              >
                Returning to shopping in {secondsLeft}s
              </Text>
            )}
          </View>
      </ModalScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (colors: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scroll: {
      padding: SPACING.screen,
      paddingBottom: SPACING.xxxl,
    },
    header: {
      alignItems: 'center',
      marginBottom: SPACING.lg,
    },
    iconCircle: {
      width: 110,
      height: 110,
      borderRadius: 55,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: SPACING.md,
    },
    successLottie: {
      width: 96,
      height: 96,
    },
    title: {
      fontSize: FONT_SIZE['3xl'],
      fontWeight: FONT_WEIGHT.bold,
      textAlign: 'center',
      marginBottom: SPACING.xs,
    },
    message: {
      fontSize: FONT_SIZE.md,
      textAlign: 'center',
      lineHeight: FONT_LINE_HEIGHT.normal,
    },
    receiptShell: {
      borderRadius: RADIUS.md,
    },
    actions: {
      marginTop: SPACING.lg,
    },
    actionsLabel: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.medium,
      textAlign: 'center',
      marginBottom: SPACING.md,
    },
    secondaryRow: {
      flexDirection: 'row',
      gap: SPACING.sm,
    },
    secondaryButton: {
      flex: 1,
    },
    primaryRow: {
      marginTop: SPACING.md,
      ...shadow(2),
      borderRadius: RADIUS.md,
      overflow: 'hidden',
    },
    countdown: {
      fontSize: FONT_SIZE.sm,
      textAlign: 'center',
      marginTop: SPACING.md,
    },
  });

export default OrderSuccess;
