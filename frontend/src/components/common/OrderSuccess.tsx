import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LottieView from 'lottie-react-native';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { useTheme } from '../../app/theme/ThemeContext';
import { OrderReceiptItem, OrderReceiptDiscount } from './OrderReceipt';
import ReceiptCapture, {
  ReceiptCaptureHandle,
} from './ReceiptCapture';
import ReceiptActions from './ReceiptActions';
import Button from '../buttons/Button';
import { StaggeredItem } from '../animations/AnimatedScreenWrapper';
import { ModalScrollView } from '../layouts/ModalScrollViews';
import { buildReceiptData } from '../../utils/printReceipt';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  FONT_LINE_HEIGHT,
  shadow,
} from '../../app/theme/design';

export interface OrderSuccessProps {
  orderId: string;
  date: string;
  time: string;
  customerName?: string;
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
  items,
  subtotal: _subtotal,
  discounts: _discounts,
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
    products: items.map(i => ({
      name: i.name,
      quantity: i.quantity,
      subtotal: i.lineTotal,
    })),
    totalBill: grandTotal,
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
        <Animated.View
          entering={FadeInDown.duration(500).springify()}
          style={styles.header}
        >
          <LottieView
            source={require('../../../assets/animations/success.json')}
            autoPlay
            loop={false}
            style={styles.animation}
          />
          <Text style={[styles.title, { color: colors.text }]}>
            Order Placed Successfully!
          </Text>
          <Animated.Text
            entering={FadeIn.duration(600).delay(300)}
            style={[styles.message, { color: colors.textSecondary }]}
          >
            {message ?? 'Your order has been placed. A confirmation has been sent.'}
          </Animated.Text>
        </Animated.View>

        <StaggeredItem index={1}>
          <View style={styles.receiptShell}>
            <ReceiptCapture ref={receiptRef} data={receiptData} />
          </View>
        </StaggeredItem>

        <StaggeredItem index={2}>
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
        </StaggeredItem>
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
    animation: {
      width: 130,
      height: 130,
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
