import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../app/theme/ThemeContext';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { SPACING, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../app/theme/design';
import { useNotifications } from '../../context/NotificationContext';

const Header = () => {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation<any>();
  const { hasUnread } = useNotifications();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.leftSection}>
        <Image
          source={
            isDark
              ? require('../../../assets/images/logo-square-dark.png')
              : require('../../../assets/images/logo-square-light.png')
          }
          style={styles.logo}
          resizeMode="contain"
        />
        <View style={styles.textContainer}>
          <Text style={[styles.brandText, { color: colors.text }]}>
            SmartMart
          </Text>
        </View>
      </View>
      <TouchableOpacity
        style={styles.notificationButton}
        onPress={() => navigation.navigate('Notification')}
      >
        <Ionicons name="notifications-outline" size={22} color={colors.icon} />
        {hasUnread && <View style={styles.badge} />}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.screen,
    paddingVertical: 0,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 40,
    height: 40,
    marginRight: SPACING.sm,
  },
  textContainer: {
    justifyContent: 'center',
  },
  brandText: {
    fontSize: FONT_SIZE['3xl'],
    fontWeight: FONT_WEIGHT.bold,
  },
  notificationButton: {
    position: 'relative',
    padding: SPACING.xxs,
  },
  badge: {
    position: 'absolute',
    top: SPACING.xxs,
    right: SPACING.xxs,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: SEMANTIC.danger,
  },
});

export default Header;
