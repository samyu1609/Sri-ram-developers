import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';

export const INTRO_SEEN_KEY = 'sriram_brand_intro_viewed';
export const INTRO_REPLAY_EVENT = 'sriram:replay-intro';
const DURATION_MS = 3600;

export const introAlreadySeen = (): boolean => {
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    return sessionStorage.getItem(INTRO_SEEN_KEY) === 'true';
  } catch {
    return true;
  }
};

/** Short brand opening: crest, gold ring, English and Tamil name, lion. Skippable, once per session, off for reduced motion. */
export const BrandIntro: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const { language } = useLanguage();
  const [leaving, setLeaving] = useState(false);
  const skipRef = useRef<HTMLButtonElement>(null);
  const done = useRef(false);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    try { sessionStorage.setItem(INTRO_SEEN_KEY, 'true'); } catch { /* storage may be blocked */ }
    setLeaving(true);
    window.setTimeout(onComplete, 450);
  }, [onComplete]);

  useEffect(() => {
    skipRef.current?.focus();
    const timer = window.setTimeout(finish, DURATION_MS);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') finish(); };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', onKey); document.body.style.overflow = prevOverflow; };
  }, [finish]);

  const skip = language === 'ta' ? 'தவிர்' : language === 'hi' ? 'छोड़ें' : 'Skip intro';
  const tagline = language === 'ta' ? 'நம்பிக்கையுடன் உங்கள் உலகை உருவாக்குகிறோம்' : language === 'hi' ? 'विश्वास के साथ आपकी दुनिया का निर्माण' : 'Building your world with integrity';

  return (
    <div role="dialog" aria-modal="true" aria-label="Sri Ram City Home Developers"
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_center,#065f46_0%,#064e3b_35%,#022c22_75%,#01180f_100%)] transition-opacity duration-500 ${leaving ? 'opacity-0' : 'opacity-100'}`}
      onClick={finish}>
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#e9c85a_1px,transparent_1px)] [background-size:22px_22px]" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[38rem] w-[38rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-aurum-400/10 blur-3xl animate-intro-glow" />

      <div className="relative flex flex-col items-center px-6 text-center">
        <div className="relative flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52">
          <svg aria-hidden viewBox="0 0 200 200" className="absolute inset-0 h-full w-full -rotate-90">
            <defs>
              <linearGradient id="introGold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#f2db8a" /><stop offset="50%" stopColor="#d9b03c" /><stop offset="100%" stopColor="#9c751f" />
              </linearGradient>
            </defs>
            <circle cx="100" cy="100" r="94" fill="none" stroke="url(#introGold)" strokeWidth="2.5" strokeLinecap="round" pathLength={1} className="animate-intro-ring" style={{ strokeDasharray: 1, strokeDashoffset: 1 }} />
            <circle cx="100" cy="100" r="86" fill="none" stroke="#e9c85a" strokeOpacity="0.25" strokeWidth="1" />
          </svg>
          <img src="/images/logo-crest.png" alt="" className="relative h-28 w-auto drop-shadow-[0_0_24px_rgba(233,200,90,0.55)] animate-intro-crest sm:h-32" />
        </div>

        <div className="mt-8 flex items-center gap-4">
          <div className="opacity-0 animate-intro-rise [animation-delay:900ms]">
            <p className="bg-gradient-to-b from-aurum-100 via-aurum-300 to-aurum-500 bg-clip-text font-serif text-4xl font-black tracking-[0.12em] text-transparent sm:text-6xl">SRI RAM CITY</p>
            <p className="mt-1 text-xs font-bold uppercase tracking-[0.5em] text-emerald-100 sm:text-sm">Home Developers</p>
          </div>
          <img src="/images/logo-lion.png" alt="" className="hidden h-20 w-auto opacity-0 drop-shadow-[0_0_18px_rgba(233,200,90,0.45)] animate-intro-lion [animation-delay:1300ms] sm:block sm:h-24" />
        </div>
        <p className="mt-4 font-tamil text-lg font-bold text-aurum-200 opacity-0 animate-intro-rise [animation-delay:1500ms] sm:text-2xl">ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ்</p>
        <div aria-hidden className="mt-5 h-px w-0 bg-gradient-to-r from-transparent via-aurum-300 to-transparent animate-intro-line [animation-delay:1900ms]" />
        <p className="mt-4 text-sm tracking-wide text-emerald-100/85 opacity-0 animate-intro-rise [animation-delay:2100ms]">{tagline}</p>
      </div>

      <button ref={skipRef} type="button" onClick={(e) => { e.stopPropagation(); finish(); }}
        className="absolute right-4 top-4 rounded-full border border-aurum-300/50 bg-black/20 px-4 py-2 text-xs font-semibold text-aurum-100 backdrop-blur transition hover:bg-black/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-aurum-300 sm:right-6 sm:top-6">
        {skip}
      </button>
    </div>
  );
};
