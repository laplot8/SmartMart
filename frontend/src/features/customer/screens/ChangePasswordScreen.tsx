import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../../../app/theme/ThemeContext';
import { useLanguage } from '../../../context/LanguageContext';
import ScreenHeader from '../../../components/common/ScreenHeader';
import InputField from '../../../components/inputs/InputField';
import Button from '../../../components/buttons/Button';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useNotifications, OrderProductInfo } from '../../../context/NotificationContext';
import { SPACING, FONT_SIZE, FONT_LINE_HEIGHT } from '../../../app/theme/design';
import { verifyPassword, hashPassword } from '../../../utils/password';
import { logger } from '../../../utils/logger';

type Props = NativeStackScreenProps<RootStackParamList, 'ChangePassword'>;

const getCurrentUserId = async () => {
  const id = await AsyncStorage.getItem('@current_user_id');
  return id && id !== 'guest' ? id : 'guest';
};

const ChangePasswordScreen = ({}: Props) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const styles = createStyles();
  const { addNotification } = useNotifications();

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const notifyProfileChange = (title: string, message: string) =>
    addNotification({
      orderType: 'system',
      title,
      message,
      products: [] as OrderProductInfo[],
      totalQuantity: 0,
      totalBill: 0,
      date: '',
      time: '',
    });

  const handleChangePassword = async () => {
    if (saving) return;
    const e: Record<string, string> = {};
    if (!oldPassword.trim()) e.oldPassword = t('validation.oldRequired');
    if (!newPassword.trim()) e.newPassword = t('validation.newRequired');
    if (!confirmNewPassword.trim())
      e.confirmNewPassword = t('validation.confirmRequired');
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    if (newPassword !== confirmNewPassword) {
      showAlert({
        title: t('msg.error'),
        message: t('msg.passwordMismatch'),
        variant: 'error',
      });
      return;
    }
    if (newPassword.length < 6) {
      showAlert({
        title: t('msg.error'),
        message: t('msg.passwordShort'),
        variant: 'error',
      });
      return;
    }
    setSaving(true);
    try {
      const id = await getCurrentUserId();
      const allUsersJson = await AsyncStorage.getItem('@all_users');
      const allUsers = allUsersJson ? JSON.parse(allUsersJson) : {};
      if (allUsers[id]) {
        if (!verifyPassword(oldPassword, allUsers[id].password)) {
          showAlert({
            title: t('msg.error'),
            message: t('msg.oldIncorrect'),
            variant: 'error',
          });
          return;
        }
        allUsers[id].password = hashPassword(newPassword);
        await AsyncStorage.setItem('@all_users', JSON.stringify(allUsers));
      }
      setOldPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      notifyProfileChange(
        t('msg.passwordChangedTitle'),
        t('msg.passwordChangedBody'),
      );
      showAlert({
        title: t('msg.success'),
        message: t('msg.passwordChanged'),
        variant: 'success',
      });
    } catch (err) {
      logger.error('ChangePasswordScreen: changePassword error', err);
      showAlert({
        title: t('msg.error'),
        message: t('msg.passwordFail'),
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title={t('editProfile.changePassword')} />

      <KeyboardScreen
        contentContainerStyle={{ padding: SPACING.screen }}
        keyboardVerticalOffset={SPACING.md}
      >
        <Text style={[styles.intro, { color: colors.textSecondary }]}>
          {t('changePassword.intro')}
        </Text>

        <InputField
          label={t('changePassword.oldPassword')}
          type="password"
          value={oldPassword}
          onChangeText={value => {
            setOldPassword(value);
            if (errors.oldPassword)
              setErrors(x => ({ ...x, oldPassword: '' }));
          }}
          placeholder={t('changePassword.oldPassword')}
          secure
          error={errors.oldPassword}
        />
        <InputField
          label={t('changePassword.newPassword')}
          type="password"
          value={newPassword}
          onChangeText={value => {
            setNewPassword(value);
            if (errors.newPassword)
              setErrors(x => ({ ...x, newPassword: '' }));
          }}
          placeholder={t('changePassword.newPassword')}
          secure
          error={errors.newPassword}
        />
        <InputField
          label={t('changePassword.confirmPassword')}
          type="password"
          value={confirmNewPassword}
          onChangeText={value => {
            setConfirmNewPassword(value);
            if (errors.confirmNewPassword)
              setErrors(x => ({ ...x, confirmNewPassword: '' }));
          }}
          placeholder={t('changePassword.confirmPassword')}
          secure
          error={errors.confirmNewPassword}
        />

        <Button
          title={t('action.save')}
          style={{ marginTop: SPACING.lg }}
          onPress={handleChangePassword}
          loading={saving}
          disabled={saving}
        />
      </KeyboardScreen>
    </SafeAreaView>
  );
};

const createStyles = () =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    intro: {
      fontSize: FONT_SIZE.lg,
      lineHeight: FONT_LINE_HEIGHT.relaxed,
      marginBottom: SPACING.lg,
    },
  });

export default ChangePasswordScreen;
