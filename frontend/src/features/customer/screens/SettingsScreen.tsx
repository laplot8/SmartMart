import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Switch,
} from 'react-native';
import { Linking, Share } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../../app/theme/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { useLanguage } from '../../../context/LanguageContext';
import { useStatusBarPref } from '../../../context/StatusBarContext';
import ScreenHeader from '../../../components/common/ScreenHeader';
import ModalSheet from '../../../components/layouts/ModalSheet';
import { ModalScrollView, ModalFlatList } from '../../../components/layouts/ModalScrollViews';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import DeleteAccountDialog from '../../../components/dialogs/DeleteAccountDialog';
import Button from '../../../components/buttons/Button';
import { useNotificationToggle } from '../../../hooks/useNotificationToggle';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  shadow,
} from '../../../app/theme/design';
import { logger } from '../../../utils/logger';
import { showToast } from '../../../utils/toast';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

const APP_VERSION = '1.0.0';

const themeOptions: Array<{
  key: 'light' | 'dark' | 'system';
  labelKey: string;
  icon: string;
}> = [
  { key: 'light', labelKey: 'settings.light', icon: 'sunny' },
  { key: 'dark', labelKey: 'settings.dark', icon: 'moon' },
  { key: 'system', labelKey: 'settings.system', icon: 'phone-portrait' },
];

type RowStyles = any;
type RowColors = any;

const NavRow = ({
  icon,
  label,
  onPress,
  colors,
  styles,
  disabled,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  colors: RowColors;
  styles: RowStyles;
  disabled?: boolean;
}) => (
  <TouchableOpacity
    style={styles.row}
    onPress={onPress}
    activeOpacity={0.7}
    disabled={disabled}
  >
    <View style={styles.rowLeft}>
      <Ionicons
        name={icon}
        size={20}
        color={colors.primary}
        style={{ marginRight: SPACING.md }}
      />
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
    </View>
    <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
  </TouchableOpacity>
);

const ValueRow = ({
  icon,
  label,
  value,
  colors,
  styles,
}: {
  icon: string;
  label: string;
  value: string;
  colors: RowColors;
  styles: RowStyles;
}) => (
  <View style={styles.row}>
    <View style={styles.rowLeft}>
      <Ionicons
        name={icon}
        size={20}
        color={colors.primary}
        style={{ marginRight: SPACING.md }}
      />
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
    </View>
    <Text style={[styles.rowValue, { color: colors.textSecondary }]}>
      {value}
    </Text>
  </View>
);

const languageStyles = StyleSheet.create({
  separator: {
    height: 1,
    marginHorizontal: SPACING.lg,
  },
});

const LanguageItemSeparator = () => {
  const { colors } = useTheme();
  return (
    <View
      style={[languageStyles.separator, { backgroundColor: colors.border }]}
    />
  );
};

