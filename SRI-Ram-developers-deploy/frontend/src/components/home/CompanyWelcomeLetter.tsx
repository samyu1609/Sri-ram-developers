import React from 'react';
import { Compass, Handshake, Heart, Quote, Sparkles, Sprout, Users } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { COMPANY_WELCOME_EN, COMPANY_WELCOME_HI, COMPANY_WELCOME_TA } from '@/data/companyWelcome';

const STEP_ICONS = [Compass, Sprout, Handshake, Users];

export const CompanyWelcomeLetterSection: React.FC = () => {
  const { language } = useLanguage();
  const isTa = language === 'ta';
  const c = language === 'hi' ? COMPANY_WELCOME_HI : isTa ? COMPANY_WELCOME_TA : COMPANY_WELCOME_EN;

  return (
    <section id="company-welcome" className={`relative overflow-hidden bg-white py-16 sm:py-24 ${isTa ? 'font-tamil' : ''}`}>
      <div className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full bg-emerald-100/70 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-emerald-50 blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs font-extrabold uppercase tracking-widest text-emerald-800">
            <Sparkles className="h-3.5 w-3.5" />{c.badge}
          </span>
          <h2 className="mt-5 text-3xl font-extrabold leading-tight text-emerald-950 sm:text-4xl lg:text-5xl">{c.title}</h2>
          <p className="mt-4 text-base font-semibold text-emerald-800 sm:text-lg">{c.subtitle}</p>
          <div className="mx-auto mt-5 h-1 w-20 rounded-full bg-emerald-600" />
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-5 lg:gap-8">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-800 via-emerald-700 to-emerald-900 p-7 text-white shadow-xl sm:p-10 lg:col-span-3">
            <Quote className="absolute right-6 top-6 h-16 w-16 text-white/10" />
            <Heart className="mb-4 h-8 w-8 text-emerald-200" />
            <p className="text-lg font-medium leading-relaxed text-emerald-50 sm:text-xl sm:leading-loose">{c.greeting}</p>
            <p className="mt-6 border-t border-white/20 pt-6 text-base font-bold leading-relaxed text-white sm:text-lg">{c.greetingClosing}</p>
          </div>
          <div className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-7 shadow-sm sm:p-8 lg:col-span-2">
            <h3 className="text-sm font-extrabold uppercase tracking-widest text-emerald-800">{c.adviceTitle}</h3>
            <ul className="mt-4 space-y-3">
              {c.advice.map((a, i) => (
                <li key={i} className="rounded-xl border border-emerald-100 bg-white px-4 py-3 text-[15px] font-semibold leading-relaxed text-slate-800 shadow-sm">{a}</li>
              ))}
            </ul>
          </div>
        </div>

        <h3 className="mt-14 text-center text-2xl font-extrabold text-emerald-950 sm:text-3xl">{c.believeTitle}</h3>
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {c.believePoints.map((s, i) => {
            const Icon = STEP_ICONS[i % STEP_ICONS.length];
            return (
              <div key={i} className="group relative rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:border-emerald-400 hover:shadow-lg">
                <span className="absolute right-5 top-4 text-4xl font-black text-emerald-100 group-hover:text-emerald-200">0{i + 1}</span>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow"><Icon className="h-5 w-5" /></div>
                <h4 className="mt-4 text-base font-extrabold text-emerald-950">{s.title}</h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{s.text}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-12 rounded-3xl bg-emerald-950 px-6 py-10 text-center text-white shadow-xl sm:px-12">
          <p className="mx-auto max-w-3xl text-lg font-semibold leading-relaxed text-emerald-50 sm:text-xl">{c.blessing}</p>
          <p className="mt-4 text-sm font-bold text-emerald-300">{c.signature}</p>
        </div>
      </div>
    </section>
  );
};

export default CompanyWelcomeLetterSection;
