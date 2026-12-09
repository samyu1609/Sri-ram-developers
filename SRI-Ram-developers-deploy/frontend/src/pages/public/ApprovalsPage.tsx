import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ShieldCheck, FileText, Download, CheckCircle2, Building2,
  ExternalLink, Search, Award, HelpCircle
} from 'lucide-react';
import { documentsApi } from '@/services/api';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/context/LanguageContext';

export const ApprovalsPage: React.FC = () => {
  const { t } = useLanguage();
  const [filterType, setFilterType] = useState<string>('ALL');

  const { data: response, isLoading } = useQuery({
    queryKey: ['publicApprovals'],
    queryFn: () => documentsApi.getPublicApprovals(),
  });

  const docs = response?.data || [];
  const filtered = filterType === 'ALL' ? docs : docs.filter((d: any) => d.document_type === filterType);

  return (
    <div className="space-y-16 pb-24">
      {/* Hero Header */}
      <section className="bg-navy-gradient text-ivory-50 pt-16 pb-20 border-b border-emerald-500/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-xs font-semibold text-emerald-200 uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              Statutory Transparency & Verification Portal
            </div>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold leading-tight">
              {t('sec.approvals_title')}
            </h1>
            <p className="text-sm sm:text-base text-ivory-300 leading-relaxed">
              {t('sec.approvals_sub')} Complete public transparency with verifiable government sanctions, order numbers, and downloadable documentation.
            </p>
          </div>
        </div>
      </section>

      {/* Verification Standard Statement */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8">
        <div className="p-6 rounded-2xl bg-white border border-navy-200 shadow-luxury flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6 text-emerald-600" />
          </div>
          <div className="space-y-1">
            <h3 className="font-serif text-base sm:text-lg font-bold text-midnight">
              Zero Compromise Verification Policy
            </h3>
            <p className="text-xs sm:text-sm text-navy-600 leading-relaxed">
              This page lists documents marked public and verified in the system. Confirm the document issuer, project, validity and scope with the relevant authority before relying on any record.
            </p>
          </div>
        </div>
      </section>

      {/* Approvals Document Explorer */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-midnight">
              Sanction Orders & Certificates
            </h2>
            <p className="text-xs sm:text-sm text-navy-600 mt-1">
              Filter by statutory approval body and download official certified records.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'ALL', label: 'All Documents' },
              { id: 'RERA', label: 'TNRERA' },
              { id: 'DTCP', label: 'DTCP Approval' },
              { id: 'LOCAL_BODY', label: 'Panchayat NOC' },
              { id: 'LAYOUT_PLAN', label: 'FMB / Layout Plans' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilterType(f.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  filterType === f.id
                    ? 'bg-midnight text-emerald-300 border border-emerald-500 shadow-sm'
                    : 'bg-white text-navy-700 border border-navy-200 hover:border-emerald-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Documents Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((doc: any) => (
            <div
              key={doc.id}
              className="bg-white rounded-2xl p-6 sm:p-8 border border-navy-100 shadow-sm hover:border-emerald-300 transition-all space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-800 text-[11px] font-bold tracking-wider uppercase border border-emerald-500/30">
                    {doc.document_type}
                  </span>
                  <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Statutory Verified</span>
                  </div>
                </div>

                <h3 className="font-serif text-lg font-bold text-midnight leading-snug">
                  {doc.title}
                </h3>

                <div className="space-y-1.5 text-xs text-navy-700">
                  <div className="flex items-start justify-between py-1 border-b border-navy-50">
                    <span className="text-navy-500 font-medium">Sanction Number:</span>
                    <span className="font-mono font-bold text-midnight">{doc.approval_number}</span>
                  </div>
                  <div className="flex items-start justify-between py-1 border-b border-navy-50">
                    <span className="text-navy-500 font-medium">Issuing Authority:</span>
                    <span className="font-semibold text-right">{doc.issuing_authority}</span>
                  </div>
                  <div className="flex items-start justify-between py-1">
                    <span className="text-navy-500 font-medium">Project Coverage:</span>
                    <span className="font-semibold">{doc.project_name}</span>
                  </div>
                </div>

                {doc.description && (
                  <p className="text-xs text-navy-600 bg-navy-50/60 p-3 rounded-xl border border-navy-100 leading-relaxed">
                    {doc.description}
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-navy-100 flex items-center justify-between">
                <span className="text-[11px] text-navy-500 font-mono">
                  {(doc.file_size_bytes / 1024 / 1024).toFixed(2)} MB PDF
                </span>
                <a
                  href={doc.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-50 text-emerald-300 text-xs font-bold hover:bg-royal transition-all shadow-sm cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Inspect Document</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

