import React from 'react';
import { Globe } from 'lucide-react';
import { Language, SUPPORTED_LANGUAGES, useLanguage } from '@/context/LanguageContext';

interface LanguageSwitcherProps {
  /** 'dark' for the green top bar, 'light' for dashboard headers */
  variant?: 'dark' | 'light';
  className?: string;
  /** Optional subset of languages (e.g. ['en', 'ta'] for the internal ERP top bar) */
  languages?: Language[];
}

/** Segmented English / தமிழ் / हिन्दी selector. */
export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'light',
  className = '',
  languages,
}) => {
  const { language, setLanguage } = useLanguage();
  const dark = variant === 'dark';
  const items = languages
    ? SUPPORTED_LANGUAGES.filter((l) => languages.includes(l.code))
    : SUPPORTED_LANGUAGES;

  return (
    <div
      role="group"
      aria-label="Select language"
      className={`inline-flex items-center gap-1 rounded-full border p-0.5 ${
        dark ? 'bg-[#1b5e20] border-[#34d399]/60' : 'bg-emerald-50 border-emerald-300'
      } ${className}`}
    >
      <Globe className={`w-3 h-3 ml-1.5 shrink-0 ${dark ? 'text-[#6ee7b7]' : 'text-emerald-700'}`} aria-hidden="true" />
      {items.map((l) => {
        const active = language === l.code;
        return (
          <button
            key={l.code}
            type="button"
            onClick={() => setLanguage(l.code)}
            aria-pressed={active}
            title={l.label}
            lang={l.code}
            className={`px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer ${
              active
                ? dark
                  ? 'bg-white text-[#1b5e20]'
                  : 'bg-emerald-700 text-white'
                : dark
                  ? 'text-white hover:bg-[#2e7d32]'
                  : 'text-emerald-950 hover:bg-emerald-100'
            }`}
          >
            {l.label}
          </button>
        );
      })}
    </div>
  );
}
