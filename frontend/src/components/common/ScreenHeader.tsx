import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';

interface ScreenHeaderProps {
  title: string;
  onBack?: () => void;
  right?: React.ReactNode;
  showBack?: boolean;
  border?: boolean;
}


const ScreenHeader = ({
  title,
  onBack,
  right,
  showBack = true,
  border = true,
}: ScreenHeaderProps) => {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const handleBack =
    onBack ?? (() => navigation.canGoBack() && navigation.goBack());

  return (
    <View
      style={[
        styles.container,
        { borderBottomColor: colors.border },
        border && styles.withBorder,
      ]}
    >
      {showBack ? (
        <TouchableOpacity
          style={styles.back}
          onPress={handleBack}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="arrow-back" size={24} color={colors.primary} />
        </TouchableOpacity>
      ) : (
        <View style={styles.placeholder} />
      )}
      <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.right}>{right}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.screen,
    paddingVertical: SPACING.sm,
  },
  withBorder: {
    borderBottomWidth: 1,
  },
  back: {
    width: 40,
    alignItems: 'flex-start',
  },
  placeholder: {
    width: 40,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: FONT_SIZE.xl,
    fontWeight: FONT_WEIGHT.bold,
  },
  right: {
    minWidth: 40,
    alignItems: 'flex-end',
    justifyContent: 'center',
    flexShrink: 0,
  },
});

export default ScreenHeader;
