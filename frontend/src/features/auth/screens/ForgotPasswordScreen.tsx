import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import InputField from '../../../components/inputs/InputField';
import Button from '../../../components/buttons/Button';
import { showToast } from '../../../utils/toast';
import {
  SPACING,
  FONT_SIZE,
  FONT_WEIGHT,
} from '../../../app/theme/design';
import { useAuth } from '../../../context/AuthContext';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

const ForgotPasswordScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { sendResetOtp } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    if (!email.trim()) {
      showToast.error('Please enter your email');
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      showToast.error('Please enter a valid email');
      return;
    }
    setLoading(true);
    try {
      await sendResetOtp(email);
      navigation.navigate('OTPVerification', { email, from: 'forgot-password' });
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Forgot Password" />
      <KeyboardScreen contentContainerStyle={styles.content}>
        <View style={styles.iconContainer}>
          <Ionicons name="lock-closed-outline" size={56} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>
          Forgot Password?
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Enter your email address and we'll send you a code to reset your password.
        </Text>

        <InputField
          label="Email"
          type="email"
          value={email}
          onChangeText={setEmail}
          placeholder="Enter your email"
          returnKeyType="done"
          onSubmitEditing={handleSend}
          required
        />

        <Button
          title="Send Code"
          onPress={handleSend}
          loading={loading}
          disabled={loading}
          style={{ marginTop: SPACING.lg }}
        />
      </KeyboardScreen>
    </SafeAreaView>
  );
};

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    content: {
      flexGrow: 1,
      paddingHorizontal: SPACING.screen,
      paddingTop: SPACING.xl,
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
      fontSize: FONT_SIZE.md,
      textAlign: 'center',
      marginBottom: SPACING.xl,
      lineHeight: 20,
    },
  });

export default ForgotPasswordScreen;