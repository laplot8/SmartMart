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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { notificationApi } from '../../features/notifications/api/notificationApi';
import { navigate } from '../../navigation/RootNavigation';

const FCM_TOKEN_KEY = '@fcm_token';

let messagingInstance: Messaging | null = null;

const getMessagingInstance = (): Messaging => {
  if (!messagingInstance) {
    messagingInstance = getMessaging();
  }
  return messagingInstance;
};

export const requestNotificationPermission = async (): Promise<boolean> => {
  try {
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        console.log('FCM: Notification permission denied');
        return false;
      }
    }

    const authStatus = await requestPermission(getMessagingInstance());
    const enabled =
      authStatus === AuthorizationStatus.AUTHORIZED ||
      authStatus === AuthorizationStatus.PROVISIONAL;

    if (enabled) {
      console.log('FCM: Notification permission granted');
    }
    return enabled;
  } catch (err) {
    console.error('FCM: Permission request failed', err);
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
    console.error('FCM: Failed to get token', err);
    return null;
  }
};

export const registerDeviceWithBackend = async (): Promise<void> => {
  try {
    const token = await getFcmToken();
    if (!token) return;
    await notificationApi.registerDevice(token);
    console.log('FCM: Device registered with backend');
  } catch (err) {
    console.error('FCM: Failed to register device with backend', err);
  }
};

export const unregisterDeviceFromBackend = async (): Promise<void> => {
  try {
    const token = await AsyncStorage.getItem(FCM_TOKEN_KEY);
    if (!token) return;
    await notificationApi.unregisterDevice(token);
    await AsyncStorage.removeItem(FCM_TOKEN_KEY);
    console.log('FCM: Device unregistered from backend');
  } catch (err) {
    console.error('FCM: Failed to unregister device from backend', err);
  }
};

export const initPushNotifications = async (): Promise<void> => {
  const permitted = await requestNotificationPermission();
  if (!permitted) return;
  await registerDeviceWithBackend();
};

export const onTokenRefreshHandler = (): (() => void) => {
  return onTokenRefresh(getMessagingInstance(), async (token: string) => {
    await AsyncStorage.setItem(FCM_TOKEN_KEY, token);
    try {
      const accessToken = await AsyncStorage.getItem('@access_token');
      if (!accessToken) return;
      await notificationApi.registerDevice(token);
    } catch {
      console.error('FCM: Failed to refresh token registration');
    }
  });
};

const CUSTOMER_ORDER_NOTIFICATION_TYPES = new Set([
  'order_placed',
  'order_shipped',
  'order_delivered',
  'order_cancelled',
  'refund',
]);

export const navigateForNotificationData = (
  data?: Record<string, string | undefined>,
): void => {
  if (!data) return;
  const { orderId, type } = data;

  if (orderId && type && CUSTOMER_ORDER_NOTIFICATION_TYPES.has(type)) {
    navigate('OrderTracking', { orderId });
  } else if (type === 'new_order') {
    navigate('Seller', undefined);
  }
};

export const setupForegroundHandler = (
  onMessageReceived: (message: RemoteMessage) => void,
): (() => void) => {
  return onMessage(getMessagingInstance(), async (message: RemoteMessage) => {
    console.log('FCM: Foreground message received', message);
    onMessageReceived(message);
  });
};

export const setupBackgroundHandler = (): void => {
  setBackgroundMessageHandler(getMessagingInstance(), async (message: RemoteMessage) => {
    console.log('FCM: Background message received', message);
  });
};

export const setupNotificationOpenedHandler = (
  onOpen: (remoteMessage: RemoteMessage) => void,
): (() => void) => {
  onNotificationOpenedApp(getMessagingInstance(), (remoteMessage) => {
    console.log('FCM: Notification opened app', remoteMessage);
    onOpen(remoteMessage);
  });

  getInitialNotification(getMessagingInstance()).then((remoteMessage) => {
    if (remoteMessage) {
      console.log('FCM: Notification opened from quit state', remoteMessage);
      onOpen(remoteMessage);
    }
  });

  return () => {};
};
