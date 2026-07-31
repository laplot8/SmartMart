import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import Button from '../../../components/buttons/Button';
import { showToast } from '../../../utils/toast';
import {
  SPACING,
  RADIUS,
  FONT_SIZE,
  FONT_WEIGHT,
} from '../../../app/theme/design';
import { useAuth } from '../../../context/AuthContext';

type Props = NativeStackScreenProps<RootStackParamList, 'OTPVerification'>;

const OTP_LENGTH = 6;
const RESEND_TIMER = 30;

const OTPVerificationScreen = ({ navigation, route }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { email, from } = route.params;
  const { verifyEmail, sendOtp, sendResetOtp, user } = useAuth();
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [timer, setTimer] = useState(RESEND_TIMER);
  const [canResend, setCanResend] = useState(false);
  const inputRefs = useRef<(TextInput | null)[]>([]);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (timer <= 0) {
      setCanResend(true);
      return;
    }
    const interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
    return () => clearInterval(interval);
  }, [timer]);

  const handleOtpChange = (text: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = text.slice(-1);
    setOtp(newOtp);
    if (text && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (key: string, index: number) => {
    if (key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      if (from === 'forgot-password') {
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

  const handleVerify = async () => {
    const code = otp.join('');
    if (code.length !== OTP_LENGTH) {
      showToast.error('Please enter the full OTP');
      return;
    }
    setVerifying(true);
    try {
      await verifyEmail(email, code);
      showToast.success('Email verified successfully!');
      if (from === 'forgot-password') {
        navigation.navigate('ResetPassword', { email, otp: code });
      } else if (user?.role === 'seller') {
        navigation.reset({
          index: 0,
          routes: [{ name: 'Seller' }],
        });
      } else if (user?.role === 'admin') {
        navigation.reset({
          index: 0,
          routes: [{ name: 'Admin' }],
        });
      } else {
        navigation.reset({
          index: 0,
          routes: [{ name: 'Main' }],
        });
      }
    } catch (error) {
    } finally {
      setVerifying(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Ionicons name="mail-open-outline" size={56} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>
          Verify Your Email
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Enter the 6-digit code sent to{' '}
          <Text style={{ color: colors.primary }}>{email}</Text>
        </Text>

        <View style={styles.otpRow}>
          {otp.map((digit, index) => (
            <TextInput
              key={index}
              ref={(ref) => { inputRefs.current[index] = ref; }}
              style={[
                styles.otpInput,
                {
                  color: colors.text,
                  backgroundColor: colors.surface,
                  borderColor: digit ? colors.primary : colors.border,
                },
              ]}
              value={digit}
              onChangeText={(text) => handleOtpChange(text, index)}
              onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, index)}
              keyboardType="number-pad"
              maxLength={1}
              selectTextOnFocus
            />
          ))}
        </View>

        <Button
          title="Verify"
          onPress={handleVerify}
          loading={verifying}
          disabled={verifying}
        />

        <View style={styles.resendRow}>
          {canResend ? (
            <TouchableOpacity onPress={handleResend} activeOpacity={0.7} disabled={resending}>
              <Text style={[styles.resendActive, { color: colors.primary }]}>
                {resending ? 'Sending...' : 'Resend Code'}
              </Text>
            </TouchableOpacity>
          ) : (
            <Text style={[styles.resendTimer, { color: colors.textSecondary }]}>
              Resend code in {timer}s
            </Text>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    content: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: SPACING.screen,
    },
    iconContainer: {
      alignItems: 'center',
      marginBottom: SPACING.xl,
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
      justifyContent: 'space-between',
      marginBottom: SPACING.xl,
      gap: SPACING.sm,
    },
    otpInput: {
      width: 48,
      height: 56,
      borderRadius: RADIUS.md,
      borderWidth: 2,
      fontSize: FONT_SIZE['3xl'],
      fontWeight: FONT_WEIGHT.bold,
      textAlign: 'center',
    },
    resendRow: {
      alignItems: 'center',
      marginTop: SPACING.lg,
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