import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING } from '../../app/theme/design';

interface ProfileMenuItemProps {
  icon: string;
  label: string;
  onPress: () => void;
}


const ProfileMenuItem = ({ icon, label, onPress }: ProfileMenuItemProps) => {
  const { colors } = useTheme();
  const styles = createStyles();
  return (
    <TouchableOpacity style={styles.menuItem} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.menuItemLeft}>
        <Ionicons
          name={icon}
          size={20}
          color={colors.primary}
          style={styles.icon}
        />
        <Text style={[styles.menuItemText, { color: colors.text }]}>
          {label}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </TouchableOpacity>
  );
};

const createStyles = () =>
  StyleSheet.create({
    menuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: SPACING.md,
    },
    menuItemLeft: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    menuItemText: { fontSize: 14 },
    icon: { marginRight: 12 },
  });

export default ProfileMenuItem;
