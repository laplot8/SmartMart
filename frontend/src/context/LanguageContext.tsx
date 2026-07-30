import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  translations,
  SUPPORTED_LANGUAGES,
  Language,
} from '../utils/i18n/translations';
import { logger } from '../utils/logger';

const LANGUAGE_KEY = '@app_language';

export interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  /** Translate a key, optionally interpolating {{param}} placeholders. */
  t: (key: string, params?: Record<string, string | number>) => string;
  availableLanguages: typeof SUPPORTED_LANGUAGES;
  ready: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const interpolate = (str: string, params?: Record<string, string | number>) => {
  if (!params) return str;
  return str.replace(/\{\{(\w+)\}\}/g, (_, k) =>
    params[k] !== undefined ? String(params[k]) : `{{${k}}}`,
  );
};

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [language, setLang] = useState<Language>('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(LANGUAGE_KEY);
        if (saved === 'en') {
          if (mounted) setLang('en');
        }
      } catch (e) {
        logger.error('LanguageContext: loadLanguage error', e);
      } finally {
        if (mounted) setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLang(lang);
    try {
      AsyncStorage.setItem(LANGUAGE_KEY, lang);
    } catch (e) {
      logger.error('LanguageContext: setLanguage error', e);
    }
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      const dict = translations[language] ?? translations.en;
      const raw = dict[key] ?? translations.en[key] ?? key;
      return interpolate(raw, params);
    },
    [language],
  );

  const value = useMemo<LanguageContextType>(
    () => ({ language, setLanguage, t, availableLanguages: SUPPORTED_LANGUAGES, ready }),
    [language, setLanguage, t, ready],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useLanguage = (): LanguageContextType => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside <LanguageProvider>');
  return ctx;
};

export const useTranslation = useLanguage;
