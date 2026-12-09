import React from 'react';
import { ArrowDown, ArrowRight, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '@/context/LanguageContext';
import { BRAND_NAMES } from '@/components/common/BrandName';
import { CrestMark, LionMark } from '@/components/common/BrandLogos';

type Props = { onReplayIntro?: () => void; onBookSiteVisit?: () => void };

export const HeroSection: React.FC<Props> = ({ onReplayIntro, onBookSiteVisit }) => {
  const { language } = useLanguage();
  const brand = BRAND_NAMES[language] || BRAND_NAMES.en;
  const copy = language === 'ta'
    ? { eyebrow: 'பெருந்துறை • ஈரோடு', tagline: 'சொத்து மேம்பாடு மற்றும் கட்டுமானம்', body: 'பெருந்துறையைத் தலைமையிடமாகக் கொண்ட ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ்.', explore: 'சொத்துகளைப் பாருங்கள்', visit: 'தளப் பார்வை கோருங்கள்', intro: 'அறிமுகத்தை மீண்டும் பார்க்க', scroll: 'கீழே செல்ல' }
    : language === 'hi'
      ? { eyebrow: 'पेरुंदुरै • इरोड', tagline: 'संपत्ति विकास और निर्माण', body: 'श्री राम सिटी होम डेवलपर्स पेरुंदुरै में स्थित है।', explore: 'उपलब्ध संपत्ति देखें', visit: 'साइट विज़िट माँगें', intro: 'परिचय फिर देखें', scroll: 'आगे बढ़ें' }
      : { eyebrow: 'PERUNDURAI · ERODE', tagline: 'A place to begin your next chapter.', body: 'Property development and construction in Perundurai, Tamil Nadu.', explore: 'Explore properties', visit: 'Request a site visit', intro: 'Replay company introduction', scroll: 'Scroll to discover' };

  return <section className="relative isolate flex min-h-[min(88svh,900px)] flex-col overflow-hidden bg-[#12332f] text-white" aria-labelledby="home-hero-title">
    <img src="/images/hero-house.jpg" onError={(e) => { const img = e.currentTarget; if (!img.src.endsWith('/images/hero-bg.jpg')) img.src = '/images/hero-bg.jpg'; }} alt="Contemporary architectural villa with landscaped grounds; illustrative company imagery" className="absolute inset-0 z-0 h-full w-full object-cover object-center" fetchPriority="high" />
    <div className="absolute inset-0 z-10" style={{ backgroundImage: 'linear-gradient(90deg, rgba(6,22,27,.55) 0%, rgba(6,22,27,.38) 43%, rgba(6,22,27,.10) 78%, rgba(6,22,27,0) 100%)' }} />
    <div className="absolute inset-0 z-10" style={{ backgroundImage: 'linear-gradient(0deg, rgba(6,22,27,.24) 0%, transparent 58%, rgba(6,22,27,.10) 100%)' }} />
    <div className="relative z-20 mx-auto flex w-full max-w-[1400px] flex-1 items-center px-6 py-10 sm:px-10 sm:py-12 lg:px-16">
      <div className="min-w-0 max-w-3xl animate-fade-in">
        <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-300/45 bg-[#06221e]/50 px-4 py-2 text-[11px] font-bold uppercase tracking-[.12em] text-emerald-200 shadow-sm backdrop-blur-sm sm:text-xs"><span className="h-2 w-2 rounded-full bg-emerald-300" />{copy.eyebrow}</p>
        <div className="flex items-center gap-3 sm:gap-5">
          <CrestMark size="hero" className="h-14 w-auto sm:h-20" />
          <div className="min-w-0">
            <h1 id="home-hero-title" aria-label={`${brand.main} ${brand.sub}`} className="bg-gradient-to-b from-aurum-100 via-aurum-300 to-aurum-500 bg-clip-text font-serif font-black text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)]" style={{ fontSize: language === 'en' ? 'clamp(2.35rem, 5.2vw, 4rem)' : 'clamp(2rem, 4.8vw, 3.4rem)', lineHeight: 1.08, letterSpacing: '-.035em' }}>{brand.main}</h1>
            <p className="mt-1 text-xs font-extrabold uppercase tracking-[.18em] text-white drop-shadow-sm sm:text-base sm:tracking-[.24em]">{brand.sub}</p>
          </div>
          <LionMark size="hero" className="hidden h-14 w-auto sm:block sm:h-20" />
        </div>
        <p className={`mt-5 font-bold leading-snug text-aurum-200 drop-shadow-sm ${language === 'en' ? 'font-tamil text-lg sm:text-2xl' : 'text-lg sm:text-2xl'}`}>{language === 'en' ? 'ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ்' : copy.tagline}</p>
        <p className="mt-4 max-w-2xl text-base font-medium leading-7 text-white drop-shadow-md sm:text-lg sm:leading-8">{copy.body}</p>
        <p className="mt-2 text-[11px] text-white/85 drop-shadow-sm">Architectural image shown for illustration.</p>
        <div className="mt-7 flex flex-col gap-3 pr-14 sm:flex-row sm:pr-0">
          <Link to="/properties" className="inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-950/20 transition hover:bg-emerald-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-300">{copy.explore}<ArrowRight className="h-4 w-4" /></Link>
          <button type="button" onClick={onBookSiteVisit} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/55 bg-[#092622]/35 px-6 py-3 text-sm font-bold text-white shadow-sm backdrop-blur-sm transition hover:bg-[#092622]/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-300">{copy.visit}</button>
        </div>
        <button type="button" onClick={onReplayIntro} className="mt-6 inline-flex items-center gap-2 text-xs font-semibold text-emerald-100 drop-shadow-sm transition hover:text-white"><Play className="h-3.5 w-3.5" />{copy.intro}</button>
      </div>
    </div>
    <div className="relative z-20 mx-auto flex w-full max-w-[1400px] items-center justify-between gap-4 px-6 pb-6 sm:px-10 lg:px-16">
      <a href="#company-introduction" className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.22em] text-white/90 drop-shadow-sm"><ArrowDown className="h-4 w-4" />{copy.scroll}</a>
      <span className="mr-16 hidden text-right text-[10px] font-semibold uppercase tracking-[.2em] text-white/85 drop-shadow-sm sm:block">Sri Ram City Home Developers</span>
    </div>
  </section>;
};
