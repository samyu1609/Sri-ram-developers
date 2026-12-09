import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { CrestMark, LionMark } from '@/components/common/BrandLogos';
import { LanguageSwitcher } from '../../components/common/LanguageSwitcher';
import { useLanguage } from '../../context/LanguageContext';

interface Props {
  title: string;
  subtitle?: string;
  backTo?: { to: string; label: string };
  children: React.ReactNode;
}

/** Single-column card used by the forgot / reset password pages. */
export const AuthCardShell: React.FC<Props> = ({ title, subtitle, backTo, children }) => {
  const { language } = useLanguage();
  return (
    <main className={`flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-emerald-100 p-4 sm:p-8 ${language === 'ta' ? 'font-tamil' : ''}`}>
      <section className="w-full max-w-md rounded-3xl border border-emerald-100 bg-white p-6 shadow-[0_25px_60px_-15px_rgba(6,95,70,0.3)] sm:p-9">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2"><CrestMark size="md" className="h-9 w-auto" /><LionMark size="md" className="h-9 w-auto" /></div>
          <LanguageSwitcher variant="light" />
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-emerald-700"><ShieldCheck className="h-4 w-4" />Secure access</div>
        <h1 className="mt-1 text-2xl font-extrabold text-emerald-950">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
        <div className="mt-6 space-y-4">{children}</div>
        {backTo && (
          <div className="mt-6 border-t border-emerald-50 pt-4">
            <Link to={backTo.to} className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 underline underline-offset-2 hover:text-emerald-900"><ArrowLeft className="h-3.5 w-3.5" />{backTo.label}</Link>
          </div>
        )}
      </section>
    </main>
  );
};
