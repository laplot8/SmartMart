import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md' | 'lg';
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
};

const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const { colors } = useTheme();
  const colorsMap = STATUS_COLORS[status] ?? { bg: colors.surface, text: colors.textSecondary };

  const sizeStyles = {
    sm: { paddingHorizontal: SPACING.xs, paddingVertical: SPACING.xxs, fontSize: FONT_SIZE.xs },
    md: { paddingHorizontal: SPACING.sm, paddingVertical: SPACING.xxs, fontSize: FONT_SIZE.sm },
    lg: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, fontSize: FONT_SIZE.md },
  };

  return (
    <View style={[styles.badge, { backgroundColor: colorsMap.bg }, sizeStyles[size]]}>
      <Text style={[styles.text, { color: colorsMap.text }, sizeStyles[size]]}>
        {status}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    borderRadius: RADIUS.pill,
    alignSelf: 'flex-start',
    overflow: 'hidden',
  },
  text: {
    fontWeight: FONT_WEIGHT.semibold,
    textAlign: 'center',
  },
});

export default StatusBadge;