import React, { useState, useRef } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../../../app/theme/ThemeContext';
import { useLanguage } from '../../../context/LanguageContext';
import { useAuth } from '../../../context/AuthContext';
import ScreenHeader from '../../../components/common/ScreenHeader';
import InputField from '../../../components/inputs/InputField';
import Button from '../../../components/buttons/Button';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useNotifications } from '../../../context/NotificationContext';
import { SPACING, FONT_SIZE, FONT_LINE_HEIGHT } from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'ChangePassword'>;

const ChangePasswordScreen = ({}: Props) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const styles = createStyles();
  const { addNotification } = useNotifications();
  const { changePassword } = useAuth();

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const newPasswordRef = useRef<TextInput>(null);
  const confirmNewPasswordRef = useRef<TextInput>(null);

  const notifyProfileChange = (title: string, message: string) =>
    addNotification({ title, message, category: 'Security' });

  const handleChangePassword = async () => {
    if (saving) return;
    const e: Record<string, string> = {};
    if (!oldPassword.trim()) e.oldPassword = t('validation.oldRequired');
    if (!newPassword.trim()) e.newPassword = t('validation.newRequired');
    if (!confirmNewPassword.trim())
      e.confirmNewPassword = t('validation.confirmRequired');
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    if (newPassword === oldPassword) {
      showAlert({
        title: t('msg.error'),
        message: t('msg.passwordSameAsOld'),
        variant: 'error',
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      showAlert({
        title: t('msg.error'),
        message: t('msg.passwordMismatch'),
        variant: 'error',
      });
      return;
    }
    if (newPassword.length < 8) {
      showAlert({
        title: t('msg.error'),
        message: t('msg.passwordShort'),
        variant: 'error',
      });
      return;
    }
    setSaving(true);
    try {
      await changePassword(oldPassword, newPassword);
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
    } catch {
      // error toast already shown by AuthContext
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
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => newPasswordRef.current?.focus()}
          required
        />
        <InputField
          ref={newPasswordRef}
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
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => confirmNewPasswordRef.current?.focus()}
          required
        />
        <InputField
          ref={confirmNewPasswordRef}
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
          returnKeyType="done"
          onSubmitEditing={handleChangePassword}
          required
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
