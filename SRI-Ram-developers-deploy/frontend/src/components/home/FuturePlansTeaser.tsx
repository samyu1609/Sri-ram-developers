import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { PlanIcon } from '@/components/public/PlanIcon';
import { FUTURE_PLANS, pick } from '@/data/publicContent';

/** Home-page bento of the business areas from the company profile, linking to /future-plans. */
export const FuturePlansTeaser: React.FC = () => {
  const { language } = useLanguage();
  const tx = (en: string, ta: string, hi?: string) => (language === 'ta' ? ta : language === 'hi' ? hi ?? en : en);
  const tiles = FUTURE_PLANS.filter((p) => p.image && p.id !== 'ev-bike');
  const rest = FUTURE_PLANS.filter((p) => !p.image);

  return (
    <section id="future-plans" className="relative overflow-hidden bg-[#022c22] py-20 text-white sm:py-28">
      <div aria-hidden className="absolute inset-0 opacity-[0.05] [background-image:radial-gradient(#e9c85a_1px,transparent_1px)] [background-size:22px_22px]" />
      <div className="relative mx-auto max-w-[1400px] px-6 sm:px-10 lg:px-16">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em] text-aurum-300"><span className="h-px w-8 bg-aurum-300" aria-hidden />{tx('Areas of work', 'செயல்பாட்டுத் துறைகள்', 'कार्य क्षेत्र')}</p>
            <h2 className="mt-4 font-serif text-4xl font-medium leading-tight tracking-tight sm:text-5xl">{tx('Homes today. A greener tomorrow.', 'இன்று வீடுகள். நாளை பசுமை.', 'आज घर। कल हरियाली।')}</h2>
            <p className="mt-4 text-base leading-7 text-emerald-50/80">{tx('Real estate and construction are our current services. Agriculture, energy, EV mobility, farm houses and exports are proposals from the company profile.', 'ரியல் எஸ்டேட் மற்றும் கட்டுமானம் எங்கள் தற்போதைய சேவைகள். விவசாயம், ஆற்றல், EV, பண்ணை வீடுகள் மற்றும் ஏற்றுமதி நிறுவன சுயவிவரத்தில் உள்ள முன்மொழிவுகள்.', 'रियल एस्टेट और निर्माण हमारी वर्तमान सेवाएँ हैं। कृषि, ऊर्जा, EV, फार्म हाउस और निर्यात कंपनी प्रोफ़ाइल के प्रस्ताव हैं।')}</p>
          </div>
          <Link to="/future-plans" className="inline-flex w-fit items-center gap-2 rounded-full bg-aurum-300 px-6 py-3 text-sm font-bold text-[#022c22] transition hover:bg-aurum-200">{tx('See all plans', 'அனைத்துத் திட்டங்களும்', 'सभी योजनाएँ')}<ArrowRight className="h-4 w-4" aria-hidden /></Link>
        </div>

        <div className="mt-12 grid auto-rows-[13rem] grid-cols-2 gap-4 md:grid-cols-4">
          {tiles.map((p, i) => (
            <Link key={p.id} to={p.status === 'ACTIVE' ? '/properties' : `/future-plans#${p.id}`}
              className={`group relative overflow-hidden rounded-2xl ring-1 ring-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-aurum-300 ${i === 0 ? 'col-span-2 row-span-2' : ''}`}>
              <img src={p.image} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-110" />
              <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#022c22] via-[#022c22]/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                <span className={`mb-2 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${p.status === 'ACTIVE' ? 'bg-emerald-400/20 text-emerald-200' : 'bg-aurum-300/20 text-aurum-200'}`}>
                  {p.status === 'ACTIVE' ? tx('Current', 'தற்போது', 'वर्तमान') : tx('Proposed', 'முன்மொழிவு', 'प्रस्तावित')}
                </span>
                <p className={`flex items-center gap-2 font-serif font-semibold ${i === 0 ? 'text-2xl sm:text-3xl' : 'text-lg'}`}><PlanIcon name={p.icon} className="h-5 w-5 text-aurum-300" />{pick(p.title, language)}</p>
                {i === 0 && <p className="mt-2 max-w-md text-sm text-emerald-50/80">{pick(p.summary, language)}</p>}
              </div>
            </Link>
          ))}
          {rest.map((p) => (
            <Link key={p.id} to={`/future-plans#${p.id}`} className="group relative flex flex-col justify-end overflow-hidden rounded-2xl bg-gradient-to-br from-[#065f46] to-[#022c22] p-5 ring-1 ring-white/10">
              <PlanIcon name={p.icon} className="absolute right-4 top-4 h-10 w-10 text-aurum-300/70 transition group-hover:scale-110" />
              <span className="mb-2 inline-block w-fit rounded-full bg-aurum-300/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-aurum-200">{tx('Proposed', 'முன்மொழிவு', 'प्रस्तावित')}</span>
              <p className="font-serif text-lg font-semibold">{pick(p.title, language)}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};
