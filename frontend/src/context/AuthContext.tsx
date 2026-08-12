import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  authApi,
  storeAuthData,
  loadStoredAuth,
  clearAuth,
  User,
  SellerApplicationInput,
} from '../features/auth/api/authApi';
import { showToast } from '../utils/toast';
import { showAlert } from '../components/dialogs/CustomAlert';
import { initPushNotifications, unregisterDeviceFromBackend } from '../services/notification/firebaseMessaging';
import { setForceLogoutHandler, ForceLogoutPayload } from '../services/api/httpClient';
import { getRefreshTokenSecure, setAccessTokenSecure } from '../services/api/secureTokenStorage';
import { resetToLogin, resetToMain } from '../navigation/RootNavigation';
import { addressApi, AddressInput } from '../features/addresses/api/addressApi';
import { logger } from '../utils/logger';

const GUEST_ADDRESSES_KEY = '@addresses_guest_v2';
const GUEST_RECENT_SEARCHES_KEY = '@recent_searches_guest';

// Whatever a guest set up locally (saved addresses, recent searches)
// shouldn't vanish the moment they log in or create an account — fold it
// into the now-real account, then clear the local guest copy so it isn't
// merged again on a future login. Cart and wishlist merge themselves inside
// their own contexts, which already react to this same auth transition.
const mergeGuestDataIntoAccount = async (userId: string): Promise<void> => {
  try {
    const addressesJson = await AsyncStorage.getItem(GUEST_ADDRESSES_KEY);
    const guestAddresses: Array<AddressInput & { id?: string }> = addressesJson
      ? JSON.parse(addressesJson)
      : [];
    if (guestAddresses.length > 0) {
      for (const { id: _id, ...input } of guestAddresses) {
        try {
          await addressApi.add(input);
        } catch (e) {
          logger.error('AuthContext: mergeGuestDataIntoAccount address error', e);
        }
      }
      await AsyncStorage.removeItem(GUEST_ADDRESSES_KEY);
    }
  } catch (e) {
    logger.error('AuthContext: mergeGuestDataIntoAccount addresses error', e);
  }

  try {
    const guestRecentJson = await AsyncStorage.getItem(GUEST_RECENT_SEARCHES_KEY);
    const guestRecent: string[] = guestRecentJson ? JSON.parse(guestRecentJson) : [];
    if (guestRecent.length > 0) {
      const realKey = `@recent_searches_${userId}`;
      const realJson = await AsyncStorage.getItem(realKey);
      const realRecent: string[] = realJson ? JSON.parse(realJson) : [];
      const merged = [...guestRecent, ...realRecent.filter((r) => !guestRecent.includes(r))];
      await AsyncStorage.setItem(realKey, JSON.stringify(merged));
      await AsyncStorage.removeItem(GUEST_RECENT_SEARCHES_KEY);
    }
  } catch (e) {
    logger.error('AuthContext: mergeGuestDataIntoAccount recent searches error', e);
  }
};

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User | null>;
  googleSignIn: (idToken: string) => Promise<User | null>;
  register: (data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    role?: 'customer' | 'seller';
  }) => Promise<void>;
  verifyEmail: (email: string, otp: string) => Promise<User | null>;
  forgotPassword: (email: string) => Promise<void>;
  sendOtp: (email: string) => Promise<void>;
  sendResetOtp: (email: string) => Promise<void>;
  verifyResetOtp: (email: string, otp: string) => Promise<void>;
  resetWithOtp: (email: string, otp: string, newPassword: string) => Promise<User | null>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  changePassword: (oldPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: (scope: 'account' | 'shop', reason: string) => Promise<void>;
  updateUser: (userData: Partial<User>) => Promise<void>;
  updateAvatar: (image: { uri: string; name: string; type: string }) => Promise<void>;
  refreshProfile: () => Promise<void>;
  submitSellerApplication: (data: SellerApplicationInput) => Promise<void>;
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
        logger.error('AuthContext: initializeAuth error', error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeAuth();
  }, []);

  useEffect(() => {
    const handleForceLogout = ({ code, message }: ForceLogoutPayload) => {
      setUser(null);
      if (code === 'SESSION_EXPIRED') {
        // httpClient already surfaces a toast for this case — a second,
        // blocking alert dialog on top of it would be redundant friction.
        resetToLogin();
        return;
      }
      showAlert({
        title: code === 'ACCOUNT_SUSPENDED' ? 'Account Suspended' : 'Account Unavailable',
        message,
        variant: 'warning',
        actions: [{ text: 'OK', onPress: () => resetToLogin() }],
        onRequestClose: () => resetToLogin(),
      });
    };
    setForceLogoutHandler(handleForceLogout);
    return () => setForceLogoutHandler(null);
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
        mergeGuestDataIntoAccount(response.data.user.id).catch((e) =>
          logger.error('AuthContext: login mergeGuestDataIntoAccount error', e),
        );
        return response.data.user;
      } else {
        throw new Error('Login failed');
      }
    } catch (error: any) {
      const errorCode = error.response?.data?.error?.code;
      const message = error.response?.data?.error?.message || error.message || 'Login failed';
      if (errorCode === 'ACCOUNT_SUSPENDED' || errorCode === 'ACCOUNT_DELETED') {
        showAlert({
          title: errorCode === 'ACCOUNT_SUSPENDED' ? 'Account Suspended' : 'Account Unavailable',
          message,
          variant: 'warning',
        });
      } else {
        showToast.error(message);
      }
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
          // No session is established here on purpose — the account isn't
          // usable until the OTP is verified, otherwise a killed/reopened
          // app would resume as logged-in before verification ever happens.
          showToast.success('Account created! Please verify your email.');
        } else {
          throw new Error('Registration failed');
        }
      } catch (error: any) {
        const message = error.response?.data?.error?.message || error.message || 'Registration failed';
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
        await storeAuthData(response);
        setUser(response.data.user);
        showToast.success('Email verified successfully!');
        mergeGuestDataIntoAccount(response.data.user.id).catch((e) =>
          logger.error('AuthContext: verifyEmail mergeGuestDataIntoAccount error', e),
        );
        return response.data.user;
      } else {
        throw new Error('Verification failed');
      }
    } catch (error: any) {
      const message = error.response?.data?.error?.message || error.message || 'Verification failed';
      showToast.error(message);
      throw error;
    }
  }, []);

  const sendOtp = useCallback(async (email: string) => {
    try {
      const response = await authApi.sendOtp({ email });
      if (response.success) {
        showToast.success('OTP sent to your email');
      } else {
        throw new Error('Failed to send OTP');
      }
    } catch (error: any) {
      const message = error.response?.data?.error?.message || error.message || 'Failed to send OTP';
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
      const message = error.response?.data?.error?.message || error.message || 'Failed to send reset code';
      showToast.error(message);
      throw error;
    }
  }, []);

  // Checks the reset OTP without changing the password — lets the OTP
  // screen give a real pass/fail result before ever navigating to the "set
  // new password" screen, mirroring what verifyEmail does for registration.
  const verifyResetOtp = useCallback(async (email: string, otp: string) => {
    try {
      const response = await authApi.verifyResetOtp({ email, otp });
      if (!response.success) {
        throw new Error('Verification failed');
      }
    } catch (error: any) {
      const message = error.response?.data?.error?.message || error.message || 'Verification failed';
      showToast.error(message);
      throw error;
    }
  }, []);

  const resetWithOtp = useCallback(async (email: string, otp: string, newPassword: string) => {
    try {
      const response = await authApi.resetWithOtp({ email, otp, newPassword });
      if (response.success) {
        await storeAuthData(response);
        setUser(response.data.user);
        showToast.success('Password reset successfully!');
        initPushNotifications();
        return response.data.user;
      }
      throw new Error('Password reset failed');
    } catch (error: any) {
      const message = error.response?.data?.error?.message || error.message || 'Password reset failed';
      showToast.error(message);
      throw error;
    }
  }, []);

  const googleSignIn = useCallback(async (idToken: string) => {
    setIsLoading(true);
    try {
      const response = await authApi.googleSignIn(idToken);
      if (response.success) {
        await storeAuthData(response);
        setUser(response.data.user);
        showToast.success('Welcome!');
        initPushNotifications();
        mergeGuestDataIntoAccount(response.data.user.id).catch((e) =>
          logger.error('AuthContext: googleSignIn mergeGuestDataIntoAccount error', e),
        );
        return response.data.user;
      }
      throw new Error('Google Sign-In failed');
    } catch (error: any) {
      const errorCode = error.response?.data?.error?.code;
      const message = error.response?.data?.error?.message || error.message || 'Google Sign-In failed';
      if (errorCode === 'ACCOUNT_SUSPENDED' || errorCode === 'ACCOUNT_DELETED') {
        showAlert({
          title: errorCode === 'ACCOUNT_SUSPENDED' ? 'Account Suspended' : 'Account Unavailable',
          message,
          variant: 'warning',
        });
      } else {
        showToast.error(message);
      }
      throw error;
    } finally {
      setIsLoading(false);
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
      const message = error.response?.data?.error?.message || error.message || 'Failed to send reset code';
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
      const message = error.response?.data?.error?.message || error.message || 'Password reset failed';
      showToast.error(message);
      throw error;
    }
  }, []);

  const changePassword = useCallback(async (oldPassword: string, newPassword: string) => {
    try {
      const response = await authApi.changePassword(oldPassword, newPassword);
      if (response.success) {
        showToast.success('Password changed successfully!');
      } else {
        throw new Error('Password change failed');
      }
    } catch (error: any) {
      const message = error.response?.data?.error?.message || error.message || 'Failed to change password';
      showToast.error(message);
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await unregisterDeviceFromBackend();
    } catch (error) {
      logger.error('AuthContext: logout unregisterDevice error', error);
    }
    try {
      await authApi.logout();
    } catch (error) {
      logger.error('AuthContext: logout API error', error);
    } finally {
      await clearAuth();
      setUser(null);
      showToast.success('Logged out successfully');
    }
  }, []);

  const submitSellerApplication = useCallback(async (data: SellerApplicationInput) => {
    try {
      await authApi.submitSellerApplication(data);
      showToast.success("Application received — we'll review it within 24-48 hours.");
    } catch (error: any) {
      const message =
        error.response?.data?.error?.message || error.message || 'Failed to submit application';
      showToast.error(message);
      throw error;
    }
  }, []);

  const deleteAccount = useCallback(async (scope: 'account' | 'shop', reason: string) => {
    try {
      await authApi.deleteAccount(scope, reason);
    } catch (error: any) {
      const message = error.response?.data?.error?.message || error.message || 'Failed to delete account';
      showToast.error(message);
      throw error;
    }

    // Shop-only deletion keeps the person logged in as a customer — only a
    // full account deletion ends the session.
    if (scope !== 'account') return;

    try {
      await unregisterDeviceFromBackend();
    } catch (error) {
      logger.error('AuthContext: deleteAccount unregisterDevice error', error);
    }
    await clearAuth();
    setUser(null);
  }, []);

  const updateUser = useCallback(async (userData: Partial<User>) => {
    try {
      if (!user) return;
      const updatedUser = await authApi.updateProfile(userData);
      await AsyncStorage.setItem('@user_data', JSON.stringify(updatedUser));
      setUser(updatedUser);
    } catch (error) {
      logger.error('AuthContext: updateUser error', error);
      throw error;
    }
  }, [user]);

  const updateAvatar = useCallback(async (image: { uri: string; name: string; type: string }) => {
    if (!user) return;
    const updatedUser = await authApi.uploadAvatar(image);
    await AsyncStorage.setItem('@user_data', JSON.stringify(updatedUser));
    setUser(updatedUser);
  }, [user]);

  const refreshProfile = useCallback(async (): Promise<void> => {
    if (!user) return;
    try {
      const freshUser = await authApi.getProfile();
      const previousRole = user.role;
      await AsyncStorage.setItem('@user_data', JSON.stringify(freshUser));
      setUser(freshUser);

      // The access token only ever carries the role it was ISSUED with, so
      // an admin changing this user's role mid-session (e.g. demoting an
      // admin to a seller) would otherwise leave them looking at a stale
      // Admin/Seller UI until their token happens to refresh. Every reload
      // anywhere in the app re-syncs against the DB via this function (see
      // useRefresh.ts and the AppState listener below), so this catches it
      // promptly and kicks them back to a screen valid for every role.
      if (
        freshUser.role !== previousRole &&
        (previousRole === 'admin' || previousRole === 'seller')
      ) {
        resetToMain();
        showAlert({
          title: 'Account Access Changed',
          message: `Your account role has been changed to "${freshUser.role}". You've been moved back to the main app.`,
          variant: 'warning',
        });
      }
    } catch (error) {
      logger.error('AuthContext: refreshProfile error', error);
    }
  }, [user]);

  // Covers reopening the app from the background — the other half of "every
  // reload re-syncs the session" (pull-to-refresh is covered in useRefresh.ts).
  // Throttled so rapid background/foreground cycles (or OS-level spurious
  // 'active' events) can't fire a wall of profile requests.
  const lastForegroundRefreshAtRef = useRef(0);
  const FOREGROUND_REFRESH_MIN_INTERVAL_MS = 20000;

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') return;
      const now = Date.now();
      if (now - lastForegroundRefreshAtRef.current < FOREGROUND_REFRESH_MIN_INTERVAL_MS) {
        return;
      }
      lastForegroundRefreshAtRef.current = now;
      refreshProfile();
    });
    return () => subscription.remove();
  }, [refreshProfile]);

  const refreshAccessToken = useCallback(async (): Promise<string | null> => {
    try {
      const refreshToken = await getRefreshTokenSecure();
      if (!refreshToken) return null;

      const response = await authApi.refreshToken(refreshToken);
      if (response.success && response.data.accessToken) {
        await setAccessTokenSecure(response.data.accessToken);
        return response.data.accessToken;
      }
      return null;
    } catch (error) {
      logger.error('AuthContext: refreshAccessToken error', error);
      return null;
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      isAuthenticated,
      login,
      googleSignIn,
      register,
      verifyEmail,
      forgotPassword,
      sendOtp,
      sendResetOtp,
      verifyResetOtp,
      resetWithOtp,
      resetPassword,
      changePassword,
      logout,
      deleteAccount,
      updateUser,
      updateAvatar,
      refreshProfile,
      submitSellerApplication,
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
      googleSignIn,
      register,
      verifyEmail,
      forgotPassword,
      sendOtp,
      sendResetOtp,
      verifyResetOtp,
      resetWithOtp,
      resetPassword,
      changePassword,
      logout,
      deleteAccount,
      updateUser,
      updateAvatar,
      refreshProfile,
      submitSellerApplication,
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