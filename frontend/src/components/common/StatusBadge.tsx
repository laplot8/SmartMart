import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md' | 'lg';
  // Applied last so callers can override the badge's own layout defaults.
  // The main use is `alignSelf: 'center'` in table-style rows: the badge
  // defaults to `alignSelf: 'flex-start'` (see styles.badge), and because
  // alignSelf always beats the parent's alignItems, a centering column
  // cannot center the badge without this escape hatch.
  style?: StyleProp<ViewStyle>;
}

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  'Order Placed': { bg: '#EAF1FE', text: '#3B82F6' },
  'Confirmed': { bg: '#EDE9FE', text: '#8B5CF6' },
  'Processing': { bg: '#FFF8E1', text: '#F59E0B' },
  'Packed': { bg: '#E0F2FE', text: '#0EA5E9' },
  'Shipped': { bg: '#DCFCE7', text: '#16A34A' },
  'Out for Delivery': { bg: '#FFF7ED', text: '#F97316' },
  'Delivered': { bg: '#DCFCE7', text: '#16A34A' },
  'Received': { bg: '#D1FAE5', text: '#059669' },
  'Cancelled': { bg: '#FDECEA', text: '#EF4444' },
  'Returned': { bg: '#F3F4F6', text: '#6B7280' },
  'Refunded': { bg: '#FDECEA', text: '#DC2626' },
  'Open': { bg: '#FFF8E1', text: '#D68910' },
  'Resolved': { bg: '#DCFCE7', text: '#16A34A' },
  'Active': { bg: '#DCFCE7', text: '#16A34A' },
  'Inactive': { bg: '#F3F4F6', text: '#6B7280' },
  'Suspended': { bg: '#FDECEA', text: '#EF4444' },
  'Expired': { bg: '#F3F4F6', text: '#6B7280' },
  'Paused': { bg: '#FFF8E1', text: '#D68910' },
  'Pending': { bg: '#FFF8E1', text: '#D68910' },
  'Approved': { bg: '#DCFCE7', text: '#16A34A' },
  'Rejected': { bg: '#FDECEA', text: '#EF4444' },
  'Paid': { bg: '#DCFCE7', text: '#16A34A' },
  'Out of Stock': { bg: '#FFF7ED', text: '#F97316' },
};

const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md', style }) => {
  const { colors, isDark } = useTheme();
  const palette = STATUS_COLORS[status];
  // In dark mode the light pastel backgrounds read as bright, out-of-place
  // patches, so use a low-opacity tint of the accent color instead.
  const badgeBg = palette ? (isDark ? palette.text + '26' : palette.bg) : colors.surface;
  const badgeText = palette ? palette.text : colors.textSecondary;

  const sizeStyles = {
    sm: { paddingHorizontal: SPACING.xs, paddingVertical: SPACING.xxs, fontSize: FONT_SIZE.xs },
    md: { paddingHorizontal: SPACING.sm, paddingVertical: SPACING.xxs, fontSize: FONT_SIZE.sm },
    lg: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, fontSize: FONT_SIZE.md },
  };

  return (
    <View style={[styles.badge, { backgroundColor: badgeBg }, sizeStyles[size], style]}>
      <Text
        style={[styles.text, { color: badgeText }, sizeStyles[size]]}
        numberOfLines={1}
      >
        {status}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    borderRadius: RADIUS.pill,
    alignSelf: 'flex-start',
    // Badges routinely sit inside equal-width flex columns (table-style
    // rows) next to shorter siblings like "Amount"/"Date". Without this,
    // flexbox squeezes long labels ("Order Placed") down to the column's
    // share of the row, and the Text wraps character-by-character into a
    // tall, unreadable pill instead of staying on one line.
    flexShrink: 0,
  },
  text: {
    fontWeight: FONT_WEIGHT.semibold,
    textAlign: 'center',
  },
});

export default StatusBadge;