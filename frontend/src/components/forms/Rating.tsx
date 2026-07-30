import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../app/theme/design';
import Ionicons from 'react-native-vector-icons/Ionicons';

export interface RatingProps {
  value: number;
  max?: number;
  size?: number;
  readonly?: boolean;
  onChange?: (value: number) => void;
  showValue?: boolean;
  color?: string;
  emptyColor?: string;
  halfAllowed?: boolean;
  style?: any;
}

const Rating = ({
  value,
  max = 5,
  size = 20,
  readonly = false,
  onChange,
  showValue = false,
  color = SEMANTIC.star,
  emptyColor = '#D1D5DB',
  halfAllowed = false,
  style,
}: RatingProps) => {
  const { colors } = useTheme();

  const renderStars = () => {
    const stars: React.ReactNode[] = [];
    for (let i = 1; i <= max; i++) {
      const isFilled = value >= i;
      const isHalf = halfAllowed && value >= i - 0.5 && value < i;
      stars.push(
        <TouchableOpacity
          key={i}
          onPress={() => { if (!readonly && onChange) onChange(i); }}
          activeOpacity={0.6}
          disabled={readonly}
          style={styles.star}
        >
          <Ionicons
            name={isFilled || isHalf ? 'star' : 'star-outline'}
            size={size}
            color={isFilled ? color : isHalf ? SEMANTIC.warning : emptyColor}
          />
        </TouchableOpacity>,
      );
    }
    return stars;
  };

  return (
    <View style={[styles.container, style]}>
      <View style={styles.starsRow}>
        {renderStars()}
      </View>
      {showValue ? (
        <Text style={[styles.value, { color: colors.textSecondary }]}>{value.toFixed(1)}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  starsRow: { flexDirection: 'row', gap: 2 },
  star: { padding: SPACING.xxs },
  value: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, marginLeft: SPACING.sm },
});

export default Rating;