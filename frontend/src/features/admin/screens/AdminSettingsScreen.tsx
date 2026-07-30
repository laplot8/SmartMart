import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Switch } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import Button from '../../../components/buttons/Button';
import { useLanguage } from '../../../context/LanguageContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminSettings'>;

const AdminSettingsScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { t } = useLanguage();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [darkModeEnabled, setDarkModeEnabled] = useState(false);
  const [autoApproveSellers, setAutoApproveSellers] = useState(false);
  const [emailAlertsEnabled, setEmailAlertsEnabled] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  const handleLogout = async () => {
    try {
      await AsyncStorage.removeItem('@smartmart:theme');
      await AsyncStorage.removeItem('@smartmart:language');
    } catch (_e) {
      // ignore
    }
    navigation.reset({ index: 0, routes: [{ name: 'Splash' }] } as any);
  };

  const settingRows = [
    { icon: 'notifications-outline', label: 'Push Notifications', value: undefined, toggle: notificationsEnabled, onToggle: setNotificationsEnabled },
    { icon: 'moon-outline', label: 'Dark Mode', value: undefined, toggle: darkModeEnabled, onToggle: setDarkModeEnabled },
    { icon: 'checkmark-circle-outline', label: 'Auto-approve Sellers', value: undefined, toggle: autoApproveSellers, onToggle: setAutoApproveSellers },
    { icon: 'mail-outline', label: 'Email Alerts', value: undefined, toggle: emailAlertsEnabled, onToggle: setEmailAlertsEnabled },
    { icon: 'construct-outline', label: 'Maintenance Mode', value: undefined, toggle: maintenanceMode, onToggle: setMaintenanceMode },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Settings" />
      <ModalScrollView contentContainerStyle={styles.content}>
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>General</Text>
          {settingRows.map((item, i) => (
            <React.Fragment key={i}>
              <View style={styles.settingRow}>
                <View style={styles.settingLeft}>
                  <Text style={[styles.settingIcon, { color: colors.primary }]}>{item.icon as any}</Text>
                  <Text style={[styles.settingLabel, { color: colors.text }]}>{item.label}</Text>
                </View>
                <TouchableOpacity onPress={() => item.onToggle(!item.toggle)} activeOpacity={0.7} disabled={!item.onToggle}>
                  <View style={[styles.toggle, item.toggle ? { backgroundColor: SEMANTIC.success } : { backgroundColor: colors.border }]}>
                    <View style={[styles.toggleDot, { backgroundColor: '#fff', left: item.toggle ? 22 : 2 }]} />
                  </View>
                </TouchableOpacity>
              </View>
              {i < settingRows.length - 1 && <View style={[styles.separator, { backgroundColor: colors.border }]} />}
            </React.Fragment>
          ))}
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Account</Text>
          <TouchableOpacity style={styles.settingRow} onPress={() => navigation.navigate('AdminDashboard')} activeOpacity={0.5}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Account Details</Text>
            <Text style={[styles.arrow, { color: colors.textSecondary }]}>{'>'}</Text>
          </TouchableOpacity>
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
          <TouchableOpacity style={styles.settingRow} onPress={() => navigation.navigate('AdminDashboard')} activeOpacity={0.5}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Password</Text>
            <Text style={[styles.arrow, { color: colors.textSecondary }]}>{'>'}</Text>
          </TouchableOpacity>
        </View>

        <Button title="Log Out" onPress={handleLogout} variant="secondary" />
        <View style={styles.bottomSpacing} />
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen },
    section: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, marginBottom: SPACING.md, ...shadow(1) },
    sectionLabel: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.sm },
    settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: SPACING.md },
    settingLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flex: 1 },
    settingIcon: { fontSize: FONT_SIZE.lg },
    settingLabel: { fontSize: FONT_SIZE.md, flex: 1 },
    toggle: { width: 44, height: 24, borderRadius: 12, justifyContent: 'center', paddingHorizontal: 2 },
    toggleDot: { width: 20, height: 20, borderRadius: 10, position: 'absolute' },
    separator: { height: 1 },
    arrow: { fontSize: FONT_SIZE.lg },
    bottomSpacing: { height: SPACING.xl },
  });

export default AdminSettingsScreen;