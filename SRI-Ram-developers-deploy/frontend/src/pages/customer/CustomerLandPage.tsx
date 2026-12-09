import React, { useState, useEffect } from 'react';
import { Map, Landmark, Ruler } from 'lucide-react';
import {
  PageShell,
  ModuleBanner,
  KpiGrid,
  DataTable,
  DataColumn,
  StatusBadge,
  usePt,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '@/components/enterprise';
import { formatINR } from '@/utils/formatters';
import { useAuth } from '@/context/AuthContext';
import { landService } from '@/services/landService';
import { customerService } from '@/services/customerService';
import { LandRecord, Customer } from '@/types';
import { useToast } from '@/context/ToastContext';
import { MemberHoldings } from '@/components/leader/MemberHoldings';

export const CustomerLandPage: React.FC = () => {
  const { pt } = usePt();
  const toast = useToast();
  const { user } = useAuth();
  const [lands, setLands] = useState<LandRecord[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [reportMode, setReportMode] = useState(false);

  useEffect(() => {
    setLoading(true);
    customerService.getAllCustomers().then((list) => {
      let matched = list.find((c) => c.id === user?.customerId);
      if (!matched && user?.email) {
        matched = list.find((c) => c.email.toLowerCase() === user.email.toLowerCase());
      }
      if (!matched) matched = list.find((c) => c.id === 'SRC-MEM-1004') || list[0];
      setCustomer(matched);

      if (matched) {
        landService.getAllLandRecords().then((records: LandRecord[]) => {
          setLands(records.filter((l: LandRecord) => l.customerId === matched!.id));
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });
  }, [user]);

  const totalSqFt = lands.reduce((sum, l) => sum + l.landAreaSqFt, 0);
  const totalValuation = lands.reduce((sum, l) => sum + l.marketValuation, 0);

  const kpiItems = [
    {
      id: 'plots',
      label: pt('portal.customer.land.kpi.plots', 'Allocated Land Parcels'),
      value: `${lands.length} Plots`,
      sub: customer?.id || 'Registered holding',
      icon: Map,
      accent: 'brand' as const,
    },
    {
      id: 'area',
      label: pt('portal.customer.land.kpi.area', 'Combined Plot Area'),
      value: `${totalSqFt} Sq. Ft.`,
      sub: 'Verified measurement',
      icon: Ruler,
      accent: 'teal' as const,
    },
    {
      id: 'val',
      label: pt('portal.customer.land.kpi.valuation', 'Combined Market Valuation'),
      value: formatINR(totalValuation),
      sub: 'Asset backing summary',
      icon: Landmark,
      accent: 'blue' as const,
    },
  ];

  const reportHeaders = ['Plot ID', 'Layout Name', 'Plot No', 'Area (Sq.Ft.)', 'Cents', 'Survey No', 'Location', 'Valuation (INR)', 'Status'];
  const reportRows: Array<Array<string | number>> = lands.map((l) => [
    l.id,
    l.layoutName,
    l.plotNo,
    l.landAreaSqFt,
    l.areaCents,
    l.surveyNumber,
    l.location,
    l.marketValuation,
    l.allocationStatus,
  ]);

  const columns: DataColumn<LandRecord>[] = [
    {
      key: 'plotNo',
      header: 'Plot No & ID',
      width: '140px',
      render: (l) => (
        <div>
          <span className="inline-block px-2 py-0.5 rounded bg-brand-50 border border-brand-200 font-mono font-bold text-[11px] text-brand-800">
            {l.plotNo}
          </span>
          <div className="text-[10.5px] font-mono text-slate-500 mt-0.5">{l.id}</div>
        </div>
      ),
    },
    {
      key: 'layoutName',
      header: 'Layout & Survey',
      render: (l) => (
        <div>
          <div className="font-bold text-slate-900">{l.layoutName}</div>
          <div className="text-[11px] text-slate-500">Survey: {l.surveyNumber} • {l.location}</div>
        </div>
      ),
    },
    {
      key: 'landAreaSqFt',
      header: 'Area',
      align: 'right',
      width: '130px',
      render: (l) => (
        <div className="text-right">
          <div className="font-bold text-slate-900">{l.landAreaSqFt} Sq.Ft</div>
          <div className="text-[11px] text-slate-500">{l.areaCents} Cents</div>
        </div>
      ),
    },
    {
      key: 'marketValuation',
      header: 'Valuation',
      align: 'right',
      width: '130px',
      render: (l) => <span className="font-extrabold text-brand-800">{formatINR(l.marketValuation)}</span>,
    },
    {
      key: 'allocationStatus',
      header: 'Status',
      align: 'center',
      width: '120px',
      render: (l) => <StatusBadge status={l.allocationStatus} />,
    },
  ];

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title="My Allocated Land & Plot Parcels"
        subtitle={`${customer?.name || 'Member'} (${customer?.id || ''})`}
        reportCode={`MY-LND-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        kpis={kpiItems.map((k) => ({ label: k.label, value: k.value }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="My_Land_Parcels"
        onBack={() => setReportMode(false)}
      />
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<Map className="w-5 h-5" />}
        title={pt('portal.customer.land.title', 'My Allocated Land & Plots')}
        subtitle={pt('portal.customer.land.subtitle', 'View your property records, survey numbers and current status.')}
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => {
          exportRowsToExcel(reportHeaders, reportRows, 'My_Land_Parcels');
          toast.success('Exported your land parcel records');
        }}
        onPrintReport={() =>
          printCorporateReport({
            title: 'My Allocated Land & Plot Parcels',
            kpis: kpiItems.map((k) => ({ label: k.label, value: k.value })),
            headers: reportHeaders,
            rows: reportRows,
          })
        }
      />

      <KpiGrid items={kpiItems} />

      <DataTable<LandRecord>
        columns={columns}
        rows={lands}
        rowKey={(l) => l.id}
        loading={loading}
        emptyTitle="No land plots allocated yet"
      />

      <MemberHoldings />
    </PageShell>
  );
};
