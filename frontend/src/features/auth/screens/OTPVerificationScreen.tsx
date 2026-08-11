import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Keyboard,
  useWindowDimensions,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import Ionicons from 'react-native-vector-icons/Ionicons';
import LottieView from 'lottie-react-native';
import Animated, {
  FadeInDown,
  FadeIn,
  ZoomIn,
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withSpring,
  withRepeat,
  Easing,
} from 'react-native-reanimated';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import Button from '../../../components/buttons/Button';
import { StaggeredItem } from '../../../components/animations/AnimatedScreenWrapper';
import { showToast } from '../../../utils/toast';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
  SEMANTIC,
  shadow,
} from '../../../app/theme/design';
import { useAuth } from '../../../context/AuthContext';
import { User } from '../api/authApi';
import { useNotifications } from '../../../context/NotificationContext';
import { useLanguage } from '../../../context/LanguageContext';

type Props = NativeStackScreenProps<RootStackParamList, 'OTPVerification'>;

const OTP_LENGTH = 6;
const RESEND_TIMER = 30;

const OTP_BOX_GAP = SPACING.sm;
const OTP_MAX_BOX_SIZE = 48;

const OTPVerificationScreen = ({ navigation, route }: Props) => {
  const { colors } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const rowAvailableWidth = screenWidth - SPACING.screen * 2;
  const otpBoxSize = Math.min(
    OTP_MAX_BOX_SIZE,
    Math.floor((rowAvailableWidth - OTP_BOX_GAP * (OTP_LENGTH - 1)) / OTP_LENGTH),
  );
  const styles = createStyles(colors, otpBoxSize);
  const { email, from, intendedRole } = route.params;
  const isResetFlow = from === 'forgot-password';
  const { verifyEmail, verifyResetOtp, sendOtp, sendResetOtp } = useAuth();
  const { addNotification } = useNotifications();
  const { t } = useLanguage();
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [timer, setTimer] = useState(RESEND_TIMER);
  const [canResend, setCanResend] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const inputRefs = useRef<(TextInput | null)[]>([]);
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [resending, setResending] = useState(false);

  const shakeX = useSharedValue(0);
  const successScale = useSharedValue(0);
  const resendSpin = useSharedValue(0);

  useEffect(() => {
    if (timer <= 0) {
      setCanResend(true);
      return;
    }
    const interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
    return () => clearInterval(interval);
  }, [timer]);

  useEffect(() => {
    resendSpin.value = resending
      ? withRepeat(withTiming(1, { duration: 700, easing: Easing.linear }), -1, false)
      : withTiming(0, { duration: 150 });
  }, [resending, resendSpin]);

  const triggerShake = useCallback(() => {
    shakeX.value = withSequence(
      withTiming(-10, { duration: 55 }),
      withTiming(10, { duration: 55 }),
      withTiming(-8, { duration: 55 }),
      withTiming(8, { duration: 55 }),
      withTiming(-4, { duration: 55 }),
      withTiming(0, { duration: 55 }),
    );
  }, [shakeX]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const successStyle = useAnimatedStyle(() => ({
    opacity: successScale.value,
    transform: [{ scale: 0.85 + successScale.value * 0.15 }],
  }));

  const resendIconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${resendSpin.value * 360}deg` }],
  }));

  const finishVerification = useCallback(async (verifiedUser: User | null) => {
    if (isResetFlow) {
      // reset() (not navigate()) so this OTP screen — and Login/
      // ForgotPassword before it — is gone from history once verified;
      // back from ResetPassword lands on Login, never back here.
      navigation.reset({
        index: 1,
        routes: [{ name: 'Login' }, { name: 'ResetPassword', params: { email, otp: otp.join('') } }],
      });
      return;
    }

    addNotification({
      title: t('msg.welcomeTitle'),
      message: t('msg.welcomeBody'),
      category: 'Welcome',
      actions: [{ label: 'Add Shipping Address', screen: 'ShippingAddress' }],
    });

    if (verifiedUser?.role === 'seller') {
      navigation.reset({ index: 0, routes: [{ name: 'Seller' }] });
    } else if (verifiedUser?.role === 'admin') {
      navigation.reset({ index: 0, routes: [{ name: 'Admin' }] });
    } else if (intendedRole === 'seller') {
      // Registration itself never grants seller access anymore — someone who
      // picked "Seller" at signup lands as a customer, so send them straight
      // into the application form instead of silently dropping them on Home
      // with no explanation.
      showToast.info("You're all set! Let's get your seller application started.");
      navigation.reset({ index: 1, routes: [{ name: 'Main' }, { name: 'SellerApplication' }] });
    } else {
      navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
    }
  }, [isResetFlow, navigation, email, otp, addNotification, t, intendedRole]);

  const handleVerify = useCallback(
    async (codeOverride?: string) => {
      const code = codeOverride ?? otp.join('');
      if (code.length !== OTP_LENGTH) {
        showToast.error('Please enter the full OTP');
        return;
      }
      Keyboard.dismiss();
      setVerifying(true);
      try {
        const verifiedUser = isResetFlow
          ? await verifyResetOtp(email, code).then(() => null)
          : await verifyEmail(email, code);
        setVerified(true);
        successScale.value = withSpring(1, { damping: 12 });
        setTimeout(() => {
          finishVerification(verifiedUser);
        }, 700);
      } catch (error) {
        triggerShake();
        setOtp(Array(OTP_LENGTH).fill(''));
        setFocusedIndex(0);
        setTimeout(() => inputRefs.current[0]?.focus(), 50);
      } finally {
        setVerifying(false);
      }
    },
    [otp, email, isResetFlow, verifyEmail, verifyResetOtp, triggerShake, successScale, finishVerification],
  );

  // Auto-submit the moment all boxes are filled.
  useEffect(() => {
    const code = otp.join('');
    if (code.length === OTP_LENGTH && !verifying && !verified) {
      handleVerify(code);
    }
  }, [otp, verifying, verified, handleVerify]);

  const handleOtpChange = (text: string, index: number) => {
    const digitsOnly = text.replace(/[^0-9]/g, '');

    if (digitsOnly.length > 1) {
      // Pasted content — spread digits across boxes starting at this one.
      const newOtp = [...otp];
      let pos = index;
      for (let i = 0; i < digitsOnly.length && pos < OTP_LENGTH; i += 1, pos += 1) {
        newOtp[pos] = digitsOnly[i];
      }
      setOtp(newOtp);
      const nextIndex = Math.min(pos, OTP_LENGTH - 1);
      setFocusedIndex(nextIndex);
      inputRefs.current[nextIndex]?.focus();
      return;
    }

    const newOtp = [...otp];
    newOtp[index] = digitsOnly;
    setOtp(newOtp);
    if (digitsOnly && index < OTP_LENGTH - 1) {
      setFocusedIndex(index + 1);
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (key: string, index: number) => {
    if (key === 'Backspace' && !otp[index] && index > 0) {
      setFocusedIndex(index - 1);
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      if (isResetFlow) {
        await sendResetOtp(email);
      } else {
        await sendOtp(email);
      }
      setTimer(RESEND_TIMER);
      setCanResend(false);
      showToast.success('Code resent to your email');
    } catch (error) {
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <KeyboardScreen contentContainerStyle={styles.content}>
        <Animated.View entering={FadeInDown.duration(500).springify()} style={styles.iconContainer}>
          <View style={[styles.iconCircle, { backgroundColor: colors.primary + '1A' }]}>
            <Ionicons name={isResetFlow ? 'key-outline' : 'mail-open-outline'} size={48} color={colors.primary} />
          </View>
        </Animated.View>

        <Animated.Text
          entering={FadeInDown.duration(500).delay(80).springify()}
          style={[styles.title, { color: colors.text }]}
        >
          {isResetFlow ? 'Verify Your Code' : 'Verify Your Email'}
        </Animated.Text>
        <Animated.Text
          entering={FadeInDown.duration(500).delay(140).springify()}
          style={[styles.subtitle, { color: colors.textSecondary }]}
        >
          Enter the 6-digit code sent to{' '}
          <Text style={{ color: colors.primary, fontWeight: FONT_WEIGHT.semibold }}>{email}</Text>
        </Animated.Text>

        <Animated.View style={[styles.otpRow, shakeStyle]}>
          {otp.map((digit, index) => (
            <Animated.View
              key={`${index}-${digit ? 'filled' : 'empty'}`}
              entering={digit ? ZoomIn.duration(160).springify() : undefined}
            >
              <TextInput
                ref={(ref) => { inputRefs.current[index] = ref; }}
                style={[
                  styles.otpInput,
                  {
                    color: colors.text,
                    backgroundColor: colors.surface,
                    borderColor: verified
                      ? SEMANTIC.success
                      : digit
                        ? colors.primary
                        : focusedIndex === index
                          ? colors.primary + '80'
                          : colors.border,
                  },
                  digit ? shadow(1) : undefined,
                ]}
                value={digit}
                onChangeText={(text) => handleOtpChange(text, index)}
                onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, index)}
                onFocus={() => setFocusedIndex(index)}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="sms-otp"
                maxLength={OTP_LENGTH}
                selectTextOnFocus
                editable={!verifying && !verified}
              />
            </Animated.View>
          ))}
        </Animated.View>

        {verified && (
          <Animated.View style={[styles.successBanner, successStyle]}>
            <LottieView
              source={require('../../../../assets/animations/success.json')}
              autoPlay
              loop={false}
              style={styles.successLottie}
            />
            <Text style={[styles.successText, { color: SEMANTIC.success }]}>
              Verified successfully!
            </Text>
          </Animated.View>
        )}

        <StaggeredItem index={0}>
          <Button
            title={verified ? 'Verified' : 'Verify'}
            onPress={() => handleVerify()}
            loading={verifying}
            disabled={verifying || verified}
          />
        </StaggeredItem>

        <StaggeredItem index={1}>
          <View style={styles.resendRow}>
            {canResend ? (
              <TouchableOpacity
                onPress={handleResend}
                activeOpacity={0.7}
                disabled={resending}
                style={styles.resendButton}
              >
                <Animated.View style={resendIconStyle}>
                  <Ionicons name="refresh" size={16} color={colors.primary} />
                </Animated.View>
                <Text style={[styles.resendActive, { color: colors.primary }]}>
                  {resending ? 'Sending...' : 'Resend Code'}
                </Text>
              </TouchableOpacity>
            ) : (
              <Animated.Text
                entering={FadeIn.duration(300)}
                style={[styles.resendTimer, { color: colors.textSecondary }]}
              >
                Resend code in {timer}s
              </Animated.Text>
            )}
          </View>
        </StaggeredItem>
      </KeyboardScreen>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors, otpBoxSize: number) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    content: {
      flexGrow: 1,
      justifyContent: 'flex-start',
      paddingHorizontal: SPACING.screen,
      paddingTop: SPACING.xxxl,
      paddingBottom: SPACING.lg,
    },
    iconContainer: {
      alignItems: 'center',
      marginBottom: SPACING.xl,
    },
    iconCircle: {
      width: 96,
      height: 96,
      borderRadius: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontSize: FONT_SIZE['3xl'],
      fontWeight: FONT_WEIGHT.bold,
      textAlign: 'center',
      marginBottom: SPACING.sm,
    },
    subtitle: {
      fontSize: FONT_SIZE.lg,
      textAlign: 'center',
      marginBottom: SPACING.xl,
      lineHeight: 22,
    },
    otpRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      marginBottom: SPACING.lg,
      gap: OTP_BOX_GAP,
    },
    otpInput: {
      width: otpBoxSize,
      height: otpBoxSize + 8,
      borderRadius: RADIUS.md,
      borderWidth: 2,
      fontSize: FONT_SIZE['3xl'],
      fontWeight: FONT_WEIGHT.bold,
      textAlign: 'center',
    },
    successBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: SPACING.lg,
    },
    successLottie: {
      width: 32,
      height: 32,
    },
    successText: {
      fontSize: FONT_SIZE.md,
      fontWeight: FONT_WEIGHT.semibold,
    },
    resendRow: {
      alignItems: 'center',
      marginTop: SPACING.lg,
    },
    resendButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xs,
      paddingVertical: SPACING.xs,
      paddingHorizontal: SPACING.md,
    },
    resendActive: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.semibold,
    },
    resendTimer: {
      fontSize: FONT_SIZE.md,
    },
  });

export default OTPVerificationScreen;
