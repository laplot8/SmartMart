import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING } from '../../app/theme/design';

interface DividerProps {
  /** Vertical space above/below the line. Defaults to the row-separator spacing used across list screens. */
  spacing?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared 1px separator line, themed to the current border color.
 * Replaces the ad-hoc `RowSeparator`/`rowSeparatorStyles` blocks that used
 * to be copy-pasted per screen (FlatList `ItemSeparatorComponent` or a
 * standalone row divider) so spacing/color stay consistent everywhere.
 */
const Divider: React.FC<DividerProps> = ({ spacing = SPACING.xxs, style }) => {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.line, { backgroundColor: colors.border, marginVertical: spacing }, style]}
    />
  );
};

const styles = StyleSheet.create({
  line: {
    height: 1,
  },
});

export default Divider;
