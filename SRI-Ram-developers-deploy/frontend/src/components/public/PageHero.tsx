import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

interface PageHeroProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  image?: string;
  children?: React.ReactNode;
}

/** Shared dark-green header for public sub-pages. */
export const PageHero: React.FC<PageHeroProps> = ({ eyebrow, title, subtitle, image, children }) => {
  const { t } = useLanguage();
  return (
    <section className="relative overflow-hidden bg-[#022c22] text-white">
      {image && <img src={image} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-25" />}
      <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-[#022c22] via-[#064e3b]/90 to-[#022c22]/80" />
      <div aria-hidden className="absolute inset-0 opacity-[0.06] [background-image:radial-gradient(#e9c85a_1px,transparent_1px)] [background-size:22px_22px]" />
      <div aria-hidden className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-aurum-400/10 blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-xs text-emerald-100/70">
          <Link to="/" className="hover:text-aurum-200">{t('nav.home')}</Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <span className="text-aurum-200" aria-current="page">{title}</span>
        </nav>
        <p className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em] text-aurum-300">
          <span className="h-px w-8 bg-aurum-300" aria-hidden />{eyebrow}
        </p>
        <h1 className="mt-4 max-w-3xl font-serif text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl">{title}</h1>
        {subtitle && <p className="mt-5 max-w-2xl text-base leading-7 text-emerald-50/85 sm:text-lg">{subtitle}</p>}
        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  );
};
