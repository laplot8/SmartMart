import React, { useState } from 'react';
import { View, Text, Switch, TouchableOpacity, StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { useLanguage } from '../../../context/LanguageContext';
import { useStatusBarPref } from '../../../context/StatusBarContext';
import { SellerStackParamList } from '../../../navigation/SellerNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import ModalSheet from '../../../components/layouts/ModalSheet';
import { ModalScrollView, ModalFlatList } from '../../../components/layouts/ModalScrollViews';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';
import { logger } from '../../../utils/logger';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerSettings'>;

const themeOptions: Array<{ key: 'light' | 'dark' | 'system'; labelKey: string; icon: string }> = [
  { key: 'light', labelKey: 'settings.light', icon: 'sunny' },
  { key: 'dark', labelKey: 'settings.dark', icon: 'moon' },
  { key: 'system', labelKey: 'settings.system', icon: 'phone-portrait' },
];

type RowColors = any;
type RowStyles = any;

const NavRow = ({ icon, label, onPress, colors, styles, disabled }: {
  icon: string; label: string; onPress: () => void; colors: RowColors; styles: RowStyles; disabled?: boolean;
}) => (
  <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7} disabled={disabled}>
    <View style={styles.rowLeft}>
      <Ionicons name={icon} size={20} color={colors.primary} style={{ marginRight: SPACING.md }} />
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
    </View>
    <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
  </TouchableOpacity>
);

const ValueRow = ({ icon, label, value, colors, styles }: {
  icon: string; label: string; value: string; colors: RowColors; styles: RowStyles;
}) => (
  <View style={styles.row}>
    <View style={styles.rowLeft}>
      <Ionicons name={icon} size={20} color={colors.primary} style={{ marginRight: SPACING.md }} />
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
    </View>
    <Text style={[styles.rowValue, { color: colors.textSecondary }]}>{value}</Text>
  </View>
);

const languageStyles = StyleSheet.create({
  separator: { height: 1, marginHorizontal: SPACING.lg },
});

const LanguageItemSeparator = () => {
  const { colors } = useTheme();
  return <View style={[languageStyles.separator, { backgroundColor: colors.border }]} />;
};

