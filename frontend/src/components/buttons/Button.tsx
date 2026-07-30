import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../app/theme/design';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'danger-outline';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  radius?: number;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: any;
}

const Button = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = true,
  radius = RADIUS.md,
  leftIcon,
  rightIcon,
  style,
}: ButtonProps) => {
  const { colors } = useTheme();
  const isInactive = disabled || loading;
  const palette = getPalette(variant, colors);

  return (
    <TouchableOpacity
      style={[
        styles.base,
        palette.container,
        (variant === 'primary' || variant === 'danger') && shadow(2),
        sizeStyles[size],
        { borderRadius: radius },
        fullWidth && styles.fullWidth,
        isInactive && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={isInactive}
      activeOpacity={0.8}
    >
      <View style={[styles.content, loading && styles.hidden]}>
        {leftIcon ? <View style={styles.icon}>{leftIcon}</View> : null}
        <Text style={[styles.text, sizeText[size], { color: palette.text }]}>
          {title}
        </Text>
        {rightIcon ? <View style={styles.icon}>{rightIcon}</View> : null}
      </View>
      {loading ? (
        <View style={styles.spinnerOverlay} pointerEvents="none">
          <ActivityIndicator color={palette.text} />
        </View>
      ) : null}
    </TouchableOpacity>
  );
};

const getPalette = (variant: ButtonVariant, colors: any) => {
  switch (variant) {
    case 'secondary':
      return {
        container: {
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
        },
        text: colors.text,
      };
    case 'outline':
      return {
        container: {
          backgroundColor: 'transparent',
          borderWidth: 1.5,
          borderColor: colors.primary,
        },
        text: colors.primary,
      };
    case 'ghost':
      return { container: { backgroundColor: 'transparent' }, text: colors.primary };
    case 'danger':
      return { container: { backgroundColor: SEMANTIC.danger }, text: '#FFFFFF' };
    case 'danger-outline':
      return {
        container: {
          backgroundColor: 'transparent',
          borderWidth: 1.5,
          borderColor: SEMANTIC.danger,
        },
        text: SEMANTIC.danger,
      };
    case 'primary':
    default:
      return { container: { backgroundColor: colors.primary }, text: colors.primaryText };
  }
};

const sizeStyles = StyleSheet.create({
  sm: { paddingVertical: SPACING.sm },
  md: { paddingVertical: SPACING.lg },
  lg: { paddingVertical: SPACING.xl },
});

const sizeText = StyleSheet.create({
  sm: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
  md: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
  lg: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold },
});

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  fullWidth: {
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    marginHorizontal: SPACING.xs,
  },
  text: {
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  spinnerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hidden: {
    opacity: 0,
  },
});

export default Button;