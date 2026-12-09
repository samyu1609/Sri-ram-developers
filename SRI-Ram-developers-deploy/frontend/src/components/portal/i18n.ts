import { useCallback } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { portalMessages } from '@/i18n/portalMessages';
import { adminMessages } from '@/i18n/adminMessages';

type Vars = Record<string, string | number>;

const fill = (text: string, vars?: Vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`)) : text;

/**
 * Portal translation helper.
 *
 *   const { pt } = usePt();
 *   pt('portal.common.save', 'Save')
 *   pt('portal.header.unread', '{n} unread', { n: 3 })
 *
 * Lookup order: LanguageContext dictionaries -> portalMessages (shell dictionaries) ->
 * the English fallback you pass in. A missing key NEVER renders as the raw key.
 */
export const usePt = () => {
  const { t, language } = useLanguage();
  const pt = useCallback(
    (key: string, fallback: string, vars?: Vars): string => {
      const fromContext = t(key);
      if (fromContext && fromContext !== key) return fill(fromContext, vars);
      const table = (portalMessages as Record<string, Record<string, string>>)[language];
      return fill(table?.[key] ?? fallback, vars);
    },
    // `t` is recreated per language change, which is exactly when we must re-run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, language],
  );
  /**
   * tx(english) — translate an English UI string through the admin dictionary.
   * Unknown strings (and English) render unchanged, so it is safe on dynamic values.
   */
  const tx = useCallback(
    (en: string, vars?: Vars): string => {
      const table = language === 'ta' || language === 'hi' ? adminMessages[language] : undefined;
      return fill(table?.[en] ?? en, vars);
    },
    [language],
  );
  return { pt, tx, language };
};
