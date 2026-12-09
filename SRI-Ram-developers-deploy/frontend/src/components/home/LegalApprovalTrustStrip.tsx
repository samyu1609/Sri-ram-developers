import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, FileCheck2, ShieldCheck } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { documentsApi } from '@/services/api';

export const LegalApprovalTrustStrip: React.FC = () => {
  const { language } = useLanguage();
  const isTa = language === 'ta';
  const isHi = language === 'hi';
  const tr = (en: string, ta: string, hi: string) => (isTa ? ta : isHi ? hi : en);
  const { data: docsRes } = useQuery({
    queryKey: ['publicApprovalsTrust'],
    queryFn: () => documentsApi.getPublicApprovals(),
    retry: 0,
  });
  const docs = Array.isArray(docsRes?.data) ? docsRes.data : [];

  return (
    <section id="legal-trust-strip" aria-label={tr('Published statutory documents', 'வெளியிடப்பட்ட சட்ட ஆவணங்கள்', 'प्रकाशित वैधानिक दस्तावेज़')} className="py-10 bg-white border-b border-emerald-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#ecfdf5] border border-[#34d399]/50 text-[#1b5e20] flex items-center justify-center"><ShieldCheck className="w-5 h-5" /></span>
            <div>
              <h2 className="font-serif text-lg sm:text-xl font-extrabold text-[#042017]">{tr('Published Statutory Documents', 'வெளியிடப்பட்ட சட்ட ஆவணங்கள்', 'प्रकाशित वैधानिक दस्तावेज़')}</h2>
              <p className="text-xs text-slate-600">{tr('Only documents published and verified in the system are listed here.', 'அமைப்பில் வெளியிடப்பட்டு சரிபார்க்கப்பட்ட ஆவணங்கள் மட்டுமே இங்கே காட்டப்படும்.', 'यहाँ केवल सिस्टम में प्रकाशित और सत्यापित दस्तावेज़ दिखाए जाते हैं।')}</p>
            </div>
          </div>
          <Link to="/approvals" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#f8faf7] border border-emerald-200 text-xs font-bold text-[#1b5e20]">{tr('View documents', 'ஆவணங்களைப் பார்க்க', 'दस्तावेज़ देखें')}<ArrowRight className="w-3.5 h-3.5" /></Link>
        </div>
        {docs.length ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {docs.map((doc: any) => <article key={doc.id} className="rounded-2xl bg-[#f8faf7] border border-emerald-900/10 p-5 space-y-3">
            <FileCheck2 className="w-5 h-5 text-[#1b5e20]" />
            <h3 className="font-bold text-sm text-[#042017]">{doc.title || doc.document_type}</h3>
            {doc.approval_number && <p className="font-mono text-xs break-all">{doc.approval_number}</p>}
            <p className="text-xs text-slate-600">{tr('Verified document', 'சரிபார்க்கப்பட்ட ஆவணம்', 'सत्यापित दस्तावेज़')}</p>
          </article>)}
        </div> : <p className="rounded-2xl bg-[#f8faf7] border border-emerald-900/10 p-5 text-sm text-slate-700">{tr('No statutory documents have been published yet.', 'சட்ட ஆவணங்கள் இன்னும் வெளியிடப்படவில்லை.', 'अभी कोई वैधानिक दस्तावेज़ प्रकाशित नहीं है।')}</p>}
      </div>
    </section>
  );
};
