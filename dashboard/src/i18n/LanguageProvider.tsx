import React, { createContext, useContext, useEffect, useState } from 'react';
import fr from './locales/fr.json';
import ar from './locales/ar.json';
import en from './locales/en.json';

export type Lang = 'fr' | 'ar' | 'en';

const dictionaries: Record<Lang, Record<string, unknown>> = { fr, ar, en };

// Languages that read right-to-left.
const RTL_LANGS: Lang[] = ['ar'];

const STORAGE_KEY = 'dawarji_lang';
const DEFAULT_LANG: Lang = 'fr';

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  isRTL: boolean;
  /** Translate a dot-notation key, e.g. t('nav.dashboard'). Optional {{vars}} interpolation. */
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

const detectInitialLang = (): Lang => {
  const stored = localStorage.getItem(STORAGE_KEY) as Lang | null;
  if (stored && stored in dictionaries) return stored;
  const browser = navigator.language.slice(0, 2).toLowerCase();
  if (browser in dictionaries) return browser as Lang;
  return DEFAULT_LANG;
};

export const LanguageProvider = ({ children }: { children: React.ReactNode }) => {
  const [lang, setLangState] = useState<Lang>(detectInitialLang);

  const isRTL = RTL_LANGS.includes(lang);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
    // document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
  }, [lang, isRTL]);

  const setLang = (next: Lang) => setLangState(next);

  const t = (key: string, vars?: Record<string, string | number>): string => {
    // Fall back to French, then the raw key, so a missing translation is visible but not blank.
    const text = lookup(dictionaries[lang], key) ?? lookup(dictionaries[DEFAULT_LANG], key) ?? key;
    return interpolate(text, vars);
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, isRTL, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useTranslation = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useTranslation must be used within a LanguageProvider');
  }
  return context;
};
