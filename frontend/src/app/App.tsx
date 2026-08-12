import React, { useEffect } from 'react';
import { Dimensions, Platform, StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { ThemeProvider } from './theme/ThemeContext';
import { StatusBarProvider } from '../context/StatusBarContext';
import { LanguageProvider } from '../context/LanguageContext';
import { ConnectivityProvider } from '../context/ConnectivityContext';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { WishlistProvider } from '../context/WishlistContext';
import { NotificationProvider, useNotifications } from '../context/NotificationContext';
import AppNavigator from '../navigation/AppNavigator';
import ConnectivityBanner from '../components/common/ConnectivityBanner';
import { toastConfig } from '../utils/toastConfig';
import { AlertRoot } from '../components/dialogs/CustomAlert';
import { showToast } from '../utils/toast';
import {
  onTokenRefreshHandler,
  setupForegroundHandler,
  setupNotificationOpenedHandler,
  setupNotifeeForegroundPressHandler,
  navigateForNotificationData,
  displayLocalNotification,
} from '../services/notification/firebaseMessaging';

const PushNotificationListener: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { reloadNotifications } = useNotifications();

  useEffect(() => {
    const unsubForeground = setupForegroundHandler((message) => {
      const title = message.notification?.title ?? 'New notification';
      const body = message.notification?.body ?? '';
      showToast.info(body, title);
      displayLocalNotification(title, body, message.data as Record<string, string | undefined>);
      reloadNotifications();
    });

    const unsubOpened = setupNotificationOpenedHandler((remoteMessage) => {
      navigateForNotificationData(remoteMessage.data as Record<string, string | undefined>).then(
        reloadNotifications,
      );
    });

    const unsubNotifeePress = setupNotifeeForegroundPressHandler(reloadNotifications);

    const unsubTokenRefresh = onTokenRefreshHandler();

    return () => {
      unsubForeground();
      unsubOpened();
      unsubNotifeePress();
      unsubTokenRefresh();
    };
  }, [reloadNotifications]);

  return <>{children}</>;
};

const initialMetrics = {
  frame: {
    x: 0,
    y: 0,
    width: Dimensions.get('window').width,
    height: Dimensions.get('window').height,
  },
  insets: {
    top: Platform.OS === 'ios' ? 47 : StatusBar.currentHeight ?? 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
};

const App = () => {
  return (
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <StatusBarProvider>
        <ThemeProvider>
          <LanguageProvider>
            <ConnectivityProvider>
              <AuthProvider>
                <CartProvider>
                  <WishlistProvider>
                    <NotificationProvider>
                      <PushNotificationListener>
                        <AppNavigator />
                        <Toast config={toastConfig} />
                        <AlertRoot />
                        <ConnectivityBanner />
                      </PushNotificationListener>
                    </NotificationProvider>
                  </WishlistProvider>
                </CartProvider>
              </AuthProvider>
            </ConnectivityProvider>
          </LanguageProvider>
        </ThemeProvider>
      </StatusBarProvider>
    </SafeAreaProvider>
  );
};
export default App;
