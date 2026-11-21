import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ar } from './ar';
import { en, type StringKey } from './en';

export type Language = 'en' | 'ar';

const dictionaries = { en, ar } as const;
const STORAGE_KEY = 'hakeem.language';

interface I18nValue {
  language: Language;
  direction: 'ltr' | 'rtl';
  setLanguage: (language: Language) => void;
  t: (key: StringKey, values?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

function readStoredLanguage(): Language | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === 'en' || stored === 'ar' ? stored : null;
  } catch {
    return null;
  }
}

export function I18nProvider({
  defaultLanguage,
  children,
}: {
  defaultLanguage: Language;
  children: ReactNode;
}) {
  const [language, setLanguageState] = useState<Language>(
    () => readStoredLanguage() ?? defaultLanguage,
  );
  const direction = language === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
    document.title = dictionaries[language].appName;
  }, [language, direction]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be blocked; the choice then lasts for this visit only.
    }
  }, []);

  const value = useMemo<I18nValue>(
    () => ({
      language,
      direction,
      setLanguage,
      t: (key, values) => {
        let text: string = dictionaries[language][key];
        if (values) {
          for (const [name, replacement] of Object.entries(values)) {
            text = text.replace(`{${name}}`, String(replacement));
          }
        }
        return text;
      },
    }),
    [language, direction, setLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside I18nProvider.');
  return value;
}
