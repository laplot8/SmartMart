import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';

export type BadgeVariant = 'default' | 'success' | 'danger' | 'warning' | 'info' | 'outline';
export type BadgeSize = 'sm' | 'md' | 'lg';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
}

const VARIANT_MAP: Record<BadgeVariant, { bg: string; text: string; border: string }> = {
  default: { bg: '#F3F4F6', text: '#374151', border: '#D1D5DB' },
  success: { bg: '#DCFCE7', text: '#16A34A', border: '#BBF7D0' },
  danger: { bg: '#FDECEA', text: '#DC2626', border: '#FECACA' },
  warning: { bg: '#FFF8E1', text: '#D68910', border: '#FFF3C4' },
  info: { bg: '#EAF1FE', text: '#2563EB', border: '#BFDBFE' },
  outline: { bg: 'transparent', text: '#6B7280', border: '#D1D5DB' },
};

const SIZE_MAP: Record<BadgeSize, { paddingH: number; paddingV: number; fontSize: number; dotSize: number }> = {
  sm: { paddingH: SPACING.xs, paddingV: SPACING.xxs, fontSize: FONT_SIZE.xs, dotSize: 6 },
  md: { paddingH: SPACING.sm, paddingV: SPACING.xxs, fontSize: FONT_SIZE.sm, dotSize: 8 },
  lg: { paddingH: SPACING.md, paddingV: SPACING.xs, fontSize: FONT_SIZE.md, dotSize: 10 },
};

const Badge = ({ label, variant = 'default', size = 'md', dot = false }: BadgeProps) => {
  const { colors } = useTheme();
  const v = VARIANT_MAP[variant] ?? VARIANT_MAP.default;
  const s = SIZE_MAP[size];

  return (
    <View style={[styles.badge, { backgroundColor: v.bg, borderColor: v.border, paddingHorizontal: s.paddingH, paddingVertical: s.paddingV }]}>
      {dot ? <View style={[styles.dot, { backgroundColor: v.text, width: s.dotSize, height: s.dotSize }]} /> : null}
      <Text style={[styles.text, { color: v.text, fontSize: s.fontSize }]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xxs, borderRadius: RADIUS.pill, borderWidth: 1, alignSelf: 'flex-start', overflow: 'hidden' },
  dot: { borderRadius: 3 },
  text: { fontWeight: FONT_WEIGHT.semibold, lineHeight: 16 },
});

export default Badge;