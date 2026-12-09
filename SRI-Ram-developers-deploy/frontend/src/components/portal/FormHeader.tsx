import React from 'react';
import { ArrowLeft, CalendarDays, Hash } from 'lucide-react';
import { cn } from '@/utils/cn';
import { usePt } from './i18n';

interface FormHeaderProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  /** Defaults to today. Shown as DD/MM/YYYY. */
  date?: Date | string;
  /** Auto-generated reference number (read-only). Pass '' / undefined to show "Auto". */
  refNo?: string;
  /** Always returns to the list. */
  onBack: () => void;
  /** Usually <FormActions />. */
  actions?: React.ReactNode;
  className?: string;
}

const formatDMY = (value?: Date | string): string => {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return String(value ?? '');
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
};

const meta =
  'inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/20 bg-white/10 px-2.5 text-[11px] font-semibold text-brand-50';

/**
 * Header strip of every create / edit screen:
 * circular back button, icon, title, Date, Ref No and the four standard action buttons.
 */
export const FormHeader: React.FC<FormHeaderProps> = ({ icon, title, subtitle, date, refNo, onBack, actions, className }) => {
  const { pt } = usePt();
  const backLabel = pt('portal.common.backToList', 'Back to list');
  return (
    <div
      className={cn(
        'flex flex-col gap-4 rounded-2xl border-b-[3px] border-brand-500 bg-gradient-to-r from-brand-950 via-brand-900 to-brand-700 px-5 py-4 text-white shadow-lg sm:px-6 xl:flex-row xl:items-center xl:justify-between',
        className,
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-2.5">
        <button
          type="button"
          onClick={onBack}
          title={backLabel}
          aria-label={backLabel}
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-white/15 text-white transition-colors hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <ArrowLeft className="h-5 w-5" strokeWidth={1.8} />
        </button>
        <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-brand-400/40 bg-white/10 text-brand-400 sm:flex [&>svg]:h-6 [&>svg]:w-6">
          {icon}
        </div>
        <div className="min-w-0">
          <h1 className="break-words font-sans text-lg font-bold leading-tight text-white sm:text-xl" title={title}>
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 break-words text-xs leading-snug text-brand-100/85" title={subtitle}>
              {subtitle}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={meta}>
            <CalendarDays className="h-3.5 w-3.5 text-brand-300" aria-hidden />
            {pt('portal.common.date', 'Date')}: <span className="tabular-nums">{formatDMY(date)}</span>
          </span>
          <span className={meta}>
            <Hash className="h-3.5 w-3.5 text-brand-300" aria-hidden />
            {pt('portal.common.refNo', 'Ref No')}:{' '}
            <span className="tabular-nums">{refNo || pt('portal.common.auto', 'Auto')}</span>
          </span>
        </div>
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
};
