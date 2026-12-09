import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Mail, Phone } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { PageHero } from '@/components/public/PageHero';
import { FAQ_GROUPS, OFFICE, pick } from '@/data/publicContent';

export const FaqPage: React.FC = () => {
  const { language } = useLanguage();
  const tx = (en: string, ta: string, hi?: string) => (language === 'ta' ? ta : language === 'hi' ? hi ?? en : en);
  const [openId, setOpenId] = useState<string | null>(`${FAQ_GROUPS[0].id}-0`);

  return (
    <div className="bg-[#f8faf7]">
      <PageHero
        eyebrow={tx('Help centre', 'உதவி மையம்', 'सहायता केंद्र')}
        title={tx('Frequently asked questions', 'அடிக்கடி கேட்கப்படும் கேள்விகள்', 'अक्सर पूछे जाने वाले प्रश्न')}
        subtitle={tx('Plots, payments, portals and future plans, answered plainly.', 'மனைகள், பணம், போர்ட்டல்கள் மற்றும் எதிர்காலத் திட்டங்கள் — எளிய பதில்கள்.', 'प्लॉट, भुगतान, पोर्टल और भविष्य की योजनाएँ — सरल उत्तर।')}
      />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-16">
        <nav aria-label={tx('Topics', 'தலைப்புகள்', 'विषय')} className="lg:col-span-3">
          <ul className="sticky top-28 flex gap-2 overflow-x-auto lg:flex-col">
            {FAQ_GROUPS.map((g) => (
              <li key={g.id}><a href={`#faq-${g.id}`} className="block whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold text-[#064e3b] transition hover:bg-emerald-50">{pick(g.title, language)}</a></li>
            ))}
          </ul>
        </nav>
        <div className="space-y-12 lg:col-span-9">
          {FAQ_GROUPS.map((g) => (
            <section key={g.id} id={`faq-${g.id}`} aria-labelledby={`faq-h-${g.id}`} className="scroll-mt-28">
              <h2 id={`faq-h-${g.id}`} className="mb-4 font-serif text-2xl font-semibold text-[#022c22]">{pick(g.title, language)}</h2>
              <div className="divide-y divide-emerald-950/10 overflow-hidden rounded-2xl border border-emerald-950/10 bg-white">
                {g.items.map((item, i) => {
                  const id = `${g.id}-${i}`;
                  const isOpen = openId === id;
                  return (
                    <div key={id}>
                      <h3>
                        <button type="button" aria-expanded={isOpen} aria-controls={`faq-a-${id}`} onClick={() => setOpenId(isOpen ? null : id)}
                          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[#022c22] transition hover:bg-emerald-50/60 sm:text-base">
                          <span>{pick(item.q, language)}</span>
                          <ChevronDown className={`h-5 w-5 shrink-0 text-[#047857] transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
                        </button>
                      </h3>
                      <div id={`faq-a-${id}`} role="region" hidden={!isOpen} className="px-5 pb-5 text-sm leading-7 text-slate-600">{pick(item.a, language)}</div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
          <div className="rounded-2xl bg-[#064e3b] p-6 text-white sm:p-8">
            <h2 className="font-serif text-xl font-semibold">{tx('Still have a question?', 'இன்னும் கேள்வி உள்ளதா?', 'अभी भी कोई प्रश्न है?')}</h2>
            <div className="mt-4 flex flex-wrap gap-3 text-sm">
              <a href={OFFICE.phoneHref} className="inline-flex items-center gap-2 rounded-full bg-aurum-300 px-5 py-2.5 font-bold text-[#022c22] hover:bg-aurum-200"><Phone className="h-4 w-4" aria-hidden />{OFFICE.phone}</a>
              <a href={`mailto:${OFFICE.email}`} className="inline-flex items-center gap-2 rounded-full border border-white/30 px-5 py-2.5 hover:bg-white/10"><Mail className="h-4 w-4" aria-hidden />{OFFICE.email}</a>
              <Link to="/privacy#grievance" className="inline-flex items-center rounded-full border border-white/30 px-5 py-2.5 hover:bg-white/10">{tx('Raise a grievance', 'புகார் அளிக்க', 'शिकायत दर्ज करें')}</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
