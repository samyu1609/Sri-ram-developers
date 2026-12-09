import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  XCircle,
} from 'lucide-react';
import {
  PageShell,
  ModuleBanner,
  KpiGrid,
  FilterBar,
  FilterSelect,
  BulkActionBar,
  DataTable,
  DataColumn,
  RowActions,
  Pagination,
  ConfirmModal,
  StatusBadge,
  usePt,
} from '@/components/portal';
import {
  exportRowsToExcel,
  FullScreenReportPreview,
  printCorporateReport,
  RecordPdfPreview,
} from '@/components/enterprise';
import { useToast } from '@/context/ToastContext';
import { auditService } from '@/services/auditService';
import { paymentService } from '@/services/paymentService';
import { PaymentRecord, PaymentStatus } from '@/types';
import { formatDateTime, formatINR } from '@/utils/formatters';

type ViewMode = 'list' | 'view' | 'report';

export const PaymentsPage: React.FC = () => {
  const { pt, tx } = usePt();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [stats, setStats] = useState({
    totalReceived: 0,
    pendingAmount: 0,
    rejectedAmount: 0,
    totalTransactions: 0,
    pendingCount: 0,
  });
  const [search, setSearch] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [monthFilter, setMonthFilter] = useState<string>('All');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedPayment, setSelectedPayment] = useState<PaymentRecord | null>(null);
  const [verificationNotes, setVerificationNotes] = useState('');

  const [confirmAction, setConfirmAction] = useState<{
    isOpen: boolean;
    type: 'approve' | 'reject';
    payment: PaymentRecord | null;
  }>({
    isOpen: false,
    type: 'approve',
    payment: null,
  });

  const toast = useToast();

  const loadData = async () => {
    setLoading(true);
    const [list, s] = await Promise.all([
      paymentService.getAllPayments(),
      paymentService.getStats(),
    ]);
    setPayments(list);
    setStats(s);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, monthFilter, pageSize]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    payments.forEach((p) => {
      if (p.date) set.add(p.date.slice(0, 7));
    });
    return Array.from(set).sort().reverse();
  }, [payments]);

  const handleUpdateStatus = async (paymentId: string, status: PaymentStatus, notes?: string) => {
    const updated = await paymentService.updateStatus(paymentId, status, 'Pradeep R. V.', notes);
    await auditService.logAction(
      status === 'Approved' ? 'APPROVE' : 'REJECT',
      'Payments',
      `Payment ${paymentId} (${formatINR(updated.amount)}) marked as ${status}`
    );
    toast.success(`Payment status updated to ${status}`);
    setSelectedPayment(updated);
    setConfirmAction({ isOpen: false, type: 'approve', payment: null });
    await loadData();
    setViewMode('list');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      const matchesSearch =
        !q ||
        p.customerName.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.referenceNo.toLowerCase().includes(q) ||
        p.customerPhone.includes(q);
      const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
      const matchesMonth = monthFilter === 'All' || p.date.startsWith(monthFilter);
      return matchesSearch && matchesStatus && matchesMonth;
    });
  }, [payments, search, statusFilter, monthFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const exportList = useMemo(
    () => (selectedIds.length > 0 ? filtered.filter((p) => selectedIds.includes(p.id)) : filtered),
    [filtered, selectedIds]
  );

  const reportHeaders = [tx('Payment ID'), tx('Member'), tx('Mobile'), tx('Category'), tx('Amount'), tx('Mode'), tx('UTR Ref'), tx('Status'), tx('Date')];
  const reportRows = exportList.map((p) => [
    p.id,
    p.customerName,
    p.customerPhone,
    p.paymentType,
    formatINR(p.amount),
    p.mode,
    p.referenceNo,
    p.status,
    formatDateTime(p.date),
  ]);

  const kpiCards = [
    {
      id: 'all',
      label: pt('portal.payments.kpi.total', 'Total Received'),
      value: formatINR(stats.totalReceived, true),
      sub: `${payments.length} ledger slips`,
      icon: CreditCard,
      accent: 'brand' as const,
      isActive: statusFilter === 'All',
      onClick: () => setStatusFilter('All'),
    },
    {
      id: 'Pending',
      label: pt('portal.payments.kpi.pending', 'Pending Review'),
      value: formatINR(stats.pendingAmount, true),
      sub: `${stats.pendingCount} awaiting UTR match`,
      icon: Clock,
      accent: 'amber' as const,
      isActive: statusFilter === 'Pending',
      onClick: () => setStatusFilter((p) => (p === 'Pending' ? 'All' : 'Pending')),
    },
    {
      id: 'Approved',
      label: pt('portal.payments.kpi.approved', 'Approved Slips'),
      value: payments.filter((p) => p.status === 'Approved').length,
      sub: 'Reconciled credits',
      icon: CheckCircle2,
      accent: 'teal' as const,
      isActive: statusFilter === 'Approved',
      onClick: () => setStatusFilter((p) => (p === 'Approved' ? 'All' : 'Approved')),
    },
    {
      id: 'Rejected',
      label: pt('portal.payments.kpi.rejected', 'Rejected / Mismatch'),
      value: payments.filter((p) => p.status === 'Rejected').length,
      sub: 'Disputed references',
      icon: XCircle,
      accent: 'rose' as const,
      isActive: statusFilter === 'Rejected',
      onClick: () => setStatusFilter((p) => (p === 'Rejected' ? 'All' : 'Rejected')),
    },
  ];

  const columns: DataColumn<PaymentRecord>[] = [
    {
      key: 'id',
      header: pt('portal.payments.th.idDate', 'Payment ID & Date'),
      width: '170px',
      render: (p) => (
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-md bg-brand-50 border border-brand-200 font-mono font-bold text-[11px] text-brand-800">
            {p.id}
          </span>
          <div className="font-mono text-[10.5px] font-medium text-slate-600 mt-1">
            {formatDateTime(p.date)}
          </div>
        </div>
      ),
    },
    {
      key: 'customerName',
      header: pt('portal.payments.th.remitter', 'Remitter & Mobile'),
      render: (p) => (
        <div>
          <div className="font-bold text-slate-950 text-[13px]">{p.customerName}</div>
          <div className="text-[11px] font-mono font-medium text-slate-600">{p.customerPhone}</div>
        </div>
      ),
    },
    {
      key: 'paymentType',
      header: pt('portal.payments.th.category', 'Category'),
      render: (p) => <span className="font-semibold text-slate-800">{p.paymentType}</span>,
    },
    {
      key: 'amount',
      header: pt('portal.payments.th.amount', 'Amount'),
      align: 'right',
      width: '130px',
      render: (p) => <span className="font-extrabold text-brand-800 text-sm">{formatINR(p.amount)}</span>,
    },
    {
      key: 'mode',
      header: pt('portal.payments.th.modeUtr', 'Mode & UTR Reference'),
      render: (p) => (
        <div>
          <div className="font-bold text-slate-900">{p.mode}</div>
          <div className="font-mono text-[11px] text-slate-600">{p.referenceNo}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: pt('portal.payments.th.status', 'Status'),
      align: 'center',
      width: '120px',
      render: (p) => <StatusBadge status={p.status} />,
    },
  ];

  if (viewMode === 'view' && selectedPayment) {
    const pay = selectedPayment;
    return (
      <RecordPdfPreview
        title={tx('Payment Receipt')}
        subtitle={`${pay.id} • Remitter: ${pay.customerName} • ${formatDateTime(pay.date)}`}
        reportCode={`PAY-${pay.id}`}
        onBack={() => {
          setSelectedPayment(null);
          setViewMode('list');
        }}
        sections={[
          {
            heading: tx('Transaction Summary'),
            fields: [
              { label: tx('Receipt ID'), value: pay.id },
              { label: tx('Transaction Amount'), value: formatINR(pay.amount) },
              { label: tx('Status'), value: pay.status },
              { label: tx('Payment Category'), value: pay.paymentType },
            ],
          },
          {
            heading: tx('Remitter'),
            fields: [
              { label: tx('Member Name'), value: pay.customerName },
              { label: tx('Mobile Phone'), value: pay.customerPhone },
            ],
          },
          {
            heading: tx('Bank Details & Verification'),
            fields: [
              { label: tx('Transfer Mode'), value: pay.mode },
              { label: tx('Bank UTR Reference'), value: pay.referenceNo },
              { label: tx('Submitted On'), value: formatDateTime(pay.date) },
              { label: tx('Verified By'), value: pay.verifiedBy || tx('Pending Audit Signoff') },
              ...(pay.status !== 'Pending' ? [{ label: tx('Audit Note'), value: pay.notes }] : []),
            ],
          },
        ]}
        footerContent={
          pay.status === 'Pending' ? (
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1.5">
                {tx('Bank Reconciliation & Audit Note')}
              </label>
              <textarea
                rows={3}
                value={verificationNotes}
                onChange={(e) => setVerificationNotes(e.target.value)}
                placeholder={tx('Record UTR match confirmation, bank statement line, or discrepancy notes...')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-brand-800 outline-none"
              />
            </div>
          ) : undefined
        }
        footerActions={
          pay.status === 'Pending' ? (
            <>
              <button
                type="button"
                onClick={() => handleUpdateStatus(pay.id, 'Rejected', verificationNotes)}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>{tx('Reject Claim')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleUpdateStatus(pay.id, 'Approved', verificationNotes)}
                className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{tx('Approve Payment')}</span>
              </button>
            </>
          ) : undefined
        }
      />
    );
  }

  if (viewMode === 'report') {
    return (
      <FullScreenReportPreview
        title={tx('Payment Verification & Bank Ledger Report')}
        reportCode={`RPT-PAY-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        filtersSummary={`Status: ${statusFilter}`}
        kpis={kpiCards.map((k) => ({ label: k.label, value: k.value, accentClass: k.accent }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="payments_ledger"
        onBack={() => setViewMode('list')}
      />
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<CreditCard className="w-5 h-5" />}
        title={pt('portal.payments.title', 'Payment Verification & Financial Clearing')}
        subtitle={pt('portal.payments.subtitle', 'Audit incoming UPI, RTGS/NEFT, and bank transfers across Sri Ram City accounts.')}
        searchOpen={showSearchBar}
        onToggleSearch={() => setShowSearchBar((p) => !p)}
        onPdfReport={() => setViewMode('report')}
        onExcelExport={() => {
          exportRowsToExcel(reportHeaders, reportRows, 'payments_ledger');
          toast.success(`Exported ${reportRows.length} payment record(s) to Excel CSV`);
        }}
        onPrintReport={() =>
          printCorporateReport({
            title: tx('Payment Verification & Bank Ledger'),
            filtersSummary: `Status=${statusFilter}`,
            kpis: kpiCards.map((k) => ({ label: k.label, value: k.value })),
            headers: reportHeaders,
            rows: reportRows,
          })
        }
      />

      <KpiGrid items={kpiCards} />

      <FilterBar
        open={showSearchBar}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={pt('portal.payments.search', 'Search by Payment ID, member name, mobile, or UTR...')}
        onClear={() => {
          setSearch('');
          setStatusFilter('All');
          setMonthFilter('All');
          setSelectedIds([]);
        }}
        hasActiveFilters={Boolean(search || statusFilter !== 'All' || monthFilter !== 'All')}
      >
        <FilterSelect
          label={pt('portal.common.month', 'Month')}
          value={monthFilter}
          onChange={setMonthFilter}
          allLabel={tx('All Months')}
          options={availableMonths.map((m) => ({ value: m, label: m }))}
        />
        <FilterSelect
          label={pt('portal.common.status', 'Status')}
          value={statusFilter}
          onChange={setStatusFilter}
          allLabel={tx('All Statuses')}
          options={[
            { value: 'Pending', label: tx('Pending') },
            { value: 'Approved', label: tx('Approved') },
            { value: 'Rejected', label: tx('Rejected') },
          ]}
        />
      </FilterBar>

      <BulkActionBar
        count={selectedIds.length}
        onClear={() => setSelectedIds([])}
      />

      <DataTable<PaymentRecord>
        columns={columns}
        rows={paginated}
        rowKey={(p) => p.id}
        selectable
        selectedKeys={selectedIds}
        onSelectionChange={setSelectedIds}
        loading={loading}
        emptyTitle="No payment slips found"
        actions={(p) => (
          <RowActions
            onView={() => {
              setSelectedPayment(p);
              setVerificationNotes('');
              setViewMode('view');
            }}
            onApprove={
              p.status === 'Pending'
                ? () => setConfirmAction({ isOpen: true, type: 'approve', payment: p })
                : undefined
            }
            onDelete={
              p.status === 'Pending'
                ? () => setConfirmAction({ isOpen: true, type: 'reject', payment: p })
                : undefined
            }
          />
        )}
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

      <ConfirmModal
        isOpen={confirmAction.isOpen}
        type={confirmAction.type}
        title={
          confirmAction.type === 'approve'
            ? `Approve Payment ${confirmAction.payment?.id}?`
            : `Reject Payment ${confirmAction.payment?.id}?`
        }
        message={
          confirmAction.type === 'approve'
            ? `Confirm bank reconciliation of ${confirmAction.payment ? formatINR(confirmAction.payment.amount) : ''} from ${confirmAction.payment?.customerName}?`
            : `Mark payment ${confirmAction.payment?.id} from ${confirmAction.payment?.customerName} as Rejected?`
        }
        onClose={() => setConfirmAction({ isOpen: false, type: 'approve', payment: null })}
        onConfirm={() => {
          if (confirmAction.payment) {
            return handleUpdateStatus(
              confirmAction.payment.id,
              confirmAction.type === 'approve' ? 'Approved' : 'Rejected'
            );
          }
        }}
      />
    </PageShell>
  );
};
