import React, { useEffect } from 'react';
import { Dimensions, Platform, StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { ThemeProvider } from './theme/ThemeContext';
import { StatusBarProvider } from '../context/StatusBarContext';
import { LanguageProvider } from '../context/LanguageContext';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { NotificationProvider } from '../context/NotificationContext';
import AppNavigator from '../navigation/AppNavigator';
import { toastConfig } from '../utils/toastConfig';
import { AlertRoot } from '../components/dialogs/CustomAlert';
import {
  requestNotificationPermission,
  registerDeviceWithBackend,
  onTokenRefreshHandler,
  setupForegroundHandler,
  setupBackgroundHandler,
  setupNotificationOpenedHandler,
} from '../services/notification/firebaseMessaging';

const PushInitializer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    const init = async () => {
      const permitted = await requestNotificationPermission();
      if (permitted) {
        await registerDeviceWithBackend();
        onTokenRefreshHandler();
        setupForegroundHandler();
        setupBackgroundHandler();
        setupNotificationOpenedHandler();
      }
    };
    init();
  }, []);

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
            <AuthProvider>
              <CartProvider>
                <NotificationProvider>
                  <PushInitializer>
                    <AppNavigator />
                    <Toast config={toastConfig} />
                    <AlertRoot />
                  </PushInitializer>
                </NotificationProvider>
              </CartProvider>
            </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </StatusBarProvider>
    </SafeAreaProvider>
  );
};
export default App;
