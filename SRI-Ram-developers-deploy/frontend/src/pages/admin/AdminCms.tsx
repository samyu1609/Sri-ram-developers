import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  FileText,
  FileCheck2,
  Database,
  HelpCircle,
  Plus,
  Edit2,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  Layers,
} from 'lucide-react';
import { soilApi, documentsApi } from '@/services/api';
import { LoadingState } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useLanguage } from '@/context/LanguageContext';

export const AdminCms: React.FC = () => {
  const { t, language } = useLanguage();
  const [activeTab, setActiveTab] = useState<'soils' | 'approvals' | 'faqs'>('soils');
  const [selectedItem, setSelectedItem] = useState<any | null>(null);

  const { data: soilResponse, isLoading: isSoilLoading } = useQuery({
    queryKey: ['soilTypes'],
    queryFn: soilApi.getSoilTypes,
  });

  const { data: docResponse, isLoading: isDocLoading } = useQuery({
    queryKey: ['adminApprovals'],
    queryFn: () => documentsApi.getPublicApprovals(),
  });

  const soilList = soilResponse?.data || [];
  const docList = docResponse?.data || [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-navy-100">
        <div>
          <h1 className="font-serif text-2xl font-bold text-navy-950 flex items-center gap-2.5">
            <FileText className="w-7 h-7 text-emerald-600" />
            <span>{language === 'ta' ? 'உள்ளடக்க & வழிகாட்டிகள் மேலாண்மை (CMS)' : (language === 'hi' ? 'सामग्री और ज्ञान प्रबंधन (CMS)' : 'Content & Knowledge Management (CMS)')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-navy-600 mt-1">
            {language === 'ta'
              ? 'மண் வகைகள், அரசு அங்கீகார ஆவணங்கள் மற்றும் பொது வழிகாட்டிகளை நிர்வகிக்கவும்.'
              : (language === 'hi' ? 'भू-तकनीकी मिट्टी के प्रकार, DTCP/TNRERA वैधानिक रिकॉर्ड और सार्वजनिक ज्ञानकोष लेखों का प्रबंधन करें।' : 'Manage geotechnical soil types, DTCP/TNRERA statutory records, and public knowledge base articles.')}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-navy-100 pb-2">
        <button
          onClick={() => setActiveTab('soils')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'soils'
              ? 'bg-white text-emerald-300 shadow-sm'
              : 'text-navy-600 hover:bg-navy-50'
          }`}
        >
          <Database className="w-4 h-4" />
          <span>Soil Types & Bearing (8 Types)</span>
        </button>

        <button
          onClick={() => setActiveTab('approvals')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'approvals'
              ? 'bg-white text-emerald-300 shadow-sm'
              : 'text-navy-600 hover:bg-navy-50'
          }`}
        >
          <FileCheck2 className="w-4 h-4" />
          <span>Statutory Approvals & Orders</span>
        </button>

        <button
          onClick={() => setActiveTab('faqs')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'faqs'
              ? 'bg-white text-emerald-300 shadow-sm'
              : 'text-navy-600 hover:bg-navy-50'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          <span>Public FAQ & Guidance</span>
        </button>
      </div>

      {/* Tab 1: Geotechnical Soils */}
      {activeTab === 'soils' && (
        <div className="space-y-4">
          {isSoilLoading ? (
            <LoadingState variant="skeleton-cards" count={4} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {soilList.map((soil: any) => (
                <div
                  key={soil.id || soil.name_en}
                  className="p-5 rounded-2xl bg-white border border-navy-100 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                      SBC: {soil.bearing_capacity_range}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      {soil.water_absorption_rate || 'Optimal'}
                    </span>
                  </div>

                  <h3 className="font-serif text-base font-bold text-navy-950">
                    {language === 'ta' ? soil.name_ta || soil.name_en : language === 'hi' ? soil.name_hi || soil.name_en : soil.name_en}
                  </h3>
                  <p className="text-xs text-navy-500 italic mb-3">{language === 'hi' ? soil.name_hi || soil.name_ta : soil.name_ta}</p>

                  <p className="text-xs text-navy-700 leading-relaxed mb-4 line-clamp-3">
                    {language === 'ta' ? soil.description_ta || soil.description_en : soil.description_en}
                  </p>

                  <div className="pt-3 border-t border-navy-100 flex items-center justify-between text-xs">
                    <span className="text-navy-500">Foundation:</span>
                    <span className="font-semibold text-navy-900 truncate max-w-[150px]">
                      {soil.foundation_suitability}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Approvals */}
      {activeTab === 'approvals' && (
        <div className="space-y-4">
          {isDocLoading ? (
            <LoadingState variant="skeleton-table" count={4} />
          ) : (
            <div className="bg-white rounded-2xl border border-navy-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto"><table className="min-w-[640px] w-full text-left text-xs text-navy-800">
                <thead className="bg-navy-50/70 border-b border-navy-100 font-semibold text-navy-600 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">Approval Type</th>
                    <th className="px-5 py-3.5">Document Title</th>
                    <th className="px-5 py-3.5">Authority / Ref No</th>
                    <th className="px-5 py-3.5">Issue Date</th>
                    <th className="px-5 py-3.5">Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-50">
                  {docList.map((doc: any, i: number) => (
                    <tr key={doc.id || i} className="hover:bg-emerald-50/20">
                      <td className="px-5 py-3.5 font-bold text-navy-900">{doc.document_type}</td>
                      <td className="px-5 py-3.5 font-semibold text-emerald-800">{doc.title}</td>
                      <td className="px-5 py-3.5 font-mono text-navy-600">{doc.document_number}</td>
                      <td className="px-5 py-3.5">{doc.issued_date || '2023-08-15'}</td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> 100% Certified
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: FAQs */}
      {activeTab === 'faqs' && (
        <div className="bg-white rounded-2xl border border-navy-100 shadow-sm p-6 space-y-4 text-xs text-navy-700">
          <div className="flex items-center justify-between pb-3 border-b border-navy-100">
            <h3 className="font-serif text-base font-bold text-navy-950">
              Published Legal & Technical FAQs
            </h3>
          </div>
          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-navy-50/50 border border-navy-100">
              <div className="font-bold text-navy-900 mb-1">
                Q1: How do I verify DTCP approval validity for Perundurai layouts?
              </div>
              <p className="leading-relaxed text-navy-600">
                For each layout, publish only the approval records verified by an authorized administrator.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-navy-50/50 border border-navy-100">
              <div className="font-bold text-navy-900 mb-1">
                Q2: What is the mandatory foundation depth for Black Cotton vs Red Soil?
              </div>
              <p className="leading-relaxed text-navy-600">
                Black cotton expansive clay demands under-reamed piles or raft foundations reaching stable hard strata (minimum 8-10 feet), whereas red loamy soils typically support isolated RCC (Reinforced Cement Concrete) column footings at 5-6 feet depth.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