const SettingsScreen = ({}: Props) => {
  const { colors, mode, setThemeMode } = useTheme();
  const { isAuthenticated, logout } = useAuth();
  const { t, language, setLanguage, availableLanguages } = useLanguage();
  const { showStatusBar, setShowStatusBar } = useStatusBarPref();
  const styles = createStyles();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  const { enabled: notificationsEnabled, handleToggle: handleToggleNotifications } = useNotificationToggle();
  const [showLanguage, setShowLanguage] = useState(false);
  const [shareLoading, setShareLoading] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);

  const handleHelpSupport = () => navigation.navigate('CustomerService');
  const handleContactUs = () => navigation.navigate('CustomerService');

  const handleAbout = () => navigation.navigate('About');

  const handleTerms = () => navigation.navigate('Terms');

  const handlePrivacy = () => navigation.navigate('Privacy');

  const handleRateApp = () => {
    const url =
      'https://play.google.com/store/apps/details?id=com.smartmart';
    Linking.openURL(url).catch(() =>
      showAlert({
        title: t('msg.error'),
        message: t('msg.storeFail'),
        variant: 'error',
      }),
    );
  };

  const handleShareApp = async () => {
    if (shareLoading) return;
    setShareLoading(true);
    try {
      await Share.share({
        message:
          'Check out SmartMart — your one-stop shop for everything you love! Download now and enjoy a seamless shopping experience.',
        title: 'SmartMart',
      });
    } catch (e) {
      logger.error('SettingsScreen: handleShareApp error', e);
      showAlert({ title: t('msg.error'), message: t('msg.shareFail'), variant: 'error' });
    } finally {
      setShareLoading(false);
    }
  };

  const currentLangLabel =
    availableLanguages.find(l => l.code === language)?.label ?? language;

  const handleLogout = async () => {
    if (logoutLoading) return;
    setLogoutLoading(true);
    try {
      await logout();
      navigation.reset({
        index: 0,
        routes: [{ name: 'Login' }],
      });
    } finally {
      setLogoutLoading(false);
    }
  };

  const confirmLogout = () => {
    showAlert({
      title: 'Logout',
      message: 'Are you sure you want to log out of your account?',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Logout', style: 'destructive', onPress: handleLogout },
      ],
    });
  };

  const handleAccountDeleted = () => {
    setShowDeleteAccount(false);
    showToast.success('Your account has been scheduled for deletion.');
    navigation.reset({
      index: 0,
      routes: [{ name: 'Login' }],
    });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title={t('settings.title')} />

      <ModalScrollView
        contentContainerStyle={{
          padding: SPACING.screen,
          paddingBottom: insets.bottom + SPACING.xxxl,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>
          {t('settings.preferences')}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {themeOptions.map((opt, idx) => (
            <View key={opt.key}>
              <TouchableOpacity
                style={styles.row}
                onPress={() => setThemeMode(opt.key)}
                activeOpacity={0.7}
              >
                <View style={styles.rowLeft}>
                  <Ionicons
                    name={opt.icon}
                    size={20}
                    color={colors.primary}
                    style={{ marginRight: SPACING.md }}
                  />
                  <Text style={[styles.rowLabel, { color: colors.text }]}>
                    {t(opt.labelKey)}
                  </Text>
                </View>
                {mode === opt.key && (
                  <Ionicons
                    name="checkmark-circle"
                    size={22}
                    color={colors.primary}
                  />
                )}
              </TouchableOpacity>
              {idx < themeOptions.length - 1 && (
                <View
                  style={[styles.separator, { backgroundColor: colors.border }]}
                />
              )}
            </View>
          ))}

          <View style={[styles.separator, { backgroundColor: colors.border }]} />

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons
                name="notifications-outline"
                size={20}
                color={colors.primary}
                style={{ marginRight: SPACING.md }}
              />
              <Text style={[styles.rowLabel, { color: colors.text }]}>
                {t('settings.notifications')}
              </Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={handleToggleNotifications}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          <View style={[styles.separator, { backgroundColor: colors.border }]} />

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons
                name="phone-portrait-outline"
                size={20}
                color={colors.primary}
                style={{ marginRight: SPACING.md }}
              />
              <Text style={[styles.rowLabel, { color: colors.text }]}>
                {t('settings.statusBar')}
              </Text>
            </View>
            <Switch
              value={showStatusBar}
              onValueChange={setShowStatusBar}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          <View style={[styles.separator, { backgroundColor: colors.border }]} />

          <TouchableOpacity
            style={styles.row}
            onPress={() => setShowLanguage(true)}
            activeOpacity={0.7}
          >
            <View style={styles.rowLeft}>
              <Ionicons
                name="language-outline"
                size={20}
                color={colors.primary}
                style={{ marginRight: SPACING.md }}
              />
              <Text style={[styles.rowLabel, { color: colors.text }]}>
                {t('settings.language')}
              </Text>
            </View>
            <View style={styles.rowRight}>
              <Text style={[styles.rowValue, { color: colors.textSecondary }]}>
                {currentLangLabel}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textSecondary}
                style={{ marginLeft: SPACING.sm }}
              />
            </View>
          </TouchableOpacity>
        </View>

        <Text
          style={[styles.groupLabel, { color: colors.textSecondary, marginTop: SPACING.lg }]}
        >
          {t('settings.support')}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <NavRow
            colors={colors}
            styles={styles}
            icon="help-circle-outline"
            label={t('settings.helpSupport')}
            onPress={handleHelpSupport}
          />
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
          <NavRow
            colors={colors}
            styles={styles}
            icon="mail-outline"
            label={t('settings.contactUs')}
            onPress={handleContactUs}
          />
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
          <NavRow
            colors={colors}
            styles={styles}
            icon="star-outline"
            label={t('settings.rateApp')}
            onPress={handleRateApp}
          />
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
          <NavRow
            colors={colors}
            styles={styles}
            icon="share-social-outline"
            label={t('settings.shareApp')}
            onPress={handleShareApp}
            disabled={shareLoading}
          />
        </View>

        <Text
          style={[styles.groupLabel, { color: colors.textSecondary, marginTop: SPACING.lg }]}
        >
          {t('settings.about')}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <NavRow
            colors={colors}
            styles={styles}
            icon="information-circle-outline"
            label={t('settings.aboutApp')}
            onPress={handleAbout}
          />
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
          <NavRow
            colors={colors}
            styles={styles}
            icon="document-text-outline"
            label={t('settings.terms')}
            onPress={handleTerms}
          />
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
          <NavRow
            colors={colors}
            styles={styles}
            icon="shield-checkmark-outline"
            label={t('settings.privacy')}
            onPress={handlePrivacy}
          />
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
          <ValueRow
            colors={colors}
            styles={styles}
            icon="code-outline"
            label={t('settings.appVersion')}
            value={`v${APP_VERSION}`}
          />
        </View>

        {isAuthenticated && (
          <>
            <Text
              style={[styles.groupLabel, { color: colors.textSecondary, marginTop: SPACING.lg }]}
            >
              {t('settings.account')}
            </Text>
            <Button
              title={t('profile.logout')}
              variant="danger-outline"
              onPress={confirmLogout}
              loading={logoutLoading}
              disabled={logoutLoading}
              style={styles.logoutBtn}
            />
            <Button
              title="Delete Account"
              variant="danger-outline"
              onPress={() => setShowDeleteAccount(true)}
              style={[styles.logoutBtn, { marginTop: SPACING.sm }]}
            />
          </>
        )}

        <View style={styles.bottomSpacer} />
      </ModalScrollView>

      <ModalSheet
        visible={showLanguage}
        onClose={() => setShowLanguage(false)}
        title={t('settings.languageTitle')}
      >
        <ModalFlatList
          data={availableLanguages}
          keyExtractor={lang => lang.code}
          initialNumToRender={availableLanguages.length}
          maxToRenderPerBatch={availableLanguages.length}
          removeClippedSubviews={true}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: SPACING.lg }}
          ItemSeparatorComponent={LanguageItemSeparator}
          ListEmptyComponent={
            <Text style={[styles.langLabel, { color: colors.textSecondary }]}>
              {t('settings.noLanguages')}
            </Text>
          }
          renderItem={({ item: lang }) => {
            const selected = lang.code === language;
            return (
              <TouchableOpacity
                style={styles.langRow}
                onPress={() => {
                  setLanguage(lang.code);
                  setShowLanguage(false);
                }}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.langLabel,
                    { color: colors.text },
                    selected && { color: colors.primary, fontWeight: FONT_WEIGHT.bold },
                  ]}
                >
                  {lang.label}
                </Text>
                {selected && (
                  <Ionicons
                    name="checkmark-circle"
                    size={22}
                    color={colors.primary}
                  />
                )}
              </TouchableOpacity>
            );
          }}
        />
      </ModalSheet>

      <DeleteAccountDialog
        visible={showDeleteAccount}
        onClose={() => setShowDeleteAccount(false)}
        onDeleted={handleAccountDeleted}
      />
    </SafeAreaView>
  );
};

const createStyles = () =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    groupLabel: {
      fontSize: FONT_SIZE.xs,
      fontWeight: FONT_WEIGHT.bold,
      letterSpacing: 1,
      paddingHorizontal: SPACING.lg,
      marginBottom: SPACING.sm,
    },
    card: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      overflow: 'hidden',
      ...shadow(2),
    },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: SPACING.lg,
    },
    rowLeft: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    rowLabel: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.medium,
    },
    rowValue: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.medium,
    },
    rowRight: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    separator: {
      height: 1,
      marginHorizontal: SPACING.lg,
    },
    langRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: SPACING.lg,
    },
    langLabel: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.medium,
    },
    bottomSpacer: {
      height: SPACING.xl,
    },
    logoutBtn: {
      width: '100%',
      paddingVertical: SPACING.lg,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      borderWidth: 1.5,
    },
  });

export default SettingsScreen;
