import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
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
  SEMANTIC,
} from '../../../app/theme/design';
import { useAuth } from '../../../context/AuthContext';

type Props = NativeStackScreenProps<RootStackParamList, 'ResetPassword'>;

const ResetPasswordScreen = ({ navigation, route }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { resetWithOtp } = useAuth();
  const { email, otp } = route.params;
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const confirmPasswordRef = useRef<TextInput>(null);

  const getStrength = (pass: string) => {
    if (!pass) return { text: '', color: colors.textSecondary };
    if (pass.length < 6) return { text: 'Weak', color: SEMANTIC.danger };
    if (pass.length < 10 || !/[A-Z]/.test(pass) || !/[!@#$%^&*(),.?":{}|<>]/.test(pass)) {
      return { text: 'Medium', color: SEMANTIC.warning };
    }
    return { text: 'Strong', color: SEMANTIC.success };
  };

  const strength = getStrength(password);

  const handleReset = async () => {
    if (password.length < 8) {
      showToast.error('Password must be at least 8 characters');
      return;
    }
    if (password !== confirmPassword) {
      showToast.error('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      const user = await resetWithOtp(email, otp, password);
      if (user?.role === 'seller') {
        navigation.reset({ index: 0, routes: [{ name: 'Seller' }] });
      } else if (user?.role === 'admin') {
        navigation.reset({ index: 0, routes: [{ name: 'Admin' }] });
      } else {
        navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
      }
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Reset Password" />
      <KeyboardScreen contentContainerStyle={styles.content}>
        <View style={styles.iconContainer}>
          <Ionicons name="shield-checkmark-outline" size={56} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>
          Create New Password
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Set a new password for your account{' '}
          <Text style={{ color: colors.primary }}>{email}</Text>
        </Text>

        <InputField
          label="New Password"
          type="password"
          value={password}
          onChangeText={setPassword}
          placeholder="Enter new password"
          secure
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => confirmPasswordRef.current?.focus()}
          required
        />
        {password.length > 0 && (
          <Text style={[styles.strengthText, { color: strength.color }]}>
            {strength.text}
          </Text>
        )}

        <InputField
          ref={confirmPasswordRef}
          label="Confirm Password"
          type="password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Confirm new password"
          secure
          returnKeyType="done"
          onSubmitEditing={handleReset}
          required
        />

        <Button
          title="Reset Password"
          onPress={handleReset}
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
    strengthText: {
      fontSize: 12,
      fontWeight: 'bold',
      textAlign: 'right',
      marginTop: 4,
      marginRight: 4,
    },
  });

export default ResetPasswordScreen;