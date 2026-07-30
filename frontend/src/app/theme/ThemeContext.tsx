import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { lightColors, darkColors } from './colors';

export type ThemeColors = {
  background: string;
  surface: string;
  card: string;
  text: string;
  textSecondary: string;
  border: string;
  primary: string;
  primaryText: string;
  danger: string;
  success: string;
  icon: string;
  statusBar: 'default' | 'light-content' | 'dark-content';
};

type ThemeMode = 'system' | 'light' | 'dark';

interface ThemeContextType {
  colors: ThemeColors;
  isDark: boolean;
  mode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);
const THEME_STORAGE_KEY = '@app_theme_mode';

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>('system');
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (saved) setMode(saved as ThemeMode);
      } catch (e) {
        if (__DEV__) console.log('Theme load error:', e);
      } finally {
        setIsReady(true);
      }
    })();
  }, []);

  const setThemeMode = useCallback(
    async (newMode: ThemeMode) => {
      setMode(newMode);
      try {
        await AsyncStorage.setItem(THEME_STORAGE_KEY, newMode);
      } catch (e) {
        if (__DEV__) console.log('Theme save error:', e);
      }
    },
    [],
  );

  const activeScheme = mode === 'system' ? systemScheme || 'light' : mode;
  const isDark = activeScheme === 'dark';
  const colors: ThemeColors = isDark ? (darkColors as ThemeColors) : (lightColors as ThemeColors);

  const toggleTheme = useCallback(() => {
    setThemeMode(isDark ? 'light' : 'dark');
  }, [isDark, setThemeMode]);

  const value = useMemo(
    () => ({
      colors,
      isDark,
      mode,
      setThemeMode,
      toggleTheme,
    }),
    [colors, isDark, mode, setThemeMode, toggleTheme],
  );

  if (!isReady) return null;

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used inside <ThemeProvider>');
  }
  return context;
};
