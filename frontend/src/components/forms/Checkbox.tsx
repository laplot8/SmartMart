import React, { useMemo } from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../app/theme/ThemeContext';
import { RADIUS } from '../../app/theme/design';

interface CheckboxProps {
  checked: boolean;
  onPress: () => void;
  size?: number;
  color?: string;
}


const Checkbox = ({ checked, onPress, size = 20, color }: CheckboxProps) => {
  const { colors } = useTheme();
  const tint = color ?? colors.primary;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        box: {
          width: size,
          height: size,
          borderRadius: RADIUS.xs,
          borderWidth: 1.5,
          alignItems: 'center',
          justifyContent: 'center',
        },
        checkedBox: {
          borderColor: tint,
          backgroundColor: tint,
        },
        uncheckedBox: {
          borderColor: colors.border,
          backgroundColor: 'transparent',
        },
      }),
    [size, tint, colors.border],
  );

  return (
    <TouchableOpacity
      style={[styles.box, checked ? styles.checkedBox : styles.uncheckedBox]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {checked ? (
        <Ionicons name="checkmark" size={size * 0.7} color="#FFFFFF" />
      ) : null}
    </TouchableOpacity>
  );
};

export default Checkbox;
