import React from 'react';
import {
  ArrowLeft,
  Building2,
  FileSpreadsheet,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { exportRowsToExcel, printCorporateReport } from './enterpriseExport';

interface FullScreenReportPreviewProps {
  title: string;
  subtitle?: string;
  reportCode: string;
  filtersSummary?: string;
  kpis?: Array<{ label: string; value: string | number; accentClass?: string }>;
  headers: string[];
  rows: Array<Array<string | number>>;
  excelPrefix: string;
  onBack: () => void;
}

export const FullScreenReportPreview: React.FC<FullScreenReportPreviewProps> = ({
  title,
  subtitle,
  reportCode,
  filtersSummary,
  kpis = [],
  headers,
  rows,
  excelPrefix,
  onBack,
}) => {
  return (
    <div className="space-y-6 page-transition">
      <div className="rounded-2xl px-5 py-4 sm:px-6 sm:py-5 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-brand-950 via-brand-900 to-brand-700 border-b-[3px] border-brand-500 text-white">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
            title="Back to Module"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">{title}</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-emerald-400/40 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                A4 Landscape Report
              </span>
            </div>
            <p className="text-xs text-emerald-100/90 mt-0.5 truncate">
              {subtitle || `${rows.length} audited record(s)${filtersSummary ? ` • ${filtersSummary}` : ''}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportRowsToExcel(headers, rows, excelPrefix)}
            className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold shadow-sm inline-flex items-center gap-2 cursor-pointer transition-all"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Excel Sheet</span>
          </button>

          <button
            type="button"
            onClick={() =>
              printCorporateReport({
                title,
                filtersSummary,
                kpis: kpis.map((k) => ({ label: k.label, value: k.value })),
                headers,
                rows,
              })
            }
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-brand-500 to-[#059669] hover:brightness-105 text-white text-xs font-extrabold shadow-md inline-flex items-center gap-2 cursor-pointer transition-all"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>

      {/* Corporate A4 Letterhead Paper Preview */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 lg:p-10 space-y-6">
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

          <div className="text-xs text-slate-600 md:text-right space-y-0.5">
            <div>
              <strong className="text-slate-900">Report Code:</strong> {reportCode}
            </div>
            <div>
              <strong className="text-slate-900">Generated:</strong> {new Date().toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {kpis.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {kpis.map((item) => (
              <div
                key={item.label}
                className={`rounded-xl border border-slate-200 border-l-4 ${item.accentClass || 'border-l-brand-800'} bg-slate-50/70 p-3`}
              >
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-600 truncate">
                  {item.label}
                </div>
                <div className="text-lg font-extrabold text-slate-950 mt-0.5 truncate">{item.value}</div>
              </div>
            ))}
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gradient-to-r from-brand-50 via-page to-brand-50 border-y-2 border-brand-800/25 text-brand-800 uppercase text-[10.5px] font-extrabold tracking-wider">
                <th className="p-3 text-center w-10 text-brand-800">#</th>
                {headers.map((h) => (
                  <th key={h} className="p-3 whitespace-nowrap text-brand-800">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map((row, idx) => (
                <tr key={idx} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                  <td className="p-3 text-center font-mono text-slate-600">{idx + 1}</td>
                  {row.map((cell, ci) => (
                    <td key={ci} className="p-3 text-slate-800 font-medium">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={headers.length + 1} className="p-8 text-center text-slate-500">
                    No records match the current filter selection.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-brand-800" />
            <span>Verified Corporate Statement • Sri Ram City Perundurai Launch Portal</span>
          </div>
          <div className="font-mono text-[11px] text-slate-600">
            Authorized Officer Signatory: _______________________
          </div>
        </div>
      </div>
    </div>
  );
};
