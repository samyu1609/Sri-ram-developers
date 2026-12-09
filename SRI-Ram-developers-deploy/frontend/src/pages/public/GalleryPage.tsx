import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { PageHero } from '@/components/public/PageHero';
import { GALLERY_ITEMS, type GalleryCategory, pick } from '@/data/publicContent';

type Filter = 'all' | GalleryCategory;

export const GalleryPage: React.FC = () => {
  const { language } = useLanguage();
  const tx = (en: string, ta: string, hi?: string) => (language === 'ta' ? ta : language === 'hi' ? hi ?? en : en);
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  const items = useMemo(() => GALLERY_ITEMS.filter((i) => filter === 'all' || i.category === filter), [filter]);
  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: tx('All', 'அனைத்தும்', 'सभी') },
    { id: 'architecture', label: tx('Architecture', 'கட்டிடக்கலை', 'वास्तुकला') },
    { id: 'homes', label: tx('Homes', 'வீடுகள்', 'घर') },
    { id: 'plans', label: tx('Future plans', 'எதிர்காலத் திட்டங்கள்', 'भविष्य की योजनाएँ') },
  ];

  const show = (i: number) => { lastFocus.current = document.activeElement as HTMLElement; setOpen(i); };
  const close = useCallback(() => { setOpen(null); lastFocus.current?.focus(); }, []);
  const step = useCallback((d: number) => setOpen((o) => (o === null ? o : (o + d + items.length) % items.length)), [items.length]);

  useEffect(() => {
    if (open === null) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, close, step]);

  const current = open !== null ? items[open] : null;

  return (
    <div className="bg-[#f8faf7]">
      <PageHero
        eyebrow={tx('Gallery', 'புகைப்படத் தொகுப்பு', 'गैलरी')}
        title={tx('Homes, places and plans', 'வீடுகள், இடங்கள் மற்றும் திட்டங்கள்', 'घर, स्थान और योजनाएँ')}
        subtitle={tx('Images from the company profile and illustrative architecture. They do not show specific completed projects.', 'நிறுவன சுயவிவரப் படங்கள் மற்றும் விளக்கக் கட்டிடக்கலைப் படங்கள். இவை குறிப்பிட்ட முடிக்கப்பட்ட திட்டங்களைக் காட்டவில்லை.', 'कंपनी प्रोफ़ाइल और उदाहरण वास्तुकला की तस्वीरें। ये किसी विशिष्ट पूरी हुई परियोजना को नहीं दर्शातीं।')}
        image="/images/hero-luxury-estate.jpg"
      />

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div role="tablist" aria-label={tx('Filter images', 'படங்களை வடிகட்டு', 'तस्वीरें फ़िल्टर करें')} className="mb-8 flex flex-wrap gap-2">
          {filters.map((f) => (
            <button key={f.id} role="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)}
              className={`rounded-full px-5 py-2 text-sm font-semibold transition ${filter === f.id ? 'bg-[#064e3b] text-white shadow' : 'border border-emerald-900/15 bg-white text-[#064e3b] hover:bg-emerald-50'}`}>
              {f.label}
            </button>
          ))}
        </div>

        <ul className="columns-1 gap-4 sm:columns-2 lg:columns-3 [&>li]:mb-4">
          {items.map((item, i) => (
            <li key={item.src} className="break-inside-avoid">
              <button type="button" onClick={() => show(i)} aria-label={tx('Open image: ', 'படத்தைத் திற: ', 'तस्वीर खोलें: ') + pick(item.caption, language)}
                className="group relative block w-full overflow-hidden rounded-2xl bg-emerald-950/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aurum-400">
                <img src={item.src} alt={pick(item.caption, language)} loading="lazy" decoding="async" className="w-full object-cover transition duration-700 group-hover:scale-105" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#022c22]/85 to-transparent p-4 pt-10 text-left text-sm font-semibold text-white opacity-90 transition group-hover:opacity-100">
                  {pick(item.caption, language)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {current && (
        <div role="dialog" aria-modal="true" aria-label={pick(current.caption, language)} className="fixed inset-0 z-[90] flex items-center justify-center bg-black/90 p-4 animate-backdrop-in" onClick={close}>
          <figure className="relative max-h-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
            <img src={current.src} alt={pick(current.caption, language)} className="max-h-[80vh] w-auto rounded-xl object-contain" />
            <figcaption className="mt-3 text-center text-sm text-emerald-50">{pick(current.caption, language)} <span className="text-emerald-200/60">({(open ?? 0) + 1}/{items.length})</span></figcaption>
          </figure>
          <button ref={closeRef} type="button" onClick={close} aria-label={tx('Close', 'மூடு', 'बंद करें')} className="absolute right-4 top-4 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20"><X className="h-5 w-5" /></button>
          <button type="button" onClick={(e) => { e.stopPropagation(); step(-1); }} aria-label={tx('Previous image', 'முந்தைய படம்', 'पिछली तस्वीर')} className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white hover:bg-white/20"><ChevronLeft className="h-6 w-6" /></button>
          <button type="button" onClick={(e) => { e.stopPropagation(); step(1); }} aria-label={tx('Next image', 'அடுத்த படம்', 'अगली तस्वीर')} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white hover:bg-white/20"><ChevronRight className="h-6 w-6" /></button>
        </div>
      )}
    </div>
  );
};
