import React from 'react';

interface OfficialReportLetterheadProps {
  title: string;
  reportCode?: string;
}

export const OfficialReportLetterhead: React.FC<OfficialReportLetterheadProps> = ({
  title,
  reportCode = 'SRC-357',
}) => {
  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-20 h-20 p-1 rounded-xl bg-white border border-slate-300 shadow-xs flex items-center justify-center shrink-0">
            <svg viewBox="2 2 60 60" className="w-full h-full" aria-hidden="true">
              <circle cx="32" cy="32" r="28" fill="#ffffff" stroke="#0d5c3e" strokeWidth="2.5" />
              <circle cx="32" cy="32" r="22" fill="#f0fdf4" stroke="#15803d" strokeWidth="1.2" strokeDasharray="2.5 2" />
              <circle cx="32" cy="32" r="15" fill="#0d5c3e" />
              <path d="M23 36v-8l9-6 9 6v8h-4v-5h-10v5h-4z" fill="#fbbf24" />
              <rect x="29.5" y="32" width="5" height="5" fill="#ffffff" />
              <path d="M19 42c3.5 3.5 8 5 13 5s9.5-1.5 13-5" fill="none" stroke="#b45309" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <div className="min-w-0">
            <span className="inline-block rounded bg-[#e8f0fe] px-2.5 py-0.5 text-[11px] font-bold text-[#2563eb] mb-1 tracking-wide">
              {reportCode}
            </span>
            <h2 className="text-sm sm:text-[15px] font-extrabold text-black uppercase tracking-tight leading-snug">
              SRI RAM CITY HOME DEVELOPERS
            </h2>
            <p className="text-[11.5px] text-slate-600 leading-tight mt-0.5">
              Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052, Tamil Nadu, India
            </p>
          </div>
        </div>

        <div className="text-xs text-slate-600 sm:text-right whitespace-nowrap shrink-0">
          Date: <strong className="text-black">{new Date().toLocaleDateString('en-IN')}</strong>
        </div>
      </div>

      <div className="text-center border-b-2 border-black pt-3 pb-2 mb-4">
        <h3 className="text-sm sm:text-[15px] font-extrabold uppercase tracking-wide text-black">
          {title}
        </h3>
      </div>
    </div>
  );
};

interface OfficialReportFooterProps {
  currentPage?: number;
  totalPages?: number;
}

export const OfficialReportFooter: React.FC<OfficialReportFooterProps> = ({
  currentPage = 1,
  totalPages = 1,
}) => {
  return (
    <div className="pt-8 text-right text-xs font-semibold text-slate-700">
      Page {currentPage}/{totalPages}
    </div>
  );
};
