import React, { createContext, useContext, useEffect, useState } from 'react';
import { translate } from '../shared/messages.js';

const LocaleContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => localStorage.getItem('mahall.language') === 'tr' ? 'tr' : 'en');
  useEffect(() => {
    localStorage.setItem('mahall.language', language);
    document.documentElement.lang = language;
    document.title = `Mahall Chocolate · ${translate(language, 'Ops Studio')}`;
  }, [language]);
  return <LocaleContext.Provider value={{
    language, setLanguage, locale: language === 'tr' ? 'tr-TR' : 'en-US',
    t: (message, values) => translate(language, message, values),
  }}>{children}</LocaleContext.Provider>;
}

export function useI18n() {
  return useContext(LocaleContext);
}