const SellerSettingsScreen = ({}: Props) => {
  const { colors, mode, setThemeMode } = useTheme();
  const { t, language, setLanguage, availableLanguages } = useLanguage();
  const { showStatusBar, setShowStatusBar } = useStatusBarPref();
  const styles = createStyles();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [showLanguage, setShowLanguage] = useState(false);
  const [showLogout, setShowLogout] = useState(false);

  const handleLogout = () => {
    setShowLogout(false);
    navigation.reset({ index: 0, routes: [{ name: 'Login' as any }] });
  };

  const currentLangLabel = availableLanguages.find(l => l.code === language)?.label ?? language;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title={t('settings.title')} />
      <ModalScrollView contentContainerStyle={{ padding: SPACING.screen, paddingBottom: insets.bottom + SPACING.xxxl }} showsVerticalScrollIndicator={false}>
        <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>{t('settings.preferences')}</Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {themeOptions.map((opt, idx) => (
            <View key={opt.key}>
              <TouchableOpacity style={styles.row} onPress={() => setThemeMode(opt.key)} activeOpacity={0.7}>
                <View style={styles.rowLeft}>
                  <Ionicons name={opt.icon} size={20} color={colors.primary} style={{ marginRight: SPACING.md }} />
                  <Text style={[styles.rowLabel, { color: colors.text }]}>{t(opt.labelKey)}</Text>
                </View>
                {mode === opt.key && <Ionicons name="checkmark-circle" size={22} color={colors.primary} />}
              </TouchableOpacity>
              {idx < themeOptions.length - 1 && <View style={[styles.separator, { backgroundColor: colors.border }]} />}
            </View>
          ))}
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="notifications-outline" size={20} color={colors.primary} style={{ marginRight: SPACING.md }} />
              <Text style={[styles.rowLabel, { color: colors.text }]}>{t('settings.notifications')}</Text>
            </View>
            <Switch value={notificationsEnabled} onValueChange={setNotificationsEnabled} trackColor={{ false: colors.border, true: colors.primary }} />
          </View>
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="phone-portrait-outline" size={20} color={colors.primary} style={{ marginRight: SPACING.md }} />
              <Text style={[styles.rowLabel, { color: colors.text }]}>{t('settings.statusBar')}</Text>
            </View>
            <Switch value={showStatusBar} onValueChange={setShowStatusBar} trackColor={{ false: colors.border, true: colors.primary }} />
          </View>
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
          <TouchableOpacity style={styles.row} onPress={() => setShowLanguage(true)} activeOpacity={0.7}>
            <View style={styles.rowLeft}>
              <Ionicons name="language-outline" size={20} color={colors.primary} style={{ marginRight: SPACING.md }} />
              <Text style={[styles.rowLabel, { color: colors.text }]}>{t('settings.language')}</Text>
            </View>
            <View style={styles.rowRight}>
              <Text style={[styles.rowValue, { color: colors.textSecondary }]}>{currentLangLabel}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} style={{ marginLeft: SPACING.sm }} />
            </View>
          </TouchableOpacity>
        </View>

        <Text style={[styles.groupLabel, { color: colors.textSecondary, marginTop: SPACING.lg }]}>{t('settings.support')}</Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <NavRow colors={colors} styles={styles} icon="help-circle-outline" label={t('settings.helpSupport')} onPress={() => {}} />
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
          <NavRow colors={colors} styles={styles} icon="mail-outline" label={t('settings.contactUs')} onPress={() => {}} />
        </View>

        <Text style={[styles.groupLabel, { color: colors.textSecondary, marginTop: SPACING.lg }]}>{t('settings.about')}</Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity onPress={() => {}} activeOpacity={0.7}>
          <ValueRow colors={colors} styles={styles} icon="shield-checkmark-outline" label={t('settings.privacy')} value="Enabled" />
        </TouchableOpacity>
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
          <ValueRow colors={colors} styles={styles} icon="code-outline" label={t('settings.appVersion')} value="v1.0.0" />
        </View>

        <TouchableOpacity style={[styles.logoutBtn, { marginTop: SPACING.xl }]} onPress={() => setShowLogout(true)} activeOpacity={0.7}>
          <Text style={[styles.logoutText, { color: SEMANTIC.danger }]}>Log Out</Text>
        </TouchableOpacity>

        <View style={styles.bottomSpacer} />
      </ModalScrollView>

      <ModalSheet visible={showLanguage} onClose={() => setShowLanguage(false)} title={t('settings.languageTitle')}>
        <ModalFlatList
          data={availableLanguages}
          keyExtractor={lang => lang.code}
          initialNumToRender={availableLanguages.length}
          maxToRenderPerBatch={availableLanguages.length}
          removeClippedSubviews
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: SPACING.lg }}
          ItemSeparatorComponent={LanguageItemSeparator}
          renderItem={({ item: lang }) => {
            const selected = lang.code === language;
            return (
              <TouchableOpacity style={styles.langRow} onPress={() => { setLanguage(lang.code); setShowLanguage(false); }} activeOpacity={0.7}>
                <Text style={[styles.langLabel, { color: colors.text }, selected && { color: colors.primary, fontWeight: FONT_WEIGHT.bold }]}>{lang.label}</Text>
                {selected && <Ionicons name="checkmark-circle" size={22} color={colors.primary} />}
              </TouchableOpacity>
            );
          }}
        />
      </ModalSheet>

      {showLogout && (
        <View style={styles.logoutOverlay}>
          <View style={[styles.logoutDialog, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.logoutTitle, { color: colors.text }]}>Log Out</Text>
            <Text style={[styles.logoutMsg, { color: colors.textSecondary }]}>Are you sure you want to log out?</Text>
            <View style={styles.logoutActions}>
              <TouchableOpacity onPress={() => setShowLogout(false)} style={[styles.logoutCancel, { borderColor: colors.border }]}>
                <Text style={[styles.logoutCancelText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleLogout} style={styles.logoutConfirm}>
                <Text style={styles.logoutConfirmText}>Log Out</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

const createStyles = () =>
  StyleSheet.create({
    container: { flex: 1 },
    groupLabel: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold, letterSpacing: 1, paddingHorizontal: SPACING.lg, marginBottom: SPACING.sm },
    card: { borderRadius: RADIUS.lg, borderWidth: 1, overflow: 'hidden', ...shadow(2) },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: SPACING.lg },
    rowLeft: { flexDirection: 'row', alignItems: 'center' },
    rowLabel: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.medium },
    rowValue: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.medium },
    rowRight: { flexDirection: 'row', alignItems: 'center' },
    separator: { height: 1, marginHorizontal: SPACING.lg },
    langRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: SPACING.lg },
    langLabel: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.medium },
    logoutBtn: { borderRadius: RADIUS.md, padding: SPACING.lg, alignItems: 'center', borderWidth: 1.5, borderColor: SEMANTIC.danger, marginBottom: SPACING.xl },
    logoutText: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
    bottomSpacer: { height: SPACING.xl },
    logoutOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: SPACING.xl },
    logoutDialog: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.xl, width: '100%', alignItems: 'center' },
    logoutTitle: { fontSize: FONT_SIZE.xl, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.xs },
    logoutMsg: { fontSize: FONT_SIZE.md, textAlign: 'center', marginBottom: SPACING.lg },
    logoutActions: { flexDirection: 'row', gap: SPACING.md, width: '100%' },
    logoutCancel: { flex: 1, padding: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, alignItems: 'center' },
    logoutCancelText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    logoutConfirm: { flex: 1, padding: SPACING.md, borderRadius: RADIUS.md, backgroundColor: SEMANTIC.danger, alignItems: 'center' },
    logoutConfirmText: { color: '#fff', fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.bold },
  });

export default SellerSettingsScreen;