import React, { useState } from 'react';
import { Award, Layers, Users, MapPin, Wallet, ShieldAlert } from 'lucide-react';
import {
  PageShell,
  ModuleBanner,
  KpiGrid,
  DataTable,
  DataColumn,
  usePt,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '@/components/enterprise';
import { ReferralCommissionPreview } from '@/components/commission/ReferralCommissionPreview';
import {
  calculateReferralCommission,
  REFERRAL_LEVEL_LIMIT,
  JOINING_FEE,
} from '@/services/referralCommission';
import { formatINR, formatNumber } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';

export const LevelsPage: React.FC = () => {
  const { pt } = usePt();
  const toast = useToast();
  const [reportMode, setReportMode] = useState(false);
  const projection = calculateReferralCommission(REFERRAL_LEVEL_LIMIT);

  const reportHeaders = [
    'Level Tier',
    'Binary Capacity',
    'Rate Per Member (INR)',
    'Gross Commission (INR)',
    'Land Reserve 35% (INR)',
    'Cash Payout 65% (INR)',
    'Downline Joining Volume (INR)',
  ];

  const reportRows: Array<Array<string | number>> = projection.levels.map((row) => [
    `Level ${row.level}`,
    row.memberCount,
    row.commissionPerMember,
    row.grossCommission,
    row.landReserve,
    row.cashPayout,
    row.memberCount * JOINING_FEE,
  ]);

  const kpiItems = [
    {
      id: 'levels',
      label: pt('portal.levels.kpi.tiers', 'Referral Levels'),
      value: `${REFERRAL_LEVEL_LIMIT} Tiers`,
      sub: 'Below joining root',
      icon: Layers,
      accent: 'brand' as const,
    },
    {
      id: 'members',
      label: pt('portal.levels.kpi.slots', 'Full Downline Slots'),
      value: formatNumber(projection.totalMembers),
      sub: '2 + 4 + 8 + 16 + 32 + 64 + 128',
      icon: Users,
      accent: 'slate' as const,
    },
    {
      id: 'land',
      label: pt('portal.levels.kpi.land', 'Land Reserve (35%)'),
      value: formatINR(projection.landReserve),
      sub: 'Applies from Level 3+',
      icon: MapPin,
      accent: 'amber' as const,
    },
    {
      id: 'cash',
      label: pt('portal.levels.kpi.cash', 'Net Cash Entitlement'),
      value: formatINR(projection.cashPayout),
      sub: 'Before statutory TDS',
      icon: Wallet,
      accent: 'teal' as const,
    },
  ];

  const columns: DataColumn<typeof projection.levels[number]>[] = [
    {
      key: 'level',
      header: pt('portal.levels.th.tier', 'Tier Level'),
      render: (row) => (
        <div className="font-bold text-slate-900">
          Level {row.level}
          <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
            {row.level <= 2 ? '100% Cash' : '35/65 Split'}
          </span>
        </div>
      ),
    },
    {
      key: 'memberCount',
      header: pt('portal.levels.th.slots', 'Matrix Slots'),
      align: 'right',
      render: (row) => <span className="font-semibold text-slate-700">{formatNumber(row.memberCount)}</span>,
    },
    {
      key: 'commissionPerMember',
      header: pt('portal.levels.th.rate', 'Rate / Head'),
      align: 'right',
      render: (row) => <span className="font-semibold text-slate-800">{formatINR(row.commissionPerMember)}</span>,
    },
    {
      key: 'grossCommission',
      header: pt('portal.levels.th.gross', 'Gross Commission'),
      align: 'right',
      render: (row) => <span className="font-bold text-slate-900">{formatINR(row.grossCommission)}</span>,
    },
    {
      key: 'landReserve',
      header: pt('portal.levels.th.land', 'Land Reserve (35%)'),
      align: 'right',
      render: (row) => (
        <span className="font-bold text-amber-800">{row.landReserve ? formatINR(row.landReserve) : '—'}</span>
      ),
    },
    {
      key: 'cashPayout',
      header: pt('portal.levels.th.cash', 'Net Cash (65%)'),
      align: 'right',
      render: (row) => <span className="font-bold text-brand-800">{formatINR(row.cashPayout)}</span>,
    },
    {
      key: 'volume',
      header: pt('portal.levels.th.volume', 'Downline Volume'),
      align: 'right',
      render: (row) => (
        <span className="font-medium text-slate-600">{formatINR(row.memberCount * JOINING_FEE)}</span>
      ),
    },
  ];

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title="Seven-Level Referral Compensation & Land Allocation Plan"
        subtitle="Sri Ram City Home Developers — Standard 1:2 Matrix Slab Schedule"
        reportCode={`LVL-PLAN-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        filtersSummary="1:2 Binary Tree · ₹10,000 Customer Joining Plan · Illustrative Only"
        kpis={kpiItems.map((k) => ({ label: k.label, value: k.value }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="SriRamCity_Referral_Levels"
        onBack={() => setReportMode(false)}
      />
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<Award className="w-5 h-5" />}
        title={pt('portal.levels.title', 'Referral Levels & Land Split Plan')}
        subtitle={pt('portal.levels.subtitle', 'Standard seven-level 1:2 progression rules showing commission slabs, 35% residential land reserve, and 65% cash split.')}
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => {
          exportRowsToExcel(reportHeaders, reportRows, 'SriRamCity_Referral_Levels');
          toast.success('Exported referral level schedule');
        }}
        onPrintReport={() =>
          printCorporateReport({
            title: 'Seven-Level Referral Plan & Split Schedule',
            subtitle: `Base Plan: ${formatINR(JOINING_FEE)} Joining Fee · Levels 1–2 @ ₹750 · Levels 3–7 @ ₹500 (35% Land / 65% Cash)`,
            filtersSummary: 'Illustrative policy schedule (Automated payouts disabled pending legal review)',
            kpis: kpiItems.map((k) => ({ label: k.label, value: k.value })),
            headers: reportHeaders,
            rows: reportRows,
          })
        }
      />

      <KpiGrid items={kpiItems} />

      <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-3 text-xs text-amber-950">
        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Compliance Governance Note:</span> The joining member is the matrix root and is excluded from upline counts. Levels 1–2 accrue ₹750/member in cash; Levels 3–7 accrue ₹500/member split 35% to plot reserve and 65% to cash. Automated disbursements remain disabled pending legal review.
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={projection.levels}
        rowKey={(row) => String(row.level)}
        totals={{
          label: 'All 7 Levels Total',
          cells: {
            memberCount: formatNumber(projection.totalMembers),
            grossCommission: formatINR(projection.grossCommission),
            landReserve: formatINR(projection.landReserve),
            cashPayout: formatINR(projection.cashPayout),
            volume: formatINR(projection.totalJoiningAmount),
          },
        }}
      />

      <ReferralCommissionPreview referralLevels={REFERRAL_LEVEL_LIMIT} />
    </PageShell>
  );
};
