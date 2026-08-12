import {
  getMessaging,
  getToken,
  onMessage,
  onTokenRefresh,
  onNotificationOpenedApp,
  getInitialNotification,
  setBackgroundMessageHandler,
  requestPermission,
  AuthorizationStatus,
  Messaging,
  RemoteMessage,
} from '@react-native-firebase/messaging';
import { Platform, PermissionsAndroid } from 'react-native';
import notifee, {
  AndroidImportance,
  AuthorizationStatus as NotifeeAuthorizationStatus,
  EventType,
} from '@notifee/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAccessTokenSecure, getRefreshTokenSecure, setAccessTokenSecure } from '../api/secureTokenStorage';
import { notificationApi } from '../../features/notifications/api/notificationApi';
import { authApi } from '../../features/auth/api/authApi';
import { navigate } from '../../navigation/RootNavigation';
import { showToast } from '../../utils/toast';
import { logger } from '../../utils/logger';
import { resolveNotificationTarget } from '../../features/notifications/utils/resolveNotificationTarget';

const FCM_TOKEN_KEY = '@fcm_token';
const ANDROID_CHANNEL_ID = 'smartmart_default';
// Explicit in-app opt-out, independent of the OS permission — lets a user
// who already granted OS permission still turn notifications off inside
// SmartMart without us being able to (or trying to) revoke the OS grant.
const NOTIFICATIONS_PREF_KEY = '@notifications_enabled';

let messagingInstance: Messaging | null = null;

const getMessagingInstance = (): Messaging => {
  if (!messagingInstance) {
    messagingInstance = getMessaging();
  }
  return messagingInstance;
};

export const ensureNotificationChannel = async (): Promise<void> => {
  if (Platform.OS !== 'android') return;
  try {
    await notifee.createChannel({
      id: ANDROID_CHANNEL_ID,
      name: 'SmartMart Notifications',
      importance: AndroidImportance.HIGH,
    });
  } catch (err) {
    logger.error('FCM: Failed to create notification channel', err);
  }
};

export const displayLocalNotification = async (
  title: string,
  body: string,
  data?: Record<string, string | undefined>,
): Promise<void> => {
  try {
    const cleanData: Record<string, string> = {};
    if (data) {
      for (const [key, value] of Object.entries(data)) {
        if (value !== undefined) cleanData[key] = value;
      }
    }
    await notifee.displayNotification({
      title,
      body,
      data: cleanData,
      android: {
        channelId: ANDROID_CHANNEL_ID,
        pressAction: { id: 'default' },
      },
      ios: {
        sound: 'default',
      },
    });
  } catch (err) {
    logger.error('FCM: Failed to display local notification', err);
  }
};

export const getNotificationPreference = async (): Promise<boolean> => {
  try {
    const stored = await AsyncStorage.getItem(NOTIFICATIONS_PREF_KEY);
    // Absent key = never explicitly toggled = on by default.
    return stored === null ? true : stored === 'true';
  } catch {
    return true;
  }
};

export const setNotificationPreference = async (enabled: boolean): Promise<void> => {
  try {
    await AsyncStorage.setItem(NOTIFICATIONS_PREF_KEY, String(enabled));
  } catch (err) {
    logger.error('FCM: Failed to save notification preference', err);
  }
};

/** Read-only OS permission check — never shows a prompt. */
export const checkNotificationPermission = async (): Promise<boolean> => {
  try {
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      const granted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
      if (!granted) return false;
    }
    const settings = await notifee.getNotificationSettings();
    return (
      settings.authorizationStatus === NotifeeAuthorizationStatus.AUTHORIZED ||
      settings.authorizationStatus === NotifeeAuthorizationStatus.PROVISIONAL
    );
  } catch (err) {
    logger.error('FCM: Failed to check notification permission', err);
    return false;
  }
};

export const requestNotificationPermission = async (): Promise<boolean> => {
  try {
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        logger.log('FCM: Notification permission denied');
        return false;
      }
    }

    await notifee.requestPermission();
    await ensureNotificationChannel();

    const authStatus = await requestPermission(getMessagingInstance());
    const enabled =
      authStatus === AuthorizationStatus.AUTHORIZED ||
      authStatus === AuthorizationStatus.PROVISIONAL;

    if (enabled) {
      logger.log('FCM: Notification permission granted');
    }
    return enabled;
  } catch (err) {
    logger.error('FCM: Permission request failed', err);
    return false;
  }
};

