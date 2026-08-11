import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { launchImageLibrary } from 'react-native-image-picker';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../../app/theme/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { useLanguage } from '../../../context/LanguageContext';
import ScreenHeader from '../../../components/common/ScreenHeader';
import InputField from '../../../components/inputs/InputField';
import Button from '../../../components/buttons/Button';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useNotifications } from '../../../context/NotificationContext';
import { logger } from '../../../utils/logger';
import { showToast } from '../../../utils/toast';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'EditProfile'>;

const EditProfileScreen = ({}: Props) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const styles = createStyles();
  const { addNotification } = useNotifications();
  const { user: authUser, updateUser, updateAvatar } = useAuth();

  const [settingsFirstName, setSettingsFirstName] = useState(authUser?.firstName || '');
  const [settingsLastName, setSettingsLastName] = useState(authUser?.lastName || '');
  const [settingsPhone, setSettingsPhone] = useState(authUser?.phone || '');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);
  const lastNameRef = useRef<TextInput>(null);
  const phoneRef = useRef<TextInput>(null);

  const hasChanges =
    settingsFirstName.trim() !== (authUser?.firstName || '') ||
    settingsLastName.trim() !== (authUser?.lastName || '') ||
    settingsPhone.trim() !== (authUser?.phone || '');

  const notifyProfileChange = (title: string, message: string) =>
    addNotification({
      title,
      message,
      category: 'Profile',
      actions: [{ label: 'View Profile', screen: 'Main', params: { screen: 'ProfileTab' } }],
    });

  const handleChangePhoto = () => {
    if (photoLoading || !authUser?.id) return;
    launchImageLibrary({ mediaType: 'photo' }, (resp: any) => {
      if (resp.didCancel) return;
      const asset = resp.assets?.[0];
      if (!asset?.uri) return;
      setPhotoLoading(true);
      updateAvatar({
        uri: asset.uri,
        name: asset.fileName ?? `avatar_${Date.now()}.jpg`,
        type: asset.type ?? 'image/jpeg',
      })
        .then(() => {
          notifyProfileChange(
            'Profile Picture Updated',
            'Your profile photo was updated successfully.',
          );
        })
        .catch(e => {
          logger.error('EditProfileScreen: updateAvatar error', e);
          showToast.error('Failed to update profile photo. Please try again.');
        })
        .finally(() => setPhotoLoading(false));
    });
  };

  const handleSaveSettings = async () => {
    if (saving) return;
    const e: Record<string, string> = {};
    if (!settingsFirstName.trim()) e.firstName = t('validation.nameRequired');
    if (!settingsLastName.trim()) e.lastName = t('validation.nameRequired');
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setSaving(true);
    try {
      const nameChanged =
        authUser?.firstName !== settingsFirstName || authUser?.lastName !== settingsLastName;
      const phoneChanged = (authUser?.phone || '') !== settingsPhone;

      await updateUser({
        firstName: settingsFirstName,
        lastName: settingsLastName,
        phone: settingsPhone,
      });

      if (nameChanged) {
        notifyProfileChange(
          t('msg.nameUpdated'),
          t('msg.nameUpdatedBody', { name: `${settingsFirstName} ${settingsLastName}` }),
        );
      }
      if (phoneChanged) {
        notifyProfileChange(
          t('msg.phoneUpdated'),
          t('msg.phoneUpdatedBody', { phone: settingsPhone }),
        );
      }

      showAlert({
        title: t('msg.success'),
        message: t('msg.profileUpdated'),
        variant: 'success',
      });
    } catch {
      showAlert({
        title: t('msg.error'),
        message: t('msg.updateFailed'),
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title={t('editProfile.title')} />

      <KeyboardScreen contentContainerStyle={{ padding: SPACING.screen }}>
        <View style={styles.avatarBlock}>
          <TouchableOpacity
            style={[
              styles.avatar,
              { backgroundColor: colors.surface, borderColor: colors.primary },
            ]}
            onPress={handleChangePhoto}
            activeOpacity={0.8}
          >
            {authUser?.avatar ? (
              <Image source={{ uri: authUser.avatar }} style={styles.avatarImage} />
            ) : (
              <Text style={[styles.avatarText, { color: colors.primary }]}>
                {authUser?.firstName?.charAt(0).toUpperCase() || 'U'}
              </Text>
            )}
            <View
              style={[styles.cameraBadge, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="camera" size={16} color="#fff" />
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleChangePhoto}
            disabled={photoLoading}
          >
            <Text style={[styles.changePhotoText, { color: colors.primary }]}>
              {t('editProfile.changePhoto')}
            </Text>
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>
            {t('editProfile.info')}
          </Text>
          <InputField
            label={t('editProfile.firstName')}
            type="name"
            value={settingsFirstName}
            onChangeText={val => {
              setSettingsFirstName(val);
              if (errors.firstName) setErrors(({ firstName: _firstName, ...rest }) => rest);
            }}
            placeholder={t('editProfile.firstName')}
            error={errors.firstName}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => lastNameRef.current?.focus()}
            required
          />
          <InputField
            ref={lastNameRef}
            label={t('editProfile.lastName')}
            type="name"
            value={settingsLastName}
            onChangeText={val => {
              setSettingsLastName(val);
              if (errors.lastName) setErrors(({ lastName: _lastName, ...rest }) => rest);
            }}
            placeholder={t('editProfile.lastName')}
            error={errors.lastName}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => phoneRef.current?.focus()}
            required
          />
          <InputField
            label={t('editProfile.email')}
            type="email"
            value={authUser?.email || ''}
            onChangeText={() => {}}
            editable={false}
          />
          <InputField
            ref={phoneRef}
            label={t('editProfile.phone')}
            type="phone"
            value={settingsPhone}
            onChangeText={setSettingsPhone}
            placeholder={t('editProfile.phone')}
            returnKeyType="done"
            onSubmitEditing={handleSaveSettings}
          />
          <Button
            title={t('editProfile.saveChanges')}
            style={{ marginTop: SPACING.lg }}
            onPress={handleSaveSettings}
            loading={saving}
            disabled={saving || !hasChanges}
          />
        </View>
      </KeyboardScreen>
    </SafeAreaView>
  );
};

const createStyles = () =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    avatarBlock: {
      alignItems: 'center',
      marginTop: SPACING.md,
      marginBottom: SPACING.md,
    },
    avatar: {
      width: 104,
      height: 104,
      borderRadius: 52,
      borderWidth: 3,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      ...shadow(2),
    },
    avatarImage: {
      width: '100%',
      height: '100%',
    },
    avatarText: {
      fontSize: FONT_SIZE.hero,
      fontWeight: FONT_WEIGHT.bold,
    },
    cameraBadge: {
      position: 'absolute',
      right: 4,
      bottom: 4,
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: '#fff',
    },
    changePhotoText: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
      marginTop: SPACING.sm,
    },
    card: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      marginTop: SPACING.md,
      overflow: 'hidden',
      padding: SPACING.lg,
      ...shadow(2),
    },
    groupLabel: {
      fontSize: FONT_SIZE.xs,
      fontWeight: FONT_WEIGHT.bold,
      letterSpacing: 1,
      marginBottom: SPACING.sm,
    },
    modalBody: {
      padding: SPACING.lg,
    },
  });

export default EditProfileScreen;
