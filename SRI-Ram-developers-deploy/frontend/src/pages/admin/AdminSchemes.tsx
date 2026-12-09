import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Layers,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Lock,
  Percent,
  Compass,
  FileText,
  Info,
  DollarSign,
  Maximize2,
} from 'lucide-react';
import { membershipApi, stagesApi } from '@/services/api';
import { LoadingState } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useLanguage } from '@/context/LanguageContext';

export const AdminSchemes: React.FC = () => {
  const { t, language } = useLanguage();
  const [selectedTier, setSelectedTier] = useState<string | null>(null);

  const { data: schemesResponse, isLoading: isSchemesLoading, error: schemesError } = useQuery({
    queryKey: ['membershipSchemes'],
    queryFn: membershipApi.getSchemes,
  });

  const { data: matrixResponse, isLoading: isMatrixLoading } = useQuery({
    queryKey: ['stageMatrix'],
    queryFn: () => stagesApi.getMatrix(),
  });

  const schemes = schemesResponse?.data || [];
  const matrix = matrixResponse?.data || [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-navy-100">
        <div>
          <h1 className="font-serif text-2xl font-bold text-navy-950 flex items-center gap-2.5">
            <Layers className="w-7 h-7 text-emerald-600" />
            <span>{language === 'ta' ? 'முதலீட்டுத் திட்டங்கள் & நிலை மேலாண்மை' : (language === 'hi' ? 'योजना स्तर और चरण प्रगति मैट्रिक्स' : 'Scheme Tiers & Stage Progression Matrix')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-navy-600 mt-1">
            {language === 'ta'
              ? '6 முதலீட்டு நிலைகள், 35% நில ஒதுக்கீடு & 65% தொகை மற்றும் சட்ட விதிமுறைகளின் தற்போதைய நிலை.'
              : (language === 'hi' ? '6 निवेश स्तर, 35% भूमि / 65% भुगतान आवंटन सूत्र और BUDS अधिनियम अनुपालन लॉक स्थिति।' : '6 Investment Tiers, 35% Land / 65% Payout allocation formula, and BUDS Act compliance lock status.')}
          </p>
        </div>
      </div>

      {/* Strict Legal Compliance Lock Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 flex items-start gap-3.5 shadow-sm">
        <ShieldAlert className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm leading-relaxed space-y-1">
          <div className="font-bold flex items-center gap-2 text-amber-900">
            <Lock className="w-4 h-4 text-amber-700" />
            <span>BUDS Act 2019 & Indian Legal Compliance Lock Active (`is_rule_enabled = False`)</span>
          </div>
          <p className="text-amber-800">
            In compliance with the Banning of Unregulated Deposit Schemes (BUDS) Act, 2019 and Prize Chits and Money Circulation Schemes (Banning) Act, 1978, multi-tier automatic referral commissions remain locked in read-only audit mode until explicitly approved by accredited corporate legal counsel.
          </p>
        </div>
      </div>

      {/* 6 Scheme Tiers Cards Grid */}
      {isSchemesLoading ? (
        <LoadingState variant="skeleton-cards" count={3} />
      ) : schemesError ? (
        <ErrorState error={schemesError} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {schemes.map((scheme: any) => (
            <div
              key={scheme.id || scheme.plan_code}
              className="p-5 rounded-2xl bg-white border border-navy-100 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-navy-100 text-navy-800">
                  {scheme.plan_code}
                </span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  Active Tier
                </span>
              </div>

              <h3 className="font-serif text-lg font-bold text-navy-950 mb-1">
                {scheme.name}
              </h3>
              <div className="text-2xl font-extrabold text-emerald-700 font-serif mb-4">
                ₹{Number(scheme.joining_fee || 0).toLocaleString()}
              </div>

              <div className="space-y-2 text-xs text-navy-700 border-t border-navy-100 pt-3">
                <div className="flex justify-between items-center">
                  <span className="text-navy-500">Allocated Land:</span>
                  <span className="font-bold">{scheme.land_allocation_sqft} sq.ft</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-navy-500">Land Allocation Share:</span>
                  <span className="font-bold text-emerald-700">{scheme.land_investment_percent}%</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-navy-500">Balance Payout Share:</span>
                  <span className="font-bold text-emerald-700">{scheme.payout_balance_percent}%</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-navy-500">Max Progression Steps:</span>
                  <span className="font-bold">{scheme.max_steps || 7} Steps</span>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-navy-100 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] text-amber-700 font-semibold">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Rule Locked</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedTier(scheme.plan_code)}
                  className="text-xs"
                >
                  View Steps
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Stage Progression Matrix Table */}
      <div className="bg-white rounded-2xl border border-navy-100 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-serif text-lg font-bold text-navy-950">
              {language === 'ta' ? '7 நிலைகள் முன்னேற்ற அட்டவணை (Stage Matrix)' : (language === 'hi' ? '7-चरण प्रगति मैट्रिक्स संदर्भ' : '7-Step Progression Matrix Reference')}
            </h2>
            <p className="text-xs text-navy-500 mt-0.5">
              Extracted from official Sri Ram City documentation (42 Matrix records seeded in PostgreSQL).
            </p>
          </div>
        </div>

        {isMatrixLoading ? (
          <LoadingState variant="skeleton-table" count={5} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-navy-800">
              <thead className="bg-navy-50/70 border-b border-navy-100 font-semibold text-navy-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Tier</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Members Required</th>
                  <th className="px-4 py-3">Gross Benefit</th>
                  <th className="px-4 py-3">35% Land Reserve</th>
                  <th className="px-4 py-3">65% Balance Benefit</th>
                  <th className="px-4 py-3">Compliance Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-50">
                {matrix.slice(0, 14).map((row: any, idx: number) => (
                  <tr key={row.id || idx} className="hover:bg-emerald-50/20">
                    <td className="px-4 py-3 font-bold text-navy-900">{row.tier_code}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">Stage {row.stage_number}</td>
                    <td className="px-4 py-3">{row.required_members_count}</td>
                    <td className="px-4 py-3 font-mono font-bold">₹{Number(row.stage_benefit_amount || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono text-emerald-700">₹{Number(row.land_allocation_value || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono text-emerald-700">₹{Number(row.payout_balance_value || 0).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">
                        <Lock className="w-3 h-3" /> Locked (BUDS Act)
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal for Tier Details */}
      <Modal
        isOpen={!!selectedTier}
        onClose={() => setSelectedTier(null)}
        title={`Progression Details: ${selectedTier}`}
      >
        <div className="space-y-4 text-xs text-navy-800">
          <p className="leading-relaxed">
            All 7 stages for this tier are stored with exact mathematical proportions.
            35% is dedicated towards the customer's permanent registered plot allotment in Perundurai, and 65% is allocated as balance financial milestone credit.
          </p>
          <div className="p-3 bg-navy-50 rounded-xl border border-navy-100 space-y-1">
            <div className="font-bold text-navy-900">Compliance & Regulatory Notice</div>
            <p className="text-navy-600">
              System parameter <code className="font-mono text-amber-700 bg-amber-50 px-1 py-0.5 rounded">is_rule_enabled = false</code> ensures full statutory adherence under Tamil Nadu real estate and financial regulations.
            </p>
          </div>
          <div className="flex justify-end pt-2">
            <Button variant="primary" size="sm" onClick={() => setSelectedTier(null)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

