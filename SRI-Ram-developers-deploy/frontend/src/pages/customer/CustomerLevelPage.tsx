import React, { useEffect, useState } from 'react';
import { Award, Layers, IndianRupee, Compass } from 'lucide-react';
import { ReferralCommissionPreview } from '../../components/commission/ReferralCommissionPreview';
import { useAuth } from '../../context/AuthContext';
import { resolveSignedInCustomer } from '../../utils/customerPortal';
import { MAX_BINARY_LEVEL, teamService } from '../../services/teamService';
import { calculateReferralCommission, JOINING_FEE } from '../../services/referralCommission';
import { Customer } from '../../types';
import { formatINR } from '../../utils/formatters';
import {
  ModuleBanner,
  KpiGrid,
  KpiItem,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '../../components/enterprise';

export const CustomerLevelPage: React.FC = () => {
  const { user } = useAuth();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [remainingReferralLevels, setRemainingReferralLevels] = useState(MAX_BINARY_LEVEL);
  const [referralDepth, setReferralDepth] = useState<number | null>(null);
  const [reportMode, setReportMode] = useState(false);

  useEffect(() => {
    resolveSignedInCustomer(user).then((matched) => {
      setCustomer(matched);

      if (matched) {
        teamService.getMemberBinaryLevel(matched.id).then((binaryLevel) => {
          if (binaryLevel === null) {
            setReferralDepth(null);
            setRemainingReferralLevels(0);
            return;
          }
          const depth = Math.max(0, binaryLevel - 1);
          setReferralDepth(depth);
          setRemainingReferralLevels(Math.max(0, MAX_BINARY_LEVEL - depth));
        });
      } else {
        setReferralDepth(null);
        setRemainingReferralLevels(0);
      }
    });
  }, [user]);

  const projection = calculateReferralCommission(remainingReferralLevels);

  const kpiItems: KpiItem[] = [
    {
      id: 'plan',
      label: 'Member Joining Plan',
      value: formatINR(JOINING_FEE),
      sub: customer?.id || 'Standard tier',
      icon: IndianRupee,
      borderL: 'border-l-brand-500',
      iconWrap: 'bg-emerald-50 text-emerald-600',
    },
    {
      id: 'pos',
      label: 'Displayed Tree Position',
      value:
        referralDepth === null
          ? 'Not in Tree'
          : referralDepth === 0
          ? 'Join / Root'
          : `Level ${referralDepth}`,
      sub: customer?.name || 'Member',
      icon: Compass,
      borderL: 'border-l-brand-800',
      iconWrap: 'bg-emerald-50 text-brand-800',
    },
    {
      id: 'rem',
      label: 'Available Downline Tiers',
      value: `${remainingReferralLevels} Levels`,
      sub: 'Eligible progression depth',
      icon: Layers,
      borderL: 'border-l-emerald-600',
      iconWrap: 'bg-emerald-50 text-emerald-700',
    },
  ];

  const reportHeaders = ['Level', 'Members', 'Rate / Head', 'Gross (INR)', 'Land 35% (INR)', 'Cash 65% (INR)'];
  const reportRows: Array<Array<string | number>> = projection.levels.map((r) => [
    `Level ${r.level}`,
    r.memberCount,
    r.commissionPerMember,
    r.grossCommission,
    r.landReserve,
    r.cashPayout,
  ]);

  const handlePrint = () => {
    printCorporateReport({
      title: `My Referral Levels Plan — ${customer?.name || 'Member'}`,
      subtitle: `${remainingReferralLevels} referral levels remaining below position`,
      kpis: kpiItems.map((k) => ({ label: k.label, value: k.value })),
      headers: reportHeaders,
      rows: reportRows,
    });
  };

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title={`Personal Referral Levels Projection — ${customer?.name || 'Member'}`}
        subtitle={`Member ID: ${customer?.id || ''} · ${remainingReferralLevels} Active Referral Levels`}
        reportCode={`MEM-LVL-${customer?.id || 'PLAN'}`}
        kpis={kpiItems.map((k) => ({ label: k.label, value: k.value }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="SriRamCity_My_Level_Plan"
        onBack={() => setReportMode(false)}
      />
    );
  }

  return (
    <div className="space-y-6 page-transition">
      <ModuleBanner
        icon={<Award className="w-6 h-6" />}
        title="My Referral Levels & Commission Plan"
        subtitle="Your joining account is the root of your own branch; referral levels begin with your first two members."
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => exportRowsToExcel(reportHeaders, reportRows, 'SriRamCity_My_Level_Plan')}
        onPrintReport={handlePrint}
      />

      <KpiGrid items={kpiItems} />

      <ReferralCommissionPreview
        referralLevels={remainingReferralLevels}
        memberName={customer?.name}
      />
    </div>
  );
};
