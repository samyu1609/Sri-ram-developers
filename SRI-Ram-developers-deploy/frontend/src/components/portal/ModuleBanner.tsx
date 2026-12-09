import React from 'react';
import { FileSpreadsheet, FileText, Plus, Printer, Search } from 'lucide-react';
import { cn } from '@/utils/cn';
import { usePt } from './i18n';

export interface ModuleBannerProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  searchOpen?: boolean;
  onToggleSearch?: () => void;
  onPdfReport?: () => void;
  onExcelExport?: () => void;
  onPrintReport?: () => void;
  primaryAction?: {
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
    disabled?: boolean;
  };
  extraActions?: React.ReactNode;
  className?: string;
}

/** White pill used for the PDF / Excel / Print banner buttons. */
const pill =
  'inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-white px-3 text-xs font-bold text-slate-800 shadow-sm transition-all hover:bg-slate-50 ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60';

/**
 * Title card at the top of every portal list page.
 * Always the emerald gradient: from-brand-950 via-brand-900 to-brand-700 + 3px brand-500 bottom border.
 */
export const ModuleBanner: React.FC<ModuleBannerProps> = ({
  icon,
  title,
  subtitle,
  searchOpen,
  onToggleSearch,
  onPdfReport,
  onExcelExport,
  onPrintReport,
  primaryAction,
  extraActions,
  className,
}) => {
  const { pt } = usePt();
  const searchLabel = pt('portal.common.toggleSearch', 'Toggle Quick Search & Filters');
  return (
    <div
      className={cn(
        'relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border-b-[3px] border-brand-500 bg-gradient-to-r from-brand-950 via-brand-900 to-brand-700 px-5 py-4 text-white shadow-lg sm:px-6 sm:py-5 lg:flex-row lg:items-center',
        className,
      )}
    >
      <div className="relative z-10 flex min-w-0 items-center gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-brand-400/40 bg-white/10 text-brand-400 [&>svg]:h-6 [&>svg]:w-6">
          {icon}
        </div>
        <div className="min-w-0">
          <h1 className="break-words font-sans text-lg font-bold leading-tight tracking-tight text-white sm:text-xl" title={title}>
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 text-xs leading-relaxed text-brand-100/85" title={subtitle}>
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="relative z-10 flex shrink-0 flex-wrap items-center gap-2">
        {onToggleSearch && (
          <button
            type="button"
            onClick={onToggleSearch}
            aria-pressed={searchOpen}
            title={searchLabel}
            aria-label={searchLabel}
            className={cn(
              'flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60',
              searchOpen
                ? 'border-white bg-white text-brand-900 shadow-sm'
                : 'border-white/30 bg-white/15 text-white hover:bg-white/25',
            )}
          >
            <Search className="h-4 w-4" strokeWidth={1.8} />
          </button>
        )}

        {onPdfReport && (
          <button type="button" onClick={onPdfReport} className={pill}>
            <FileText className="h-4 w-4 shrink-0 text-rose-600" strokeWidth={1.8} aria-hidden />
            <span>{pt('portal.common.pdfReport', 'PDF Report')}</span>
          </button>
        )}
        {onExcelExport && (
          <button type="button" onClick={onExcelExport} className={pill}>
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600" strokeWidth={1.8} aria-hidden />
            <span>{pt('portal.common.excelSheet', 'Excel Sheet')}</span>
          </button>
        )}
        {onPrintReport && (
          <button type="button" onClick={onPrintReport} className={pill}>
            <Printer className="h-4 w-4 shrink-0 text-slate-700" strokeWidth={1.8} aria-hidden />
            <span>{pt('portal.common.printReport', 'Print Report')}</span>
          </button>
        )}

        {extraActions}

        {primaryAction && (
          <button
            type="button"
            onClick={primaryAction.onClick}
            disabled={primaryAction.disabled}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-brand-500 px-4 text-xs font-extrabold text-white shadow-[0_4px_14px_rgba(16,185,129,0.4)] transition-all hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {primaryAction.icon ?? <Plus className="h-4 w-4 shrink-0" strokeWidth={2} />}
            <span>{primaryAction.label}</span>
          </button>
        )}
      </div>
    </div>
  );
};
