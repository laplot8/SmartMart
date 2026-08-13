import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC, shadow } from '../../app/theme/design';
import Ionicons from 'react-native-vector-icons/Ionicons';

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: string;
  iconBgColor?: string;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  // Optional — when provided, the whole card becomes pressable (scale-in
  // feedback) for e.g. deep-linking into the relevant analytics section.
  // Omitting it keeps the card exactly as inert as it was before.
  onPress?: () => void;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  iconBgColor = '#E8F0FE',
  trend,
  trendValue,
  onPress,
}) => {
  const { colors } = useTheme();
  const trendColor = trend === 'up' ? SEMANTIC.success : trend === 'down' ? SEMANTIC.danger : colors.textSecondary;
  const trendIcon = trend === 'up' ? 'trending-up' : trend === 'down' ? 'trending-down' : 'remove';

  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));
  const onPressIn = () => {
    scale.value = withTiming(0.97, { duration: 120, easing: Easing.out(Easing.quad) });
    opacity.value = withTiming(0.7, { duration: 120, easing: Easing.out(Easing.quad) });
  };
  const onPressOut = () => {
    scale.value = withTiming(1, { duration: 150, easing: Easing.out(Easing.quad) });
    opacity.value = withTiming(1, { duration: 150, easing: Easing.out(Easing.quad) });
  };

  const content = (
    <View style={styles.row}>
      <View style={styles.info}>
        <Text
          style={[styles.title, { color: colors.textSecondary }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
        >
          {title}
        </Text>
        <Text
          style={[styles.value, { color: colors.text }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.5}
        >
          {value}
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>{subtitle}</Text>
        ) : null}
        {trend && trendValue ? (
          <View style={styles.trendRow}>
            <Ionicons name={trendIcon as any} size={13} color={trendColor} />
            <Text style={[styles.trendText, { color: trendColor }]} numberOfLines={1}>{trendValue}</Text>
          </View>
        ) : null}
      </View>
      <View style={[styles.iconBox, { backgroundColor: iconBgColor }]}>
        <Ionicons name={icon as any} size={22} color={colors.primary} />
      </View>
    </View>
  );

  if (!onPress) {
    return (
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, shadow(2)]}>
        {content}
      </View>
    );
  }

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${value}${subtitle ? `, ${subtitle}` : ''}`}
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, shadow(2), animatedStyle]}
    >
      {content}
    </AnimatedPressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    minHeight: 140,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  info: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  title: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.medium,
  },
  value: {
    fontSize: FONT_SIZE['3xl'],
    fontWeight: FONT_WEIGHT.bold,
    marginTop: SPACING.xs,
  },
  subtitle: {
    fontSize: FONT_SIZE.sm,
    marginTop: SPACING.xxs,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.sm,
    gap: SPACING.xxs,
  },
  trendText: {
    fontSize: FONT_SIZE.sm,
    fontWeight: FONT_WEIGHT.semibold,
  },
});

export default StatCard;
