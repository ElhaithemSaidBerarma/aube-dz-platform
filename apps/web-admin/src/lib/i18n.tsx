import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Lang = 'ar' | 'fr';
interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Every interface string is provided in both languages at the call site (ADM-19). */
  t: (ar: string, fr: string) => string;
}
const Ctx = createContext<I18n>({ lang: 'ar', setLang: () => undefined, t: (a) => a });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('aube-admin-lang') === 'fr' ? 'fr' : 'ar'));
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);
  const setLang = (l: Lang) => {
    localStorage.setItem('aube-admin-lang', l);
    setLangState(l);
  };
  return <Ctx.Provider value={{ lang, setLang, t: (ar, fr) => (lang === 'ar' ? ar : fr) }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
export const pickName = (lang: Lang, o: { nameAr: string; nameFr: string } | null | undefined) => (o ? (lang === 'ar' ? o.nameAr : o.nameFr) : '—');
