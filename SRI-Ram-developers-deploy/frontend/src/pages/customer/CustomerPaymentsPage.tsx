import React, { useState, useEffect, useMemo } from 'react';
import { CreditCard, CheckCircle2, Clock } from 'lucide-react';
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
import { paymentService } from '@/services/paymentService';
import { customerService } from '@/services/customerService';
import { PaymentRecord, Customer } from '@/types';
import { useToast } from '@/context/ToastContext';
import { CompanyBankPanel } from '@/components/accounts/CompanyBankPanel';

export const CustomerPaymentsPage: React.FC = () => {
  const { pt } = usePt();
  const toast = useToast();
  const { user } = useAuth();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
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
        paymentService.getAllPayments().then((records) => {
          setPayments(records.filter((p) => p.customerId === matched!.id));
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });
  }, [user]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return payments;
    return payments.filter(
      (p) =>
        p.id.toLowerCase().includes(q) ||
        p.paymentType.toLowerCase().includes(q) ||
        p.referenceNo.toLowerCase().includes(q)
    );
  }, [payments, searchQuery]);

  const approvedTotal = payments
    .filter((p) => p.status === 'Approved')
    .reduce((sum, p) => sum + p.amount, 0);
  const pendingTotal = payments
    .filter((p) => p.status === 'Pending')
    .reduce((sum, p) => sum + p.amount, 0);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const kpiItems = [
    {
      id: 'count',
      label: pt('portal.customer.payments.kpi.count', 'Total Receipts'),
      value: `${payments.length} Slips`,
      sub: customer?.id || 'Member Receipts',
      icon: CreditCard,
      accent: 'slate' as const,
    },
    {
      id: 'approved',
      label: pt('portal.customer.payments.kpi.approved', 'Verified Cleared Sum'),
      value: formatINR(approvedTotal),
      sub: 'Reconciled with accounts',
      icon: CheckCircle2,
      accent: 'brand' as const,
    },
    {
      id: 'pending',
      label: pt('portal.customer.payments.kpi.pending', 'Pending Verification'),
      value: formatINR(pendingTotal),
      sub: 'Awaiting UTR clearance',
      icon: Clock,
      accent: 'amber' as const,
    },
  ];

  const reportHeaders = ['Payment ID', 'Category', 'Date', 'Mode', 'UTR Ref', 'Amount (INR)', 'Status'];
  const reportRows: Array<Array<string | number>> = filtered.map((p) => [
    p.id,
    p.paymentType,
    formatDate(p.date),
    p.mode,
    p.referenceNo,
    p.amount,
    p.status,
  ]);

  const columns: DataColumn<PaymentRecord>[] = [
    {
      key: 'id',
      header: 'Payment Reference',
      width: '140px',
      render: (p) => (
        <span className="inline-block px-2 py-0.5 rounded bg-brand-50 border border-brand-200 font-mono font-bold text-[11px] text-brand-800">
          {p.id}
        </span>
      ),
    },
    {
      key: 'paymentType',
      header: 'Category',
      render: (p) => <span className="font-bold text-slate-900">{p.paymentType}</span>,
    },
    {
      key: 'date',
      header: 'Date',
      width: '120px',
      render: (p) => <span className="font-mono text-xs text-slate-600">{formatDate(p.date)}</span>,
    },
    {
      key: 'mode',
      header: 'Mode & UTR',
      render: (p) => (
        <div>
          <div className="font-semibold text-slate-800">{p.mode}</div>
          <div className="text-[11px] font-mono text-slate-500">{p.referenceNo}</div>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      width: '130px',
      render: (p) => <span className="font-extrabold text-brand-800">{formatINR(p.amount)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      width: '120px',
      render: (p) => <StatusBadge status={p.status} />,
    },
  ];

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title="My Payment Receipts & UTR Statement"
        subtitle={`${customer?.name || 'Member'} (${customer?.id || ''})`}
        reportCode={`MY-PAY-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        kpis={kpiItems.map((k) => ({ label: k.label, value: k.value }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="My_Payments"
        onBack={() => setReportMode(false)}
      />
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<CreditCard className="w-5 h-5" />}
        title={pt('portal.customer.payments.title', 'My Payment Receipts')}
        subtitle={pt('portal.customer.payments.subtitle', 'View your submitted UTR slips, bank reconciliation status & cleared receipts.')}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((p) => !p)}
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => {
          exportRowsToExcel(reportHeaders, reportRows, 'My_Payments');
          toast.success('Exported your payment receipts');
        }}
        onPrintReport={() =>
          printCorporateReport({
            title: 'My Payment Receipts',
            kpis: kpiItems.map((k) => ({ label: k.label, value: k.value })),
            headers: reportHeaders,
            rows: reportRows,
          })
        }
      />

      <CompanyBankPanel />

      <KpiGrid items={kpiItems} />

      <FilterBar
        open={searchOpen}
        search={searchQuery}
        onSearchChange={(v) => {
          setSearchQuery(v);
          setPage(1);
        }}
        searchPlaceholder="Search by payment reference, category, or UTR..."
        onClear={() => setSearchQuery('')}
        hasActiveFilters={Boolean(searchQuery)}
      />

      <DataTable<PaymentRecord>
        columns={columns}
        rows={paginated}
        rowKey={(p) => p.id}
        loading={loading}
        emptyTitle="No payment receipts found"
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
