import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, FONT_WEIGHT, SEMANTIC } from '../../app/theme/design';

interface RatingStarsProps {
  rating: number;
  reviewCount?: number;
  size?: number;
  showCount?: boolean;
}

const RatingStars: React.FC<RatingStarsProps> = ({
  rating,
  reviewCount = 0,
  size = 14,
  showCount = true,
}) => {
  const { colors } = useTheme();

  if (!reviewCount) {
    return (
      <View style={styles.row}>
        <Ionicons name="star-outline" size={size} color={colors.textSecondary} />
        <Text style={[styles.text, { color: colors.textSecondary, fontSize: size * 0.78 }]}>
          No reviews yet
        </Text>
      </View>
    );
  }

  const fullStars = Math.floor(rating);
  const hasHalf = rating - fullStars >= 0.5;
  const emptyStars = Math.max(0, 5 - fullStars - (hasHalf ? 1 : 0));

  return (
    <View style={styles.row}>
      {Array(fullStars)
        .fill(null)
        .map((_, i) => (
          <Ionicons key={`full-${i}`} name="star" size={size} color={SEMANTIC.star} />
        ))}
      {hasHalf && <Ionicons name="star-half" size={size} color={SEMANTIC.star} />}
      {Array(emptyStars)
        .fill(null)
        .map((_, i) => (
          <Ionicons key={`empty-${i}`} name="star-outline" size={size} color={SEMANTIC.star} />
        ))}
      <Text style={[styles.text, { color: colors.textSecondary, fontSize: size * 0.78 }]}>
        {rating.toFixed(1)}
        {showCount ? ` (${reviewCount})` : ''}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xxs,
  },
  text: {
    fontWeight: FONT_WEIGHT.medium,
    marginLeft: SPACING.xxs,
  },
});

export default RatingStars;
