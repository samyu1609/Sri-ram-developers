import React, { useEffect } from 'react';
import {
  X,
  FileText,
  User,
  ShieldCheck,
  MapPin,
  DollarSign,
  Printer,
  Download,
  Building2,
  Phone,
  Mail,
  Calendar,
  CheckCircle2,
  Clock,
  ArrowLeft,
  ChevronDown,
} from 'lucide-react';
import { printRecordSheet } from './enterpriseExport';

export interface PreviewField {
  label: string;
  value: React.ReactNode;
  fullWidth?: boolean;
}

export interface PreviewSection {
  heading: string;
  icon?: React.ReactNode;
  fields: PreviewField[];
}

export interface RecordModalPreviewProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  categoryTag?: string;
  recordCode?: string;
  status?: string;
  date?: string;
  photoUrl?: string;
  photoTitle?: string;
  photoSubtitle?: string;
  sections: PreviewSection[];
  onEdit?: () => void;
  onApprove?: () => void;
  extraActions?: React.ReactNode;
}

/**
 * Official Modal Preview matching Image 1:
 * - Header bar: [FileText] {TITLE} Preview [X]
 * - Company Header Box: Logo + Address + Status badge + Date
 * - Section bars: Dark pill header [Icon] {HEADING}
 * - Passport photo box on left ("PHOTO NOT UPLOADED" or actual photo)
 * - 2-column dotted key-value details grid
 * - Bottom Action Bar: [< Preview] (Amber), [Printer Print], [Download v], etc.
 */
