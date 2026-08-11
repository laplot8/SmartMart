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
import { showToast } from '../../../utils/toast';
import KeyboardScreen from '../../../components/layouts/KeyboardScreen';
import BrandLogo from '../../../components/common/BrandLogo';
import InputField from '../../../components/inputs/InputField';
import Checkbox from '../../../components/forms/Checkbox';
import Button from '../../../components/buttons/Button';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import * as YUP from 'yup';
import { SEMANTIC, SPACING, FONT_SIZE, FONT_WEIGHT } from '../../../app/theme/design';
import { useAuth } from '../../../context/AuthContext';

const registerSchema = YUP.object().shape({
  confirmPassword: YUP.string()
    .oneOf([YUP.ref('password'), undefined], 'Passwords must match')
    .required('Confirm Password is required'),
  password: YUP.string()
    .min(6, 'Password must be at least 6 characters')
    .required('Password is required'),
  email: YUP.string()
    .email('Please enter a valid email')
    .required('Email is required'),
  firstName: YUP.string().required('First name is required'),
  lastName: YUP.string().required('Last name is required'),
});

type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;

const RegisterScreen = ({ route, navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const from = route.params?.from;
  const returnTo = route.params?.returnTo;
  const fromProfile = from === 'Profile';
  const { register } = useAuth();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<{
    firstName?: string;
    lastName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [registerLoading, setRegisterLoading] = useState(false);
  const lastNameRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmPasswordRef = useRef<TextInput>(null);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (fromProfile) {
          navigation.navigate('Login', { from: 'Profile' });
        } else if (from === 'checkout') {
          navigation.navigate('Login', { from: 'checkout', returnTo });
        } else {
          navigation.navigate('Login', {});
        }
        return true;
      },
    );
    return () => subscription.remove();
  }, [navigation, from, returnTo, fromProfile]);

  const getPasswordStrength = (pass: string) => {
    if (pass.length === 0) return { text: '', color: colors.textSecondary };
    if (pass.length < 6) return { text: 'Weak', color: SEMANTIC.danger };
    if (
      pass.length < 10 ||
      !/[A-Z]/.test(pass) ||
      !/[!@#$%^&*(),.?":{}|<>]/.test(pass)
    ) {
      return { text: 'Medium', color: SEMANTIC.warning };
    }
    return { text: 'Strong', color: SEMANTIC.success };
  };

  const strength = getPasswordStrength(password);

  const handleRegister = async () => {
    if (registerLoading) return;

    try {
      await registerSchema.validate(
        { firstName, lastName, email, password, confirmPassword },
        { abortEarly: false },
      );
      setErrors({});
    } catch (error: any) {
      const fieldErrors: typeof errors = {};
      if (error?.inner && error.inner.length) {
        error.inner.forEach((e: any) => {
          if (e.path && !fieldErrors[e.path as keyof typeof fieldErrors]) {
            fieldErrors[e.path as keyof typeof fieldErrors] = e.message;
          }
        });
      }
      setErrors(fieldErrors);
      return;
    }

    if (!agree) {
      return showToast.info('Please accept the Terms of Services to continue.');
    }

    setRegisterLoading(true);
    try {
      await register({
        email,
        password,
        firstName,
        lastName,
        role: from === 'seller' ? 'seller' : 'customer',
      });

      navigation.reset({
        index: 0,
        routes: [
          {
            name: 'OTPVerification',
            params: { email, from: 'register', intendedRole: from === 'seller' ? 'seller' : 'customer' },
          },
        ],
      });
    } catch (error) {
    } finally {
      setRegisterLoading(false);
    }
  };

  const goToLogin = () => {
    if (fromProfile) {
      navigation.navigate('Login', { from: 'Profile' });
    } else if (from === 'checkout') {
      navigation.navigate('Login', { from: 'checkout', returnTo });
    } else {
      navigation.navigate('Login', {});
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <KeyboardScreen contentContainerStyle={styles.scroll}>
        <View style={styles.logoContainer}>
          <BrandLogo size={70} />
          <Text style={styles.title}>Start your Journey</Text>
        </View>

        <InputField
          label="First Name"
          type="name"
          value={firstName}
          onChangeText={text => {
            setFirstName(text);
            if (errors.firstName) setErrors(e => ({ ...e, firstName: undefined }));
          }}
          placeholder="First Name"
          error={errors.firstName}
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => lastNameRef.current?.focus()}
          required
        />

        <InputField
          ref={lastNameRef}
          label="Last Name"
          type="name"
          value={lastName}
          onChangeText={text => {
            setLastName(text);
            if (errors.lastName) setErrors(e => ({ ...e, lastName: undefined }));
          }}
          placeholder="Last Name"
          error={errors.lastName}
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => emailRef.current?.focus()}
          required
        />

        <InputField
          ref={emailRef}
          label="Email"
          type="email"
          value={email}
          onChangeText={text => {
            setEmail(text);
            if (errors.email) setErrors(e => ({ ...e, email: undefined }));
          }}
          placeholder="Email Address"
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
            if (errors.password)
              setErrors(e => ({ ...e, password: undefined }));
          }}
          placeholder="Password"
          secure
          error={errors.password}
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
          onChangeText={text => {
            setConfirmPassword(text);
            if (errors.confirmPassword)
              setErrors(e => ({ ...e, confirmPassword: undefined }));
          }}
          placeholder="Confirm Password"
          secure
          error={errors.confirmPassword}
          returnKeyType="done"
          onSubmitEditing={handleRegister}
          required
        />

        <TouchableOpacity
          style={styles.agreeRow}
          onPress={() => setAgree(!agree)}
          activeOpacity={0.7}
        >
          <Checkbox checked={agree} onPress={() => setAgree(!agree)} />
          <Text style={styles.agree}>I agree to the Terms of Services</Text>
        </TouchableOpacity>

        <Button
          title="Register"
          onPress={handleRegister}
          loading={registerLoading}
          disabled={registerLoading}
        />

        <View style={styles.bottomRow}>
          <Text style={{ color: colors.textSecondary }}>
            Already have an account?
          </Text>
          <TouchableOpacity onPress={goToLogin}>
            <Text style={styles.signup}> Sign In</Text>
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
      paddingBottom: SPACING.lg,
    },
    logoContainer: {
      alignItems: 'center',
      marginBottom: SPACING.sm,
    },
    title: {
      color: colors.text,
      fontSize: FONT_SIZE.display,
      fontWeight: FONT_WEIGHT.bold,
      marginTop: SPACING.md,
      textAlign: 'center',
    },
    strengthText: {
      fontSize: 12,
      fontWeight: 'bold',
      textAlign: 'right',
      marginTop: 4,
      marginRight: 4,
    },
    agreeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginVertical: SPACING.sm,
    },
    agree: {
      color: colors.textSecondary,
      marginLeft: SPACING.sm,
    },
    bottomRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      marginTop: SPACING.md,
    },
    signup: {
      color: colors.primary,
      fontWeight: 'bold',
    },
  });

export default RegisterScreen;