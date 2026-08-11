import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../app/theme/ThemeContext';
import { SEMANTIC, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';

interface NotificationBellProps {
  count: number;
  onPress: () => void;
}

const NotificationBell: React.FC<NotificationBellProps> = ({ count, onPress }) => {
  const { colors } = useTheme();

  return (
    <TouchableOpacity
      onPress={onPress}
      style={styles.button}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      activeOpacity={0.7}
    >
      <Ionicons name="notifications-outline" size={22} color={colors.icon} />
      {count > 0 && (
        <View style={[styles.badge, { backgroundColor: SEMANTIC.danger, borderColor: colors.background }]}>
          <Text style={styles.badgeText} numberOfLines={1}>{count > 99 ? '99+' : count}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    position: 'relative',
    padding: 4,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#fff',
    fontSize: FONT_SIZE.xs - 2,
    fontWeight: FONT_WEIGHT.bold,
    lineHeight: 12,
  },
});

export default NotificationBell;