export const RecordModalPreview: React.FC<RecordModalPreviewProps> = ({
  isOpen,
  onClose,
  title = 'MEMBER PROFILE Preview',
  categoryTag = 'MEMBER',
  recordCode = 'SL011126',
  status = 'ACTIVE',
  date,
  photoUrl,
  photoTitle = 'MEMBER PASSPORT PHOTO',
  photoSubtitle = 'PHOTO NOT UPLOADED',
  sections,
  onEdit,
  onApprove,
  extraActions,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentDate = date || new Date().toLocaleDateString('en-GB');

  const handlePrint = () => {
    printRecordSheet({
      title,
      reportCode: recordCode,
      sections: sections.map((s) => ({
        heading: s.heading,
        fields: s.fields.map((f) => ({
          label: f.label,
          value: typeof f.value === 'string' || typeof f.value === 'number' ? String(f.value) : '-',
        })),
      })),
    });
  };

  const handleDownload = () => {
    handlePrint();
  };

  // First section usually contains basic info to accompany the photo box
  const basicSection = sections[0];
  const remainingSections = sections.slice(1);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto bg-slate-950/75 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-5xl my-auto rounded-2xl bg-white shadow-2xl border border-slate-300 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-[#0f172a] via-[#1e293b] to-[#0f172a] text-white shrink-0 border-b border-slate-700">
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold tracking-wide uppercase">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-rose-600/80 text-white flex items-center justify-center transition-colors cursor-pointer"
            title="Close Preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5 bg-white text-slate-800">
          {/* Company Official Letterhead Box (from Image 1) */}
          <div className="rounded-xl border border-slate-200 bg-gradient-to-b from-slate-50/60 to-white p-4 sm:p-5 relative shadow-xs">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-full bg-emerald-50 border-2 border-emerald-600 flex items-center justify-center shrink-0 p-1">
                  <img
                    src="/images/logo-crest.png"
                    alt="Sri Ram City Crest"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-mono font-extrabold text-[10px]">
                      AA399
                    </span>
                    <h3 className="font-serif text-base sm:text-lg font-black tracking-tight text-slate-900">
                      SRI RAM CITY HOME DEVELOPERS
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-tight">
                    No. 251, Kumaran Building, Chinna Madathupalayam, Perundurai, Erode, Tamil Nadu, PIN: 638052
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-slate-600 mt-1 font-medium">
                  </div>
                </div>
              </div>

              <div className="flex md:flex-col items-center md:items-end justify-between w-full md:w-auto gap-2 text-xs shrink-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-500 font-semibold">Status:</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[10px] font-extrabold uppercase">
                    {status}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 font-medium">
                  <strong className="text-slate-800">Date:</strong> {currentDate}
                </div>
              </div>
            </div>

            {/* Sub-Category Bar */}
            <div className="mt-3 pt-2.5 border-t border-slate-200 text-center font-bold text-xs uppercase tracking-widest text-slate-800">
              {categoryTag}
            </div>
          </div>

          {/* Section 1: BASIC INFORMATION (With Left Photo Box like Image 1) */}
          {basicSection && (
            <div className="rounded-xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="px-4 py-2 bg-[#1e293b] text-white flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                <User className="w-3.5 h-3.5 text-emerald-400" />
                <span>{basicSection.heading}</span>
              </div>

              <div className="p-4 sm:p-5 flex flex-col md:flex-row gap-5 bg-white">
                {/* Photo Box */}
                <div className="w-full md:w-44 border border-dashed border-slate-300 rounded-xl p-3 flex flex-col items-center justify-center text-center bg-slate-50/70 shrink-0">
                  {photoUrl ? (
                    <img src={photoUrl} alt="Passport" className="w-24 h-28 object-cover rounded-md mb-2 shadow-xs" />
                  ) : (
                    <div className="w-20 h-24 rounded-lg bg-slate-200/80 border border-slate-300 flex flex-col items-center justify-center text-slate-400 mb-2">
                      <User className="w-8 h-8 text-slate-400" />
                      <span className="text-[9px] uppercase tracking-wider font-bold mt-1 text-slate-500">PHOTO</span>
                    </div>
                  )}
                  <span className="text-[11px] font-bold text-slate-800 block leading-tight">{photoTitle}</span>
                  <span className="mt-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[9px] font-bold text-amber-800">
                    {photoSubtitle}
                  </span>
                </div>

                {/* 2-Column Fields Grid */}
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                  {basicSection.fields.map((f, i) => (
                    <div
                      key={i}
                      className={`flex items-baseline justify-between border-b border-slate-100 pb-1.5 ${
                        f.fullWidth ? 'sm:col-span-2' : ''
                      }`}
                    >
                      <span className="text-slate-500 font-medium w-2/5 shrink-0">{f.label}</span>
                      <span className="text-slate-400 px-1">:</span>
                      <span className="text-slate-900 font-semibold text-right flex-1 break-words">
                        {f.value ?? '-'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Remaining Sections (KYC, Address, Financials, etc.) */}
          {remainingSections.map((sec, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="px-4 py-2 bg-[#1e293b] text-white flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                {sec.icon ?? <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />}
                <span>{sec.heading}</span>
              </div>

              <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs bg-white">
                {sec.fields.map((f, i) => (
                  <div
                    key={i}
                    className={`flex items-baseline justify-between border-b border-slate-100 pb-1.5 ${
                      f.fullWidth ? 'sm:col-span-2' : ''
                    }`}
                  >
                    <span className="text-slate-500 font-medium w-2/5 shrink-0">{f.label}</span>
                    <span className="text-slate-400 px-1">:</span>
                    <span className="text-slate-900 font-semibold text-right flex-1 break-words">
                      {f.value ?? '-'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Modal Action Footer Bar (from Image 1) */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors"
          >
            Close
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {onApprove && (
              <button
                type="button"
                onClick={onApprove}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 shadow-xs"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve KYC</span>
              </button>
            )}

            {extraActions}

            {onEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-800 transition-colors"
              >
                Edit Record
              </button>
            )}

            {/* Preview Button (Amber from Image 1) */}
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-lg bg-[#eab308] hover:bg-[#ca8a04] text-slate-950 font-extrabold text-xs shadow-xs transition-colors inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>

            {/* Print Button (White with icon from Image 1) */}
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs shadow-xs transition-colors inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5 text-slate-700" />
              <span>Print</span>
            </button>

            {/* Download Button (White with icon and dropdown arrow from Image 1) */}
            <button
              type="button"
              onClick={handleDownload}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs shadow-xs transition-colors inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-slate-700" />
              <span>Download</span>
              <ChevronDown className="w-3 h-3 text-slate-500" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