export const getFcmToken = async (): Promise<string | null> => {
  try {
    const existing = await AsyncStorage.getItem(FCM_TOKEN_KEY);
    if (existing) return existing;

    const token = await getToken(getMessagingInstance());
    await AsyncStorage.setItem(FCM_TOKEN_KEY, token);
    return token;
  } catch (err) {
    logger.error('FCM: Failed to get token', err);
    return null;
  }
};

export const registerDeviceWithBackend = async (): Promise<void> => {
  try {
    const token = await getFcmToken();
    if (!token) return;
    await notificationApi.registerDevice(token);
    logger.log('FCM: Device registered with backend');
  } catch (err) {
    logger.error('FCM: Failed to register device with backend', err);
  }
};

export const unregisterDeviceFromBackend = async (): Promise<void> => {
  try {
    const token = await AsyncStorage.getItem(FCM_TOKEN_KEY);
    if (!token) return;
    await notificationApi.unregisterDevice(token);
    await AsyncStorage.removeItem(FCM_TOKEN_KEY);
    logger.log('FCM: Device unregistered from backend');
  } catch (err) {
    logger.error('FCM: Failed to unregister device from backend', err);
  }
};

export const initPushNotifications = async (): Promise<void> => {
  const prefEnabled = await getNotificationPreference();
  if (!prefEnabled) return; // user explicitly turned this off in-app before

  const permitted = await requestNotificationPermission();
  if (!permitted) return;
  await registerDeviceWithBackend();
};

/**
 * Called when the user flips the in-app notifications toggle ON. Requests
 * OS permission if it hasn't been decided yet (shows the native Allow/Deny
 * prompt); if it's already granted, this just re-registers silently with
 * no prompt — the OS never asks twice once a choice has been made.
 * Returns whether notifications actually ended up enabled.
 */
export const enableNotifications = async (): Promise<boolean> => {
  const permitted = await requestNotificationPermission();
  if (!permitted) {
    await setNotificationPreference(false);
    return false;
  }
  await setNotificationPreference(true);
  await registerDeviceWithBackend();
  return true;
};

/**
 * Called when the user flips the in-app notifications toggle OFF. We can't
 * revoke the OS-level permission from code, so this stops delivery the only
 * way an app can: unregister this device's token from the backend so the
 * server never targets it, and remember the opt-out so a later app
 * restart/login doesn't silently re-register it.
 */
export const disableNotifications = async (): Promise<void> => {
  await setNotificationPreference(false);
  await unregisterDeviceFromBackend();
};

export const onTokenRefreshHandler = (): (() => void) => {
  return onTokenRefresh(getMessagingInstance(), async (token: string) => {
    await AsyncStorage.setItem(FCM_TOKEN_KEY, token);
    try {
      const accessToken = await getAccessTokenSecure();
      if (!accessToken) return;
      await notificationApi.registerDevice(token);
    } catch {
      logger.error('FCM: Failed to refresh token registration');
    }
  });
};

// The JWT issued at last login still carries `role: 'customer'` — the
// approval notification is the one moment we know for certain the DB role
// just changed, so this refreshes both the access token (fixes seller-only
// API calls) and the cached profile (fixes role-gated UI) before navigating.
// A React context's in-memory state won't pick this up until the app is
// reopened, hence the explicit toast telling the user to do so.
const handleSellerApplicationApproved = async (): Promise<void> => {
  try {
    const refreshToken = await getRefreshTokenSecure();
    if (refreshToken) {
      const tokenRes = await authApi.refreshToken(refreshToken);
      if (tokenRes.success) {
        await setAccessTokenSecure(tokenRes.data.accessToken);
      }
    }
    const profile = await authApi.getProfile();
    await AsyncStorage.setItem('@user_data', JSON.stringify(profile));
  } catch (err) {
    logger.error('FCM: Failed to refresh session after seller approval', err);
  }
  showToast.success("Congrats — you're approved as a seller! Reopen the app to access your Seller Dashboard.");
  navigate('SellerTerms', undefined);
};

