import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { launchImageLibrary } from 'react-native-image-picker';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../../app/theme/ThemeContext';
import { useLanguage } from '../../../context/LanguageContext';
import ScreenHeader from '../../../components/common/ScreenHeader';
import InputField from '../../../components/inputs/InputField';
import Button from '../../../components/buttons/Button';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ProfileSection from '../../../components/cards/ProfileSection';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { saveProfilePhoto, loadProfilePhoto } from '../../../utils/profilePhoto';
import { useNotifications, OrderProductInfo } from '../../../context/NotificationContext';
import { logger } from '../../../utils/logger';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  shadow,
} from '../../../app/theme/design';

type Props = NativeStackScreenProps<RootStackParamList, 'EditProfile'>;

const getCurrentUserId = async () => {
  const id = await AsyncStorage.getItem('@current_user_id');
  return id && id !== 'guest' ? id : 'guest';
};

const EditProfileScreen = ({}: Props) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const styles = createStyles();
  const navigation = useNavigation<any>();
  const { addNotification } = useNotifications();

  const [userId, setUserId] = useState<string>('guest');
  const [userData, setUserData] = useState<any>(null);
  const [photo, setPhoto] = useState<string | null>(null);

  const [settingsName, setSettingsName] = useState('');
  const [settingsEmail, setSettingsEmail] = useState('');
  const [settingsPhone, setSettingsPhone] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);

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

  const loadUser = useCallback(async () => {
    try {
      const id = await getCurrentUserId();
      setUserId(id);
      const allUsersJson = await AsyncStorage.getItem('@all_users');
      const allUsers = allUsersJson ? JSON.parse(allUsersJson) : {};
      const user = allUsers[id] || null;
      if (user) {
        setUserData(user);
        setSettingsName(user.name || '');
        setSettingsEmail(user.email || '');
        setSettingsPhone(user.phone || '');
      }
      const p = await loadProfilePhoto(id);
      setPhoto(p);
    } catch (e) {
      logger.log('Error loading user', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadUser();
    }, [loadUser]),
  );

  const handleChangePhoto = () => {
    if (photoLoading) return;
    setPhotoLoading(true);
    launchImageLibrary({ mediaType: 'photo' }, (resp: any) => {
      if (resp.didCancel) {
        setPhotoLoading(false);
        return;
      }
      const uri = resp.assets?.[0]?.uri;
      if (uri) {
        saveProfilePhoto(userId, uri)
          .then(() => {
            setPhoto(uri);
            notifyProfileChange(
              'Profile Picture Updated',
              'Your profile photo was updated successfully.',
            );
          })
          .catch(e => logger.error('EditProfileScreen: saveProfilePhoto error', e))
          .finally(() => setPhotoLoading(false));
      } else {
        setPhotoLoading(false);
      }
    });
  };

  const handleSaveSettings = async () => {
    if (saving) return;
    const e: Record<string, string> = {};
    if (!settingsName.trim()) e.name = t('validation.nameRequired');
    if (!settingsEmail.trim()) e.email = t('validation.emailRequired');
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setSaving(true);
    try {
      const id = await getCurrentUserId();
      const allUsersJson = await AsyncStorage.getItem('@all_users');
      const allUsers = allUsersJson ? JSON.parse(allUsersJson) : {};
      if (allUsers[id]) {
        allUsers[id].name = settingsName;
        allUsers[id].email = settingsEmail;
        allUsers[id].phone = settingsPhone;
        await AsyncStorage.setItem('@all_users', JSON.stringify(allUsers));
        await AsyncStorage.setItem('user', JSON.stringify(allUsers[id]));
        setUserData(allUsers[id]);

        if (userData?.name !== settingsName) {
          notifyProfileChange(
            t('msg.nameUpdated'),
            t('msg.nameUpdatedBody', { name: settingsName }),
          );
        }
        if (userData?.email !== settingsEmail) {
          notifyProfileChange(
            t('msg.emailUpdated'),
            t('msg.emailUpdatedBody', { email: settingsEmail }),
          );
        }
        if (userData?.phone !== settingsPhone) {
          notifyProfileChange(
            t('msg.phoneUpdated'),
            t('msg.phoneUpdatedBody', { phone: settingsPhone }),
          );
        }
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

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ModalScrollView
          contentContainerStyle={{ padding: SPACING.screen }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
        <View style={styles.avatarBlock}>
          <TouchableOpacity
            style={[
              styles.avatar,
              { backgroundColor: colors.surface, borderColor: colors.primary },
            ]}
            onPress={handleChangePhoto}
            activeOpacity={0.8}
          >
            {photo ? (
              <Image source={{ uri: photo }} style={styles.avatarImage} />
            ) : (
              <Text style={[styles.avatarText, { color: colors.primary }]}>
                {userData?.name?.charAt(0).toUpperCase() || 'U'}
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
            label={t('editProfile.fullName')}
            type="name"
            value={settingsName}
            onChangeText={val => {
              setSettingsName(val);
              if (errors.name) setErrors(({ name: _name, ...rest }) => rest);
            }}
            placeholder={t('editProfile.fullName')}
            error={errors.name}
          />
          <InputField
            label={t('editProfile.email')}
            type="email"
            value={settingsEmail}
            onChangeText={val => {
              setSettingsEmail(val);
              if (errors.email) setErrors(({ email: _email, ...rest }) => rest);
            }}
            placeholder={t('editProfile.email')}
            error={errors.email}
          />
          <InputField
            label={t('editProfile.phone')}
            type="phone"
            value={settingsPhone}
            onChangeText={setSettingsPhone}
            placeholder={t('editProfile.phone')}
          />
          <Button
            title={t('editProfile.saveChanges')}
            style={{ marginTop: SPACING.lg }}
            onPress={handleSaveSettings}
            loading={saving}
            disabled={saving}
          />
        </View>

        <ProfileSection
          title={t('editProfile.account')}
          items={[
            {
              icon: 'location-outline',
              label: t('editProfile.manageAddress'),
              onPress: () => navigation.navigate('ShippingAddress'),
            },
          ]}
        />
        </ModalScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const createStyles = () =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    keyboardView: {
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
