import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { useLanguage } from '../../../context/LanguageContext';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  shadow,
} from '../../../app/theme/design';
import { loadProfilePhoto } from '../../../utils/profilePhoto';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import ProfileHeader from '../../../components/cards/ProfileHeader';
import ProfileSection from '../../../components/cards/ProfileSection';
import Button from '../../../components/buttons/Button';
import { logger } from '../../../utils/logger';

const ProfileScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { setCurrentUser, user: authUser } = useAuth();
  const { t } = useLanguage();
  const [userData, setUserData] = useState<any>(null);
  const [isGuest, setIsGuest] = useState(true);
  const [photo, setPhoto] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [logoutLoading, setLogoutLoading] = useState(false);

  const checkLoginStatus = useCallback(async () => {
    try {
      const currentUserId = await AsyncStorage.getItem('@current_user_id');
      if (currentUserId && currentUserId !== 'guest') {
        const allUsersJson = await AsyncStorage.getItem('@all_users');
        if (allUsersJson) {
          const allUsers = JSON.parse(allUsersJson);
          const user = allUsers[currentUserId];
          if (user) {
            setUserData(user);
            setIsGuest(false);
            loadProfilePhoto(currentUserId).then(setPhoto);
            return;
          }
        }
      }
      const user = await AsyncStorage.getItem('user');
      if (user) {
        const parsed = JSON.parse(user);
        setUserData(parsed);
        setIsGuest(false);
        loadProfilePhoto(parsed.id || 'guest').then(setPhoto);
      } else {
        setIsGuest(true);
        setUserData(null);
      }
    } catch (error) {
      logger.log('Error fetching user', error);
    } finally {
      setInitializing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      checkLoginStatus();
    }, [checkLoginStatus]),
  );

  const { refreshing, onRefresh } = useRefresh(checkLoginStatus);

  const handleLogout = async () => {
    if (logoutLoading) return;
    setLogoutLoading(true);
    try {
      await AsyncStorage.removeItem('user');
      await setCurrentUser(null);
      setIsGuest(true);
      setUserData(null);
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

  const goToLogin = () =>
    navigation.navigate('Login', { from: 'Profile' });

  const guestBenefits = [
    {
      icon: 'receipt-outline',
      title: t('profile.benefit.track'),
      desc: t('profile.benefit.trackDesc'),
    },
    {
      icon: 'location-outline',
      title: t('profile.benefit.address'),
      desc: t('profile.benefit.addressDesc'),
    },
    {
      icon: 'card-outline',
      title: t('profile.benefit.payment'),
      desc: t('profile.benefit.paymentDesc'),
    },
    {
      icon: 'pricetag-outline',
      title: t('profile.benefit.deals'),
      desc: t('profile.benefit.dealsDesc'),
    },
  ];

  if (initializing) {
    return (
      <View
        style={[
          styles.container,
          { backgroundColor: colors.background },
          styles.center,
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ProfileHeader
        isGuest={isGuest}
        name={userData?.name}
        email={userData?.email}
        photo={photo}
        onEditPress={() => navigation.navigate('EditProfile')}
      />

      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.profileBody}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {isGuest ? (
          <>
            <View
              style={[
                styles.benefitsCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={styles.benefitsHeader}>
                <View
                  style={[
                    styles.benefitsHeaderIcon,
                    { backgroundColor: colors.primary + '14' },
                  ]}
                >
                  <Ionicons name="gift-outline" size={22} color={colors.primary} />
                </View>
                <View style={styles.benefitsHeaderText}>
                  <Text
                    style={[styles.benefitsTitle, { color: colors.text }]}
                    >
                      {t('profile.unlockTitle')}
                    </Text>
                    <Text
                      style={[styles.benefitsSub, { color: colors.textSecondary }]}
                    >
                      {t('profile.unlockSub')}
                    </Text>
                </View>
              </View>

              {guestBenefits.map(b => (
                <View style={styles.benefitRow} key={b.title}>
                  <View
                    style={[
                      styles.benefitIcon,
                      { backgroundColor: colors.primary + '14' },
                    ]}
                  >
                    <Ionicons
                      name={b.icon}
                      size={18}
                      color={colors.primary}
                    />
                  </View>
                  <View style={styles.benefitTextWrap}>
                    <Text
                      style={[styles.benefitTitle, { color: colors.text }]}
                    >
                      {b.title}
                    </Text>
                    <Text
                      style={[
                        styles.benefitDesc,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {b.desc}
                    </Text>
                  </View>
                </View>
              ))}

              <Button
                title={t('profile.loginSignup')}
                onPress={goToLogin}
                style={styles.guestCta}
              />
            </View>
          </>
        ) : (
          <>
            {(authUser?.role === 'seller' || authUser?.role === 'admin') && (
              <ProfileSection
                title="Dashboard"
                items={[
                  ...(authUser?.role === 'seller'
                    ? [
                        {
                          icon: 'storefront-outline',
                          label: 'Seller Dashboard',
                          onPress: () => navigation.navigate('Seller'),
                        },
                      ]
                    : []),
                  ...(authUser?.role === 'admin'
                    ? [
                        {
                          icon: 'shield-checkmark-outline',
                          label: 'Admin Dashboard',
                          onPress: () => navigation.navigate('Admin'),
                        },
                      ]
                    : []),
                ]}
              />
            )}

            <ProfileSection
              title={t('profile.account')}
              items={[
                {
                  icon: 'cube-outline',
                  label: t('profile.myOrders'),
                  onPress: () => navigation.navigate('MyOrders'),
                },
                {
                  icon: 'location-outline',
                  label: t('profile.shippingAddress'),
                  onPress: () => navigation.navigate('ShippingAddress'),
                },
                {
                  icon: 'card-outline',
                  label: t('profile.paymentMethods'),
                  onPress: () => navigation.navigate('PaymentMethods'),
                },
              ]}
            />

            <ProfileSection
              title={t('profile.security')}
              items={[
                {
                  icon: 'lock-closed-outline',
                  label: t('editProfile.changePassword'),
                  onPress: () => navigation.navigate('ChangePassword'),
                },
              ]}
            />

            <ProfileSection
              title={t('profile.more')}
              items={[
                {
                  icon: 'settings-outline',
                  label: t('profile.settings'),
                  onPress: () => navigation.navigate('Settings'),
                },
                {
                  icon: 'headset-outline',
                  label: t('profile.customerSupport'),
                  onPress: () => navigation.navigate('CustomerService'),
                },
              ]}
            />

            <Button
              title={t('profile.logout')}
              variant="danger-outline"
              onPress={confirmLogout}
              loading={logoutLoading}
              disabled={logoutLoading}
              style={styles.logoutBtn}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    center: {
      justifyContent: 'center',
      alignItems: 'center',
    },
    profileBody: {
      flex: 1,
      paddingHorizontal: SPACING.screen,
      paddingTop: SPACING.xxs,
    },
    benefitsCard: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: SPACING.md,
      marginBottom: SPACING.sm,
      ...shadow(1),
    },
    benefitsHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: SPACING.sm,
    },
    benefitsHeaderIcon: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACING.md,
    },
    benefitsHeaderText: {
      flex: 1,
    },
    benefitsTitle: {
      fontSize: FONT_SIZE['2xl'],
      fontWeight: FONT_WEIGHT.bold,
    },
    benefitsSub: {
      fontSize: FONT_SIZE.md,
      marginTop: SPACING.xs,
      marginBottom: SPACING.sm,
    },
    benefitRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: SPACING.sm,
    },
    benefitIcon: {
      width: 38,
      height: 38,
      borderRadius: RADIUS.sm,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACING.md,
    },
    benefitTextWrap: {
      flex: 1,
    },
    benefitTitle: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
      marginBottom: SPACING.xxs,
    },
    benefitDesc: {
      fontSize: FONT_SIZE.md,
    },
    guestCta: {
      marginTop: SPACING.xs,
    },
    logoutBtn: {
      width: '100%',
      paddingVertical: SPACING.lg,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      borderWidth: 1.5,
      marginTop: SPACING.xl,
      marginBottom: SPACING.xl,
    },
    logoutText: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
    },
  });

export default ProfileScreen;