// `navigateForNotificationData` has no React tree to read role from (it's
// called from a background message handler), so for the couple of
// notification types that exist on both the customer and seller side
// (currently just report_reply) it reads the same cached profile
// AuthContext already persists on login/refresh.
const getCurrentUserRole = async (): Promise<string | null> => {
  try {
    const raw = await AsyncStorage.getItem('@user_data');
    if (!raw) return null;
    return (JSON.parse(raw) as { role?: string }).role ?? null;
  } catch {
    return null;
  }
};

// A push tap previously only navigated — it had no way to mark the tapped
// notification read, since the FCM data payload never carried the
// notification's own _id. The backend now includes `notificationId` in
// every push's data (see backend/src/services/notificationService.ts
// `dispatch`), so this fires the same mark-read call the in-app list uses,
// in parallel with navigating — no more "requires a second tap" to clear
// the badge.
const markReadFromPush = (notificationId?: string): Promise<void> => {
  if (!notificationId) return Promise.resolve();
  return notificationApi
    .markRead(notificationId)
    .then(() => undefined)
    .catch((err) => {
      logger.error('FCM: Failed to mark notification read from push tap', err);
    });
};

// Returns a promise that resolves once the mark-read attempt settles, so
// callers (PushNotificationListener in App.tsx) can refresh the in-memory
// unread badge right after — otherwise it would stay stale until the
// Notifications screen next comes into focus.
export const navigateForNotificationData = (
  data?: Record<string, string | undefined>,
): Promise<void> => {
  if (!data) return Promise.resolve();
  const markReadPromise = markReadFromPush(data.notificationId);

  if (data.type === 'seller_application_approved') {
    handleSellerApplicationApproved();
    return markReadPromise;
  }

  if (data.type === 'report_reply') {
    getCurrentUserRole().then((role) => {
      const resolved = resolveNotificationTarget(data, { role });
      applyResolvedTarget(resolved);
    });
    return markReadPromise;
  }

  applyResolvedTarget(resolveNotificationTarget(data));
  return markReadPromise;
};

const applyResolvedTarget = (resolved: ReturnType<typeof resolveNotificationTarget>): void => {
  if (!resolved) return;
  // The target screen name is data-driven (from resolveNotificationTarget's
  // lookup table), so it can't be statically checked against the
  // strongly-typed per-stack param lists the way a hardcoded literal could.
  if (resolved.stack === 'root') {
    navigate((resolved.screen ?? 'Main') as never, resolved.params as never);
  } else if (resolved.stack === 'seller') {
    navigate(
      'Seller',
      (resolved.screen ? { screen: resolved.screen, params: resolved.params } : undefined) as never,
    );
  } else if (resolved.stack === 'admin') {
    navigate(
      'Admin',
      (resolved.screen ? { screen: resolved.screen, params: resolved.params } : undefined) as never,
    );
  }
};

export const setupForegroundHandler = (
  onMessageReceived: (message: RemoteMessage) => void,
): (() => void) => {
  return onMessage(getMessagingInstance(), async (message: RemoteMessage) => {
    // Not console.log directly: a RemoteMessage's data payload can carry
    // order/report/user ids and similar — logger.log is a no-op outside
    // __DEV__, so none of that reaches device logs / crash-reporter
    // breadcrumbs in a release build.
    logger.log('FCM: Foreground message received', message);
    onMessageReceived(message);
  });
};

export const setupBackgroundHandler = (): void => {
  setBackgroundMessageHandler(getMessagingInstance(), async (message: RemoteMessage) => {
    logger.log('FCM: Background message received', message);
  });
};

export const setupNotificationOpenedHandler = (
  onOpen: (remoteMessage: RemoteMessage) => void,
): (() => void) => {
  onNotificationOpenedApp(getMessagingInstance(), (remoteMessage) => {
    logger.log('FCM: Notification opened app', remoteMessage);
    onOpen(remoteMessage);
  });

  getInitialNotification(getMessagingInstance()).then((remoteMessage) => {
    if (remoteMessage) {
      logger.log('FCM: Notification opened from quit state', remoteMessage);
      onOpen(remoteMessage);
    }
  });

  return () => {};
};

export const setupNotifeeForegroundPressHandler = (onHandled?: () => void): (() => void) => {
  return notifee.onForegroundEvent(({ type, detail }) => {
    if (type === EventType.PRESS) {
      navigateForNotificationData(detail.notification?.data as Record<string, string | undefined>).then(
        onHandled,
      );
    }
  });
};
