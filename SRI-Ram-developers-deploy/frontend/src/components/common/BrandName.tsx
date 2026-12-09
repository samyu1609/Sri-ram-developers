import React from 'react';
import { useLanguage } from '@/context/LanguageContext';

/** Company name in every supported language. */
export const BRAND_NAMES = {
  en: { main: 'SRI RAM CITY', sub: 'HOME DEVELOPERS' },
  ta: { main: 'ஸ்ரீ ராம் சிட்டி', sub: 'ஹோம் டெவலப்பர்ஸ்' },
  hi: { main: 'श्री राम सिटी', sub: 'होम डेवलपर्स' },
} as const;

interface BrandNameProps {
  /** Show the second identity line (Tamil name on the English site, English name on Tamil/Hindi). */
  showAlt?: boolean;
  className?: string;
}

/**
 * Neat, language-aware wordmark. Gradient text + champagne sub-line.
 * Tamil / Hindi use serif Indic fonts and no letter-spacing so conjuncts never break.
 */
export const BrandName: React.FC<BrandNameProps> = ({ showAlt = true, className = '' }) => {
  const { language } = useLanguage();
  const names = BRAND_NAMES[language];
  const indic = language !== 'en';
  const serifClass = language === 'ta' ? 'font-tamil-serif' : language === 'hi' ? 'font-hindi-serif' : 'font-serif';
  const alt = language === 'en' ? BRAND_NAMES.ta : BRAND_NAMES.en;

  return (
    <div className={className}>
      <h1
        id="sriram-hero-heading"
        aria-label={`${names.main} ${names.sub}`}
        className="space-y-2 sm:space-y-3"
        style={{ filter: 'drop-shadow(0 2px 12px rgba(255, 255, 255, 0.85))' }}
      >
        <span
          className={`brand-wordmark block font-extrabold ${serifClass} ${
            indic ? 'text-[2.3rem] sm:text-6xl lg:text-[4rem] leading-[1.25]' : 'text-[2.2rem] sm:text-6xl lg:text-[4.1rem] leading-[1.05] tracking-[0.03em]'
          }`}
        >
          {names.main}
        </span>
        <span className="flex items-center gap-3 sm:gap-4">
          <span className="brand-rule hidden sm:block w-10 lg:w-16" aria-hidden="true" />
          <span
            className={`brand-sub font-bold ${serifClass} ${
              indic ? 'text-sm sm:text-2xl' : 'text-sm sm:text-xl tracking-[0.16em] sm:tracking-[0.22em] keep-tracking'
            }`}
          >
            {names.sub}
          </span>
          <span className="brand-rule hidden sm:block flex-1 max-w-[7rem]" aria-hidden="true" />
        </span>
      </h1>
      {showAlt && (
        <p
          aria-hidden="true"
          className={`pt-2 text-sm sm:text-xl font-bold text-emerald-700 ${
            language === 'en' ? 'font-tamil' : 'font-sans tracking-[0.12em] keep-tracking'
          }`}
        >
          {alt.main} {alt.sub}
        </p>
      )}
    </div>
  );
};

export default BrandName;
