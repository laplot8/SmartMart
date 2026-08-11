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

// Light-mode pastel bg + solid accent text, per semantic variant. Dark mode
// reuses the same accent text color with a low-opacity tint for the bg
// instead of the pastel (see getVariantColors below).
const SEMANTIC_VARIANT_MAP: Partial<Record<BadgeVariant, { bg: string; text: string; border: string }>> = {
  success: { bg: '#DCFCE7', text: '#16A34A', border: '#BBF7D0' },
  danger: { bg: '#FDECEA', text: '#DC2626', border: '#FECACA' },
  warning: { bg: '#FFF8E1', text: '#D68910', border: '#FFF3C4' },
  info: { bg: '#EAF1FE', text: '#2563EB', border: '#BFDBFE' },
};

const SIZE_MAP: Record<BadgeSize, { paddingH: number; paddingV: number; fontSize: number; dotSize: number }> = {
  sm: { paddingH: SPACING.xs, paddingV: SPACING.xxs, fontSize: FONT_SIZE.xs, dotSize: 6 },
  md: { paddingH: SPACING.sm, paddingV: SPACING.xxs, fontSize: FONT_SIZE.sm, dotSize: 8 },
  lg: { paddingH: SPACING.md, paddingV: SPACING.xs, fontSize: FONT_SIZE.md, dotSize: 10 },
};

const Badge = ({ label, variant = 'default', size = 'md', dot = false }: BadgeProps) => {
  const { colors, isDark } = useTheme();
  const semantic = SEMANTIC_VARIANT_MAP[variant];
  const v = semantic
    ? { bg: isDark ? semantic.text + '26' : semantic.bg, text: semantic.text, border: isDark ? semantic.text + '55' : semantic.border }
    : variant === 'outline'
      ? { bg: 'transparent', text: colors.textSecondary, border: colors.border }
      : { bg: colors.surface, text: colors.textSecondary, border: colors.border };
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