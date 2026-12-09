import React from 'react';
import { ArrowLeft, Building2, Printer, ShieldCheck } from 'lucide-react';
import { printRecordSheet, RecordSection } from './enterpriseExport';
import { EditButton } from '../common/ActionButtons';

interface RecordPdfPreviewProps {
  title: string;
  subtitle?: string;
  reportCode: string;
  sections: RecordSection[];
  onBack: () => void;
  /** When provided an Edit button is shown; it should open the create/edit page. */
  onEdit?: () => void;
  /** Extra buttons (e.g. Approve KYC) shown beside Edit. */
  extraActions?: React.ReactNode;
  /** Optional content (e.g. a notes box) shown in the action bar under the PDF paper. */
  footerContent?: React.ReactNode;
  /** Buttons (e.g. Approve / Reject) shown in the action bar under the PDF paper. */
  footerActions?: React.ReactNode;
}

/**
 * Full-page "PDF file" style preview of ONE record (A4 paper look).
 * Opened by the global View button in every module page.
 */
export const RecordPdfPreview: React.FC<RecordPdfPreviewProps> = ({
  title,
  subtitle,
  reportCode,
  sections,
  onBack,
  onEdit,
  extraActions,
  footerContent,
  footerActions,
}) => (
  <div className="space-y-6 page-transition">
    {/* Banner */}
    <div className="rounded-2xl px-5 py-4 sm:px-6 sm:py-5 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-brand-950 via-brand-900 to-brand-700 border-b-[3px] border-brand-500 text-white">
      <div className="flex items-center gap-3.5 min-w-0">
        <button
          type="button"
          onClick={onBack}
          className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
          title="Back to list"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white truncate">{title}</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-emerald-400/40 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              PDF Preview
            </span>
          </div>
          {subtitle && <p className="text-xs text-emerald-100/85 mt-0.5 truncate">{subtitle}</p>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {extraActions}
        {onEdit && <EditButton label="Edit" solid onClick={onEdit} title="Edit this record" className="px-4 py-2.5" />}
        <button
          type="button"
          onClick={() => printRecordSheet({ title, reportCode, sections })}
          className="px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-brand-800 text-xs font-extrabold shadow-md inline-flex items-center gap-2 cursor-pointer transition-all"
        >
          <Printer className="w-4 h-4 text-rose-600" />
          <span>Print / Save as PDF</span>
        </button>
      </div>
    </div>

    {/* A4 paper */}
    <div className="bg-slate-200/70 rounded-2xl p-3 sm:p-6">
      <div className="mx-auto w-full max-w-[860px] bg-white shadow-elevated border border-slate-300 p-6 sm:p-10 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-2 border-brand-800 pb-5">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-serif text-lg sm:text-xl font-extrabold text-brand-800">
                SRI RAM CITY HOME DEVELOPERS
              </h2>
              <p className="text-xs text-slate-600">
                Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052 • +91 97916 66137
              </p>
            </div>
          </div>
          <div className="text-xs text-slate-600 md:text-right space-y-0.5 shrink-0">
            <div>
              <strong className="text-slate-900">Ref:</strong> {reportCode}
            </div>
            <div>
              <strong className="text-slate-900">Generated:</strong> {new Date().toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        <h2 className="font-serif text-base sm:text-lg font-extrabold text-brand-800 uppercase tracking-wide">
          {title}
        </h2>

        {sections.map((section) => (
          <div key={section.heading} className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-2 bg-brand-50 border-l-4 border-brand-500 text-[11px] font-extrabold uppercase tracking-wider text-brand-800">
              {section.heading}
            </div>
            <dl className="divide-y divide-slate-200">
              {section.fields.map((f) => (
                <div key={f.label} className="grid grid-cols-1 sm:grid-cols-[32%_1fr] text-xs">
                  <dt className="px-4 py-2.5 bg-slate-50 font-semibold text-slate-600">{f.label}</dt>
                  <dd className="px-4 py-2.5 font-semibold text-slate-900 break-words">
                    {f.value === null || f.value === undefined || f.value === '' ? '-' : f.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}

        <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-brand-800" />
            <span>Official Record Sheet • Sri Ram City Home Developers</span>
          </div>
          <div className="font-mono text-[11px] text-slate-600">Authorized Signatory: _______________________</div>
        </div>
      </div>
    </div>

    {(footerContent || footerActions) && (
      <div className="sticky bottom-3 z-10 mx-auto w-full max-w-[860px] rounded-2xl bg-white border border-slate-300 shadow-elevated p-4 space-y-3">
        {footerContent}
        {footerActions && <div className="flex flex-wrap items-center justify-end gap-2.5">{footerActions}</div>}
      </div>
    )}
  </div>
);
