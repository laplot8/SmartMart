import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { formatPrice } from '../../utils/format';
import { getPaymentMethodLabel } from '../../utils/printReceipt';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../app/theme/design';

export interface OrderReceiptItem {
  name: string;
  quantity: number;
  price: number;
  lineTotal: number;
  color?: string;
}

export interface OrderReceiptDiscount {
  label: string;
  amount: number;
}

// The receipt always renders as a white "paper" sheet with fixed colors,
// regardless of the app's current theme (light or dark).
const RECEIPT_COLORS = {
  text: '#111111',
  textSecondary: '#555555',
  border: '#E0E0E0',
  primary: '#4A90E2',
};

export interface OrderReceiptProps {
  storeName?: string;
  orderId: string;
  date: string;
  time: string;
  customerName?: string;
  paymentMethod?: string;
  /** "Checkout" or "Buy Now" — only known at the moment an order is freshly placed. */
  orderType?: string;
  items: OrderReceiptItem[];
  subtotal: number;
  discounts?: OrderReceiptDiscount[];
  grandTotal: number;
  
  cancelled?: boolean;
  
  cancelledDate?: string;
  cancelledTime?: string;
}


const OrderReceipt = ({
  storeName = 'SmartMart',
  orderId,
  date,
  time,
  customerName,
  paymentMethod,
  orderType,
  items,
  subtotal,
  discounts = [],
  grandTotal,
  cancelled = false,
  cancelledDate,
  cancelledTime,
}: OrderReceiptProps) => {
  const paperBg = '#FFFFFF';
  const styles = makeStyles(RECEIPT_COLORS, paperBg);

  return (
    <View style={styles.paper} collapsable={false}>
      <View style={styles.header}>
        <Image
          source={require('../../../assets/images/logo-square-light.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={styles.storeName}>{storeName}</Text>
        <Text style={styles.tagline}>Your Smart Shopping Destination</Text>
        {cancelled && (cancelledDate || cancelledTime) ? (
          <Text style={styles.cancelledNotice}>
            Cancelled on: {cancelledDate}
            {cancelledTime ? ` at ${cancelledTime}` : ''}
          </Text>
        ) : null}
      </View>

      <View style={styles.metaWrap}>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Order ID</Text>
          <Text style={styles.metaValue}>{orderId}</Text>
        </View>
        <View style={[styles.metaRow, styles.metaRowBordered]}>
          <Text style={styles.metaLabel}>Date</Text>
          <Text style={styles.metaValue}>{date}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Time</Text>
          <Text style={styles.metaValue}>{time}</Text>
        </View>
        {customerName ? (
          <View style={[styles.metaRow, styles.metaRowBordered]}>
            <Text style={styles.metaLabel}>Customer</Text>
            <Text style={styles.metaValue}>{customerName}</Text>
          </View>
        ) : null}
        <View style={[styles.metaRow, styles.metaRowBordered]}>
          <Text style={styles.metaLabel}>Payment Method</Text>
          <Text style={styles.metaValue}>{getPaymentMethodLabel(paymentMethod)}</Text>
        </View>
        {orderType ? (
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Order Type</Text>
            <Text style={styles.metaValue}>{orderType}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.rule} />

      <View style={styles.tableHeader}>
        <Text style={[styles.th, styles.colName]}>Item</Text>
        <Text style={[styles.th, styles.colQty]}>Qty</Text>
        <Text style={[styles.th, styles.colPrice]}>Price</Text>
        <Text style={[styles.th, styles.colTotal]}>Total</Text>
      </View>

      {items.map((item, idx) => (
        <View key={idx} style={styles.tableRow}>
          <Text style={[styles.td, styles.colName]}>
            {item.color ? `${item.name} (${item.color})` : item.name}
          </Text>
          <Text style={[styles.td, styles.colQty]}>{item.quantity}</Text>
          <Text style={[styles.td, styles.colPrice]}>{formatPrice(item.price)}</Text>
          <Text style={[styles.td, styles.colTotal]}>
            {formatPrice(item.lineTotal)}
          </Text>
        </View>
      ))}

      <View style={styles.rule} />

      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Subtotal</Text>
        <Text style={styles.totalValue}>{formatPrice(subtotal)}</Text>
      </View>

      {discounts.map((d, idx) => (
        <View key={idx} style={styles.totalRow}>
          <Text style={[styles.totalLabel, styles.discountLabel]}>
            {d.label}
          </Text>
          <Text style={[styles.totalValue, styles.discountValue]}>
            - {formatPrice(d.amount)}
          </Text>
        </View>
      ))}

      <View style={styles.grandRow}>
        <Text style={styles.grandLabel}>Grand Total</Text>
        <Text style={styles.grandValue}>{formatPrice(grandTotal)}</Text>
      </View>

      <View style={styles.rule} />

      <Text style={styles.footer}>
        Thank you for shopping with us!{'\n'}Powered by Technic Mentors
      </Text>

      {cancelled ? (
        <View style={styles.watermark} pointerEvents="none">
          <View style={styles.watermarkStamp}>
            <Text style={styles.watermarkText}>
              CANCELLED
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
};

const makeStyles = (colors: any, paperBg: string) =>
  StyleSheet.create({
    paper: {
      backgroundColor: paperBg,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
      ...shadow(2),
    },
    header: {
      alignItems: 'center',
      backgroundColor: paperBg,
      paddingVertical: SPACING.lg,
      paddingHorizontal: SPACING.lg,
    },
    logo: {
      width: 56,
      height: 56,
      marginBottom: SPACING.sm,
    },
    storeName: {
      fontSize: FONT_SIZE['2xl'],
      fontWeight: FONT_WEIGHT.heavy,
      letterSpacing: 1.5,
      color: colors.text,
    },
    tagline: {
      fontSize: FONT_SIZE.xs,
      color: colors.textSecondary,
      marginTop: 2,
    },
    cancelledNotice: {
      fontSize: FONT_SIZE.sm,
      fontWeight: FONT_WEIGHT.bold,
      color: SEMANTIC.danger,
      marginTop: SPACING.xs,
      textAlign: 'center',
    },
    metaWrap: {
      paddingHorizontal: SPACING.lg,
      paddingVertical: SPACING.md,
    },
    metaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: SPACING.xs,
    },
    metaRowBordered: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    metaLabel: {
      fontSize: FONT_SIZE.sm,
      color: colors.textSecondary,
      fontWeight: FONT_WEIGHT.medium,
    },
    metaValue: {
      fontSize: FONT_SIZE.sm,
      color: colors.text,
      fontWeight: FONT_WEIGHT.semibold,
      textAlign: 'right',
      flexShrink: 1,
      marginLeft: SPACING.md,
    },
    rule: {
      borderTopWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.border,
      marginHorizontal: SPACING.lg,
      marginVertical: SPACING.md,
    },
    tableHeader: {
      flexDirection: 'row',
      paddingHorizontal: SPACING.lg,
      paddingBottom: SPACING.xs,
    },
    tableRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      paddingHorizontal: SPACING.lg,
      marginBottom: SPACING.sm,
    },
    th: {
      fontSize: FONT_SIZE.xs,
      fontWeight: FONT_WEIGHT.bold,
      color: colors.textSecondary,
      textTransform: 'uppercase',
    },
    td: {
      fontSize: FONT_SIZE.sm,
      color: colors.text,
    },
    colName: { flex: 1, paddingRight: SPACING.sm },
    colQty: { width: 34, textAlign: 'center' },
    colPrice: { width: 70, textAlign: 'right' },
    colTotal: { width: 72, textAlign: 'right' },
    totalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: SPACING.lg,
      marginBottom: SPACING.xs,
    },
    totalLabel: {
      fontSize: FONT_SIZE.md,
      color: colors.textSecondary,
    },
    totalValue: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
      color: colors.text,
    },
    discountLabel: {
      color: SEMANTIC.success,
    },
    discountValue: {
      color: SEMANTIC.success,
    },
    grandRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: SPACING.lg,
      paddingTop: SPACING.sm,
    },
    grandLabel: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
      color: colors.text,
    },
    grandValue: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
      color: colors.primary,
    },
    footer: {
      textAlign: 'center',
      fontSize: FONT_SIZE.xs,
      color: colors.textSecondary,
      lineHeight: 18,
      paddingHorizontal: SPACING.lg,
      paddingBottom: SPACING.lg,
      paddingTop: SPACING.xs,
    },
    watermark: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    watermarkStamp: {
      transform: [{ rotate: '-28deg' }],
      borderWidth: 4,
      borderColor: 'rgba(231,76,60,0.55)',
      borderRadius: RADIUS.md,
      paddingVertical: SPACING.sm,
      paddingHorizontal: SPACING.xl,
    },
    watermarkText: {
      fontSize: 36,
      fontWeight: FONT_WEIGHT.heavy,
      letterSpacing: 2,
      color: 'rgba(231,76,60,0.65)',
    },
  });

export default OrderReceipt;
