import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ar from '../locales/ar.json';
import en from '../locales/en.json';
import type { Lang, Theme } from '../types';

// To add a language: add locales/<lang>.json, a parser rules file, and an entry here.
export const LANGS: Record<Lang, { name: string; dir: 'ltr' | 'rtl' }> = {
  en: { name: 'English', dir: 'ltr' },
  ar: { name: 'العربية', dir: 'rtl' },
};

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ar: { translation: ar } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

/** The browser's full locale when it matches the language (en-GB, ar-EG), so regional formats carry over. */
export const localeFor = (lang: Lang) => {
  const nav = typeof navigator === 'undefined' ? '' : navigator.language;
  return nav.toLowerCase().startsWith(lang) ? nav : lang;
};

export const detectLang = (): Lang =>
  location.pathname.startsWith('/ar') || navigator.language.toLowerCase().startsWith('ar')
    ? 'ar'
    : 'en';

/** Language, direction, title and theme live on <html>, so RTL and dark mode reach every screen and print. */
export function applyDocument(lang: Lang, theme: Theme) {
  const html = document.documentElement;
  if (i18n.language !== lang) void i18n.changeLanguage(lang);
  html.lang = lang;
  html.dir = LANGS[lang].dir;
  document.title = i18n.t('app.title');
  if (theme === 'system') html.removeAttribute('data-theme');
  else html.dataset.theme = theme;
}

export default i18n;
