import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  BackHandler,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import BrandLogo from '../../../components/common/BrandLogo';
import InputField from '../../../components/inputs/InputField';
import Checkbox from '../../../components/forms/Checkbox';
import Button from '../../../components/buttons/Button';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as YUP from 'yup';
import FontAwesome5 from 'react-native-vector-icons/FontAwesome5';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { GOOGLE_WEB_CLIENT_ID } from '../../../config/google';
import { useAuth } from '../../../context/AuthContext';
import { useNotifications } from '../../../context/NotificationContext';
import { useWishlist } from '../../../context/WishlistContext';
import { useCart } from '../../../context/CartContext';
import { useLanguage } from '../../../context/LanguageContext';
import { logger } from '../../../utils/logger';
import { showToast } from '../../../utils/toast';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { SPACING, FONT_SIZE, FONT_WEIGHT } from '../../../app/theme/design';

const loginSchema = YUP.object().shape({
  email: YUP.string()
    .email('Please enter a valid email')
    .required('Email is required'),
  password: YUP.string()
    .min(6, 'Password must be at least 6 characters')
    .required('Password is required'),
});

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

const LoginScreen = ({ route, navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { login, googleSignIn } = useAuth();
  const { addNotification, initializeNotifications, clearGuestNotifications } = useNotifications();
  const { clearGuestWishlist } = useWishlist();
  const { clearCart } = useCart();
  const { t } = useLanguage();

  const from = route.params?.from;
  const returnTo = route.params?.returnTo;
  const fromProfile = from === 'Profile';
  const fromCheckout = from === 'checkout';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [authLoading, setAuthLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  useEffect(() => {
    // A guest reaching the Login screen — whatever path got them here — is
    // leaving guest browsing behind, so every notification collected during
    // that guest session should go with it.
    clearGuestNotifications();
  }, [clearGuestNotifications]);

  useEffect(() => {
    const loadRememberedEmail = async () => {
      const remembered = await AsyncStorage.getItem('@remembered_email');
      if (remembered) {
        setEmail(remembered);
        setRemember(true);
      }
    };
    loadRememberedEmail();
  }, []);

  useEffect(() => {
    GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
  }, []);

  const handleLogin = async () => {
    if (authLoading || guestLoading || googleLoading) return;
    try {
      await loginSchema.validate({ email, password }, { abortEarly: false });
      setErrors({});
    } catch (error: any) {
      const fieldErrors: { email?: string; password?: string } = {};
      if (error?.inner) {
        error.inner.forEach((e: any) => {
          if (e.path && !fieldErrors[e.path as keyof typeof fieldErrors]) {
            fieldErrors[e.path as keyof typeof fieldErrors] = e.message;
          }
        });
      }
      setErrors(fieldErrors);
      return;
    }

    setAuthLoading(true);
    try {
      const loggedInUser = await login(email, password);

      if (remember) {
        await AsyncStorage.setItem('@remembered_email', email);
      } else {
        await AsyncStorage.removeItem('@remembered_email');
      }

      addNotification({
        title: t('msg.welcomeBackTitle'),
        message: t('msg.welcomeBackBody', { name: loggedInUser?.firstName || '' }),
        category: 'Login',
      });

      if (fromCheckout && returnTo) {
        const pendingCheckoutJson = await AsyncStorage.getItem('@pending_checkout');
        await AsyncStorage.removeItem('@pending_checkout');
        let checkoutParams: any = {};
        if (pendingCheckoutJson) {
          checkoutParams = JSON.parse(pendingCheckoutJson);
        }
        navigation.reset({
          index: 1,
          routes: [
            { name: 'Main' },
            { name: 'Checkout', params: checkoutParams },
          ],
        });
      } else {
        navigation.reset({
          index: 0,
          routes: [{ name: 'Main' }],
        });
      }
    } catch (e) {
      logger.error('LoginScreen: handleLogin error', e);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    if (authLoading || guestLoading || googleLoading) return;

    setGuestLoading(true);
    try {
      // Every "Explore as Guest" tap is a brand-new guest session — none of
      // a previous guest session's data (notifications, wishlist, cart,
      // saved addresses, local order history) should carry over.
      await Promise.all([
        clearGuestNotifications(),
        clearGuestWishlist(),
        clearCart(),
        AsyncStorage.removeItem('@addresses_guest_v2'),
        AsyncStorage.removeItem('@orders_guest'),
        AsyncStorage.removeItem('@recent_searches_guest'),
      ]);

      await initializeNotifications('guest');
      addNotification({
        title: t('msg.guestTitle'),
        message: t('msg.guestBody'),
        category: 'Guest',
        actions: [{ label: 'Login', screen: 'Login', params: { from: 'Notification' } }],
      });
      navigation.reset({
        index: 0,
        routes: [{ name: 'Main' }],
      });
    } finally {
      setGuestLoading(false);
    }
  };

  const handleForgot = () => {
    navigation.navigate('ForgotPassword');
  };

  const handleGoogleSignIn = async () => {
    if (authLoading || guestLoading || googleLoading) return;
    setGoogleLoading(true);
    try {
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      if (response.type !== 'success' || !response.data.idToken) {
        // Cancelled by the user — nothing to report.
        return;
      }

      const loggedInUser = await googleSignIn(response.data.idToken);

      addNotification({
        title: t('msg.welcomeBackTitle'),
        message: t('msg.welcomeBackBody', { name: loggedInUser?.firstName || '' }),
        category: 'Login',
      });

      if (fromCheckout && returnTo) {
        const pendingCheckoutJson = await AsyncStorage.getItem('@pending_checkout');
        await AsyncStorage.removeItem('@pending_checkout');
        let checkoutParams: any = {};
        if (pendingCheckoutJson) {
          checkoutParams = JSON.parse(pendingCheckoutJson);
        }
        navigation.reset({
          index: 1,
          routes: [
            { name: 'Main' },
            { name: 'Checkout', params: checkoutParams },
          ],
        });
      } else {
        navigation.reset({
          index: 0,
          routes: [{ name: 'Main' }],
        });
      }
    } catch (error: any) {
      logger.error('LoginScreen: handleGoogleSignIn error', error);
    } finally {
      setGoogleLoading(false);
    }
  };

  const exitAndClearGuest = () => {
    BackHandler.exitApp();
  };
  const canExitRef = useRef(false);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canExitRef.current) {
        exitAndClearGuest();
        return true;
      }
      canExitRef.current = true;
      showAlert({
        title: 'Do you want to exit?',
        message: 'Press back again or tap Exit to leave the app.',
        variant: 'warning',
        actions: [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => {
              canExitRef.current = false;
            },
          },
          {
            text: 'Exit',
            style: 'destructive',
            onPress: exitAndClearGuest,
          },
        ],
        onRequestClose: exitAndClearGuest,
      });
      if (exitTimer.current) clearTimeout(exitTimer.current);
      exitTimer.current = setTimeout(() => {
        canExitRef.current = false;
      }, 2000);
      return true;
    });
    return () => {
      subscription.remove();
      if (exitTimer.current) clearTimeout(exitTimer.current);
    };
  }, []);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <KeyboardScreen contentContainerStyle={styles.scroll}>
        <View style={styles.logoContainer}>
          <BrandLogo size={70} />
          <Text style={styles.title}>Welcome Back To SmartMart</Text>
        </View>

        <InputField
          label="Email"
          type="email"
          value={email}
          onChangeText={text => {
            setEmail(text);
            if (errors.email) setErrors(e => ({ ...e, email: undefined }));
          }}
          placeholder="Email"
          error={errors.email}
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => passwordRef.current?.focus()}
          required
        />

        <InputField
          ref={passwordRef}
          label="Password"
          type="password"
          value={password}
          onChangeText={text => {
            setPassword(text);
            if (errors.password) setErrors(e => ({ ...e, password: undefined }));
          }}
          placeholder="Password"
          secure
          error={errors.password}
          returnKeyType="done"
          onSubmitEditing={handleLogin}
          required
        />

        <View style={styles.row}>
          <TouchableOpacity
            style={styles.rememberRow}
            onPress={() => setRemember(!remember)}
            activeOpacity={0.7}
          >
            <Checkbox checked={remember} onPress={() => setRemember(!remember)} />
            <Text style={styles.remember}>Remember me</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleForgot}>
            <Text style={styles.forgot}>Forget Password?</Text>
          </TouchableOpacity>
        </View>

        <Button
          title="Log In"
          onPress={handleLogin}
          loading={authLoading}
          disabled={authLoading}
        />

        <Button
          title="Explore as Guest"
          variant="outline"
          style={{ marginTop: SPACING.md }}
          onPress={handleGuestLogin}
          loading={guestLoading}
          disabled={guestLoading}
        />

        <View style={styles.orRow}>
          <View style={[styles.line, { backgroundColor: colors.border }]} />
          <Text style={[styles.or, { color: colors.textSecondary }]}>OR</Text>
          <View style={[styles.line, { backgroundColor: colors.border }]} />
        </View>

        <View style={styles.socialRow}>
          <TouchableOpacity
            style={[styles.social, { backgroundColor: colors.surface }]}
            onPress={handleGoogleSignIn}
            disabled={googleLoading}
          >
            <FontAwesome5
              name="google"
              brand
              size={18}
              color="#EA4335"
              style={styles.socialIcon}
            />
            <Text style={[styles.socialText, { color: colors.text }]}>Google</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.social, { backgroundColor: colors.surface }]}
            onPress={() => showToast.info('Apple Sign-In is not yet available.')}
          >
            <FontAwesome5
              name="apple"
              brand
              size={20}
              color={colors.text}
              style={styles.socialIcon}
            />
            <Text style={[styles.socialText, { color: colors.text }]}>Apple</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.bottomRow}>
          <Text style={{ color: colors.textSecondary }}>
            Haven't any account?
          </Text>
          <TouchableOpacity
            onPress={() => {
              if (fromProfile || fromCheckout) {
                navigation.navigate('Register', {
                  from: from || 'checkout',
                  returnTo,
                });
              } else {
                navigation.navigate('Register', {});
              }
            }}
          >
            <Text style={styles.signup}> Sign up</Text>
          </TouchableOpacity>
        </View>
      </KeyboardScreen>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scroll: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: SPACING.screen,
      paddingTop: SPACING.xxxl,
      paddingBottom: SPACING.xl,
    },
    logoContainer: {
      alignItems: 'center',
      marginBottom: SPACING.lg,
    },
    title: {
      color: colors.text,
      fontSize: FONT_SIZE.display,
      fontWeight: FONT_WEIGHT.bold,
      marginTop: SPACING.md,
      textAlign: 'center',
    },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginVertical: SPACING.sm,
    },
    rememberRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    remember: {
      color: colors.textSecondary,
      marginLeft: SPACING.sm,
    },
    forgot: {
      color: colors.text,
    },
    orRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginVertical: SPACING.lg,
    },
    line: {
      flex: 1,
      height: 1,
    },
    or: {
      marginHorizontal: 15,
    },
    socialRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    social: {
      width: '48%',
      height: 48,
      borderRadius: 24,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
    },
    socialIcon: {
      marginRight: 8,
    },
    socialText: {
      fontWeight: '600',
    },
    bottomRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      marginTop: 20,
    },
    signup: {
      color: colors.primary,
      fontWeight: 'bold',
    },
  });

export default LoginScreen;