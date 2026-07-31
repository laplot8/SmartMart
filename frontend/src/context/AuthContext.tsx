import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi, storeAuthData, loadStoredAuth, clearAuth, User } from '../features/auth/api/authApi';
import { showToast } from '../utils/toast';
import { initPushNotifications, unregisterDeviceFromBackend } from '../services/notification/firebaseMessaging';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User | null>;
  register: (data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    role?: 'customer' | 'seller';
  }) => Promise<void>;
  verifyEmail: (email: string, otp: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  sendOtp: (email: string) => Promise<void>;
  sendResetOtp: (email: string) => Promise<void>;
  resetWithOtp: (email: string, otp: string, newPassword: string) => Promise<void>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (userData: Partial<User>) => Promise<void>;
  refreshAccessToken: () => Promise<string | null>;
  currentUserId: string | null;
  ready: boolean;
  setCurrentUser: (userId: string | null) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const isAuthenticated = !!user;
  const currentUserId = user?.id || null;
  const ready = !isLoading;

  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const storedUser = await loadStoredAuth();
        if (storedUser) {
          setUser(storedUser);
          initPushNotifications();
        }
      } catch (error) {
        console.error('Failed to initialize auth:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeAuth();
  }, []);

  const setCurrentUser = useCallback(async (userId: string | null) => {
    if (userId) {
      const storedUser = await loadStoredAuth();
      if (storedUser && storedUser.id === userId) {
        setUser(storedUser);
      }
    } else {
      await clearAuth();
      setUser(null);
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const response = await authApi.login({ email, password });
      if (response.success) {
        await storeAuthData(response);
        setUser(response.data.user);
        showToast.success('Welcome back!');
        initPushNotifications();
        return response.data.user;
      } else {
        throw new Error('Login failed');
      }
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'Login failed';
      showToast.error(message);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const register = useCallback(
    async (data: {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      phone?: string;
      role?: 'customer' | 'seller';
    }) => {
      setIsLoading(true);
      try {
        const response = await authApi.register(data);
        if (response.success) {
          await storeAuthData(response);
          setUser(response.data.user);
          showToast.success('Account created successfully!');
        } else {
          throw new Error('Registration failed');
        }
      } catch (error: any) {
        const message = error.response?.data?.message || error.message || 'Registration failed';
        showToast.error(message);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const verifyEmail = useCallback(async (email: string, otp: string) => {
    try {
      const response = await authApi.verifyEmail({ email, otp });
      if (response.success) {
        showToast.success('Email verified successfully!');
        if (user) {
          setUser({ ...user, isEmailVerified: true });
        }
      } else {
        throw new Error('Verification failed');
      }
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'Verification failed';
      showToast.error(message);
      throw error;
    }
  }, [user]);

  const sendOtp = useCallback(async (email: string) => {
    try {
      const response = await authApi.sendOtp({ email });
      if (response.success) {
        showToast.success('OTP sent to your email');
      } else {
        throw new Error('Failed to send OTP');
      }
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'Failed to send OTP';
      showToast.error(message);
      throw error;
    }
  }, []);

  const sendResetOtp = useCallback(async (email: string) => {
    try {
      const response = await authApi.sendResetOtp({ email });
      if (response.success) {
        showToast.success('Reset code sent to your email');
      } else {
        throw new Error('Failed to send reset code');
      }
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'Failed to send reset code';
      showToast.error(message);
      throw error;
    }
  }, []);

  const resetWithOtp = useCallback(async (email: string, otp: string, newPassword: string) => {
    try {
      const response = await authApi.resetWithOtp({ email, otp, newPassword });
      if (response.success) {
        showToast.success('Password reset successfully!');
      } else {
        throw new Error('Password reset failed');
      }
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'Password reset failed';
      showToast.error(message);
      throw error;
    }
  }, []);

  const forgotPassword = useCallback(async (email: string) => {
    try {
      const response = await authApi.forgotPassword({ email });
      if (response.success) {
        showToast.success('Reset code sent to your email');
      } else {
        throw new Error('Failed to send reset code');
      }
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'Failed to send reset code';
      showToast.error(message);
      throw error;
    }
  }, []);

  const resetPassword = useCallback(async (token: string, newPassword: string) => {
    try {
      const response = await authApi.resetPassword({ token, newPassword });
      if (response.success) {
        showToast.success('Password reset successfully!');
      } else {
        throw new Error('Password reset failed');
      }
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'Password reset failed';
      showToast.error(message);
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await unregisterDeviceFromBackend();
    } catch (error) {
      console.error('Failed to unregister device:', error);
    }
    try {
      await authApi.logout();
    } catch (error) {
      console.error('Logout API error:', error);
    } finally {
      await clearAuth();
      setUser(null);
      showToast.success('Logged out successfully');
    }
  }, []);

  const updateUser = useCallback(async (userData: Partial<User>) => {
    try {
      if (!user) return;
      const updatedUser = await authApi.updateProfile(userData);
      await AsyncStorage.setItem('@user_data', JSON.stringify(updatedUser));
      setUser(updatedUser);
    } catch (error) {
      console.error('Failed to update user:', error);
      throw error;
    }
  }, [user]);

  const refreshAccessToken = useCallback(async (): Promise<string | null> => {
    try {
      const refreshToken = await AsyncStorage.getItem('@refresh_token');
      if (!refreshToken) return null;

      const response = await authApi.refreshToken(refreshToken);
      if (response.success && response.data.accessToken) {
        await AsyncStorage.setItem('@access_token', response.data.accessToken);
        return response.data.accessToken;
      }
      return null;
    } catch (error) {
      console.error('Token refresh failed:', error);
      return null;
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      isAuthenticated,
      login,
      register,
      verifyEmail,
      forgotPassword,
      sendOtp,
      sendResetOtp,
      resetWithOtp,
      resetPassword,
      logout,
      updateUser,
      refreshAccessToken,
      currentUserId,
      ready,
      setCurrentUser,
    }),
    [
      user,
      isLoading,
      isAuthenticated,
      login,
      register,
      verifyEmail,
      forgotPassword,
      sendOtp,
      sendResetOtp,
      resetWithOtp,
      resetPassword,
      logout,
      updateUser,
      refreshAccessToken,
      currentUserId,
      ready,
      setCurrentUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};