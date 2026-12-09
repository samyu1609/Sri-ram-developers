import React, { useState, useEffect, useMemo } from 'react';
import { TrendingUp, FileText, ShieldCheck } from 'lucide-react';
import {
  PageShell,
  ModuleBanner,
  KpiGrid,
  FilterBar,
  DataTable,
  DataColumn,
  Pagination,
  StatusBadge,
  usePt,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '@/components/enterprise';
import { formatINR, formatDate } from '@/utils/formatters';
import { useAuth } from '@/context/AuthContext';
import { investmentService } from '@/services/investmentService';
import { customerService } from '@/services/customerService';
import { Investment, Customer } from '@/types';
import { useToast } from '@/context/ToastContext';

export const CustomerInvestmentPage: React.FC = () => {
  const { pt } = usePt();
  const toast = useToast();
  const { user } = useAuth();
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(true);
  const [reportMode, setReportMode] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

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
        investmentService.getAllInvestments().then((invs) => {
          setInvestments(invs.filter((i) => i.customerId === matched!.id));
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });
  }, [user]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return investments;
    return investments.filter(
      (inv) =>
        inv.id.toLowerCase().includes(q) ||
        inv.investmentType.toLowerCase().includes(q) ||
        inv.referenceNo.toLowerCase().includes(q)
    );
  }, [investments, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const kpiItems = [
    {
      id: 'total',
      label: pt('portal.customer.investment.kpi.total', 'Total Capital Invested'),
      value: formatINR(customer?.totalInvestment || 0),
      sub: 'Verified capital allotment',
      icon: TrendingUp,
      accent: 'brand' as const,
    },
    {
      id: 'count',
      label: pt('portal.customer.investment.kpi.count', 'Portfolio Certificates'),
      value: `${investments.length} Records`,
      sub: 'Share & plot subscriptions',
      icon: FileText,
      accent: 'teal' as const,
    },
    {
      id: 'status',
      label: pt('portal.customer.investment.kpi.kyc', 'KYC Status'),
      value: customer?.status || 'Verified',
      sub: customer?.id || 'Member ID',
      icon: ShieldCheck,
      accent: 'blue' as const,
    },
  ];

  const reportHeaders = ['Investment ID', 'Category', 'Date', 'Mode', 'UTR Ref', 'Amount (INR)', 'Status'];
  const reportRows: Array<Array<string | number>> = filtered.map((inv) => [
    inv.id,
    inv.investmentType,
    formatDate(inv.date),
    inv.paymentMode,
    inv.referenceNo,
    inv.amount,
    inv.paymentStatus,
  ]);

  const columns: DataColumn<Investment>[] = [
    {
      key: 'id',
      header: 'Investment ID',
      width: '140px',
      render: (inv) => (
        <span className="inline-block px-2 py-0.5 rounded bg-brand-50 border border-brand-200 font-mono font-bold text-[11px] text-brand-800">
          {inv.id}
        </span>
      ),
    },
    {
      key: 'investmentType',
      header: 'Category',
      render: (inv) => <span className="font-bold text-slate-900">{inv.investmentType}</span>,
    },
    {
      key: 'date',
      header: 'Date',
      width: '120px',
      render: (inv) => <span className="font-mono text-xs text-slate-600">{formatDate(inv.date)}</span>,
    },
    {
      key: 'paymentMode',
      header: 'Mode & UTR',
      render: (inv) => (
        <div>
          <div className="font-semibold text-slate-800">{inv.paymentMode}</div>
          <div className="text-[11px] font-mono text-slate-500">{inv.referenceNo}</div>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      width: '130px',
      render: (inv) => <span className="font-extrabold text-brand-800">{formatINR(inv.amount)}</span>,
    },
    {
      key: 'paymentStatus',
      header: 'Status',
      align: 'center',
      width: '120px',
      render: (inv) => <StatusBadge status={inv.paymentStatus} />,
    },
  ];

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title="My Investment Portfolio Statement"
        subtitle={`${customer?.name || 'Member'} (${customer?.id || ''})`}
        reportCode={`MY-INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        kpis={kpiItems.map((k) => ({ label: k.label, value: k.value }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="My_Investments"
        onBack={() => setReportMode(false)}
      />
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<TrendingUp className="w-5 h-5" />}
        title={pt('portal.customer.investment.title', 'My Investment Portfolio')}
        subtitle={pt('portal.customer.investment.subtitle', 'Track your verified share certificates, plot advances & membership capital.')}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((p) => !p)}
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => {
          exportRowsToExcel(reportHeaders, reportRows, 'My_Investments');
          toast.success('Exported your investment records');
        }}
        onPrintReport={() =>
          printCorporateReport({
            title: 'My Investment Portfolio',
            kpis: kpiItems.map((k) => ({ label: k.label, value: k.value })),
            headers: reportHeaders,
            rows: reportRows,
          })
        }
      />

      <KpiGrid items={kpiItems} />

      <FilterBar
        open={searchOpen}
        search={searchQuery}
        onSearchChange={(v) => {
          setSearchQuery(v);
          setPage(1);
        }}
        searchPlaceholder="Search by Investment ID, category, or UTR reference..."
        onClear={() => setSearchQuery('')}
        hasActiveFilters={Boolean(searchQuery)}
      />

      <DataTable<Investment>
        columns={columns}
        rows={paginated}
        rowKey={(i) => i.id}
        loading={loading}
        emptyTitle="No investment records found"
        footer={
          <Pagination
            currentPage={safePage}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        }
      />
    </PageShell>
  );
};
