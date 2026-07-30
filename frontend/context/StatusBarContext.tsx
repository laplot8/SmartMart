import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '../utils/logger';

const StatusBarContext = createContext<any>(null);

const STATUS_BAR_STORAGE_KEY = '@app_show_status_bar';

export const StatusBarProvider = ({ children }: { children: React.ReactNode }) => {
  const [showStatusBar, setShow] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(STATUS_BAR_STORAGE_KEY);
        if (saved !== null) setShow(saved === 'true');
      } catch (e) {
        if (__DEV__) logger.log('StatusBar load error:', e);
      }
    })();
  }, []);

  const setShowStatusBar = useCallback(async (value: boolean) => {
    setShow(value);
    try {
      await AsyncStorage.setItem(STATUS_BAR_STORAGE_KEY, value ? 'true' : 'false');
    } catch (e) {
      if (__DEV__) logger.log('StatusBar save error:', e);
    }
  }, []);

  const value = useMemo(
    () => ({ showStatusBar, setShowStatusBar }),
    [showStatusBar, setShowStatusBar],
  );

  return <StatusBarContext.Provider value={value}>{children}</StatusBarContext.Provider>;
};

export const useStatusBarPref = () => {
  const ctx = useContext(StatusBarContext);
  if (!ctx) {
    throw new Error('useStatusBarPref must be used inside <StatusBarProvider>');
  }
  return ctx;
};
