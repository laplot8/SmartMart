import React from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ImageSourcePropType,
} from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  shadow,
} from '../../app/theme/design';

type Props = {
  title: string;
  image?: ImageSourcePropType;
  onPress?: () => void;
};
const CategoryCard = ({ title, image, onPress }: Props) => {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.card, { backgroundColor: colors.card }]}
      activeOpacity={0.8}
    >
      <View style={styles.inner}>
        {image ? (
          <Image source={image} style={styles.image} resizeMode="cover" />
        ) : (
          <View
            style={[styles.placeholder, { backgroundColor: colors.surface }]}
          >
            <Text
              style={[styles.placeholderText, { color: colors.textSecondary }]}
            >
              {title.charAt(0)}
            </Text>
          </View>
        )}
        <Text style={[styles.text, { color: colors.text }]}>{title}</Text>
      </View>
    </TouchableOpacity>
  );
};
const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.md,
    marginHorizontal: SPACING.xxs,
    marginVertical: SPACING.xs,
    ...shadow(1),
  },
  inner: {
    padding: SPACING.md,
    alignItems: 'center',
    width: 92,
  },
  image: {
    width: 60,
    height: 60,
    marginBottom: SPACING.sm,
  },
  placeholder: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  placeholderText: {
    fontSize: FONT_SIZE.display,
    fontWeight: FONT_WEIGHT.bold,
  },
  text: {
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.semibold,
    textAlign: 'center',
  },
});
export default CategoryCard;
