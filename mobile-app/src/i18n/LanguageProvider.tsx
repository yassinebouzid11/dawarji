import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import fr from './locales/fr.json';
import ar from './locales/ar.json';
import en from './locales/en.json';

export type Lang = 'fr' | 'ar' | 'en';

const dictionaries: Record<Lang, Record<string, unknown>> = { fr, ar, en };

const STORAGE_KEY = 'dawarji_lang';
const DEFAULT_LANG: Lang = 'fr';

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Translate a dot-notation key, e.g. t('login.welcome'). Optional {{vars}} interpolation. */
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

/** Look up a dot-notation key inside a nested dictionary. */
const lookup = (dict: Record<string, unknown>, key: string): string | undefined => {
  const value = key.split('.').reduce<unknown>((acc, part) => {
    if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[part];
    return undefined;
  }, dict);
  return typeof value === 'string' ? value : undefined;
};

const interpolate = (text: string, vars?: Record<string, string | number>): string => {
  if (!vars) return text;
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name) =>
    name in vars ? String(vars[name]) : `{{${name}}}`,
  );
};

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [lang, setLangState] = useState<Lang>(DEFAULT_LANG);
  // Gate rendering until the stored language is read, so we don't flash the
  // default language before switching to the user's saved one.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const stored = (await AsyncStorage.getItem(STORAGE_KEY)) as Lang | null;
        if (stored && stored in dictionaries) setLangState(stored);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const setLang = (next: Lang) => {
    setLangState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  };

  const t = (key: string, vars?: Record<string, string | number>): string => {
    // Fall back to French, then the raw key, so a missing translation is visible but not blank.
    const text = lookup(dictionaries[lang], key) ?? lookup(dictionaries[DEFAULT_LANG], key) ?? key;
    return interpolate(text, vars);
  };

  if (!ready) return null;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useTranslation = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useTranslation must be used inside a LanguageProvider');
  return ctx;
};
