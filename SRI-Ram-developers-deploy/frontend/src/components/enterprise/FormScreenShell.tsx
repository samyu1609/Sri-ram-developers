import React from 'react';
import { ArrowLeft, RotateCcw, Save } from 'lucide-react';

interface FormScreenShellProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  submitLabel?: string;
  isSubmitting?: boolean;
  readOnly?: boolean;
  onBack: () => void;
  onReset?: () => void;
  onSubmit?: (e: React.FormEvent) => void;
  headerActions?: React.ReactNode;
  footerNote?: string;
  children: React.ReactNode;
}

export const FormScreenShell: React.FC<FormScreenShellProps> = ({
  icon,
  title,
  subtitle,
  submitLabel = 'Save Record',
  isSubmitting = false,
  readOnly = false,
  onBack,
  onReset,
  onSubmit,
  headerActions,
  footerNote = 'All submissions are logged in the Corporate Audit Trail with statutory verification checks.',
  children,
}) => {
  const body = (
    <div className="space-y-6 page-transition">
      {/* Top emerald header banner (Phase 3 replaces this shell with portal FormHeader + FormActions) */}
      <div className="rounded-2xl bg-gradient-to-r from-brand-950 via-brand-900 to-brand-700 border-b-[3px] border-brand-500 px-5 py-4 sm:px-6 sm:py-5 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
            title="Back to List"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="w-11 h-11 rounded-xl bg-white/10 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0 hidden sm:flex">
            {icon}
          </div>

          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white truncate">{title}</h1>
            <p className="text-xs text-emerald-100/85 mt-0.5 truncate">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold cursor-pointer transition-all"
          >
            Back to List
          </button>

          {headerActions}

          {!readOnly && onReset && (
            <button
              type="button"
              onClick={onReset}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold shadow-sm inline-flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-600" />
              <span>Reset</span>
            </button>
          )}

          {!readOnly && onSubmit && (
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-brand-500 to-brand-500 hover:brightness-105 text-white text-xs font-extrabold shadow-md inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-all"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Saving...' : submitLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div>{children}</div>

      {/* Bottom Sticky Action Footer */}
      {!readOnly && onSubmit && (
        <div className="bg-white rounded-2xl border border-slate-200 px-6 py-4 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-600">{footerNote}</p>
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-brand-500 to-brand-500 hover:brightness-105 text-white text-xs font-extrabold shadow-md inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-all"
            >
              <Save className="w-4 h-4 text-white" />
              <span>{isSubmitting ? 'Saving...' : submitLabel}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );

  if (onSubmit && !readOnly) {
    return <form onSubmit={onSubmit}>{body}</form>;
  }
  return body;
};
