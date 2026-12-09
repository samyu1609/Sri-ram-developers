import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ShieldCheck,
  TrendingUp,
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
import { investmentService } from '@/services/investmentService';
import { Investment } from '@/types';
import { formatDateTime, formatINR } from '@/utils/formatters';
import { InvestmentFormModal } from './InvestmentFormModal';

type ViewMode = 'list' | 'create' | 'view' | 'report';

export const InvestmentsPage: React.FC = () => {
  const { pt } = usePt();
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [stats, setStats] = useState({
    totalVolume: 0,
    approvedVolume: 0,
    pendingVolume: 0,
    totalCount: 0,
    pendingCount: 0,
    approvedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [monthFilter, setMonthFilter] = useState<string>('All');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedInv, setSelectedInv] = useState<Investment | null>(null);

  const toast = useToast();

  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    type: 'approve' | 'reject' | 'delete';
    title: string;
    message: string;
    action: () => Promise<void>;
  }>({
    isOpen: false,
    type: 'approve',
    title: '',
    message: '',
    action: async () => {},
  });

  const loadData = async () => {
    setLoading(true);
    const [list, s] = await Promise.all([
      investmentService.getAllInvestments(),
      investmentService.getStats(),
    ]);
    setInvestments(list);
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
    investments.forEach((i) => {
      if (i.date) set.add(i.date.slice(0, 7));
    });
    return Array.from(set).sort().reverse();
  }, [investments]);

  const handleCreateInvestment = async (data: Omit<Investment, 'id' | 'date'>) => {
    const created = await investmentService.createInvestment(data);
    await auditService.logAction(
      'CREATE',
      'Investments',
      `Created investment ${created.id} for ${created.customerName} (${formatINR(created.amount)})`
    );
    toast.success('Investment registered successfully');
    await loadData();
    setViewMode('list');
  };

  const handleApprove = (inv: Investment) => {
    setConfirmDialog({
      isOpen: true,
      type: 'approve',
      title: `Approve Investment ${inv.id}?`,
      message: `Confirm receipt of ${formatINR(inv.amount)} from ${inv.customerName} via ${inv.paymentMode}?`,
      action: async () => {
        await investmentService.updateStatus(inv.id, 'Approved');
        await auditService.logAction('APPROVE', 'Investments', `Approved investment ${inv.id} (${formatINR(inv.amount)})`);
        toast.success(`Investment ${inv.id} approved`);
        loadData();
        setViewMode('list');
      },
    });
  };

  const handleReject = (inv: Investment) => {
    setConfirmDialog({
      isOpen: true,
      type: 'reject',
      title: `Reject Investment ${inv.id}?`,
      message: `Mark investment ${inv.id} from ${inv.customerName} as Rejected?`,
      action: async () => {
        await investmentService.updateStatus(inv.id, 'Rejected');
        await auditService.logAction('REJECT', 'Investments', `Rejected investment ${inv.id}`);
        toast.warning(`Investment ${inv.id} rejected`);
        loadData();
        setViewMode('list');
      },
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return investments.filter((i) => {
      const matchesSearch =
        !q ||
        i.customerName.toLowerCase().includes(q) ||
        i.id.toLowerCase().includes(q) ||
        i.referenceNo.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All' || i.paymentStatus === statusFilter;
      const matchesMonth = monthFilter === 'All' || i.date.startsWith(monthFilter);
      return matchesSearch && matchesStatus && matchesMonth;
    });
  }, [investments, search, statusFilter, monthFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const exportList = useMemo(
    () => (selectedIds.length > 0 ? filtered.filter((i) => selectedIds.includes(i.id)) : filtered),
    [filtered, selectedIds]
  );

  const reportHeaders = ['Investment ID', 'Investor', 'Member ID', 'Category', 'Amount', 'Mode', 'UTR Ref', 'Status', 'Date'];
  const reportRows = exportList.map((i) => [
    i.id,
    i.customerName,
    i.customerId,
    i.investmentType,
    formatINR(i.amount),
    i.paymentMode,
    i.referenceNo,
    i.paymentStatus,
    formatDateTime(i.date),
  ]);

  const kpiCards = [
    {
      id: 'all',
      label: pt('portal.investments.kpi.total', 'Total Volume'),
      value: formatINR(stats.totalVolume, true),
      sub: `${investments.length} total entries`,
      icon: TrendingUp,
      accent: 'brand' as const,
      isActive: statusFilter === 'All',
      onClick: () => setStatusFilter('All'),
    },
    {
      id: 'Approved',
      label: pt('portal.investments.kpi.approved', 'Approved Volume'),
      value: formatINR(stats.approvedVolume, true),
      sub: `${stats.approvedCount} confirmed`,
      icon: CheckCircle2,
      accent: 'teal' as const,
      isActive: statusFilter === 'Approved',
      onClick: () => setStatusFilter((p) => (p === 'Approved' ? 'All' : 'Approved')),
    },
    {
      id: 'Pending',
      label: pt('portal.investments.kpi.pending', 'Pending Approvals'),
      value: formatINR(stats.pendingVolume, true),
      sub: `${stats.pendingCount} awaiting signoff`,
      icon: Clock,
      accent: 'amber' as const,
      isActive: statusFilter === 'Pending',
      onClick: () => setStatusFilter((p) => (p === 'Pending' ? 'All' : 'Pending')),
    },
    {
      id: 'share',
      label: pt('portal.investments.kpi.base', 'Director Share Base'),
      value: '₹50,000',
      sub: 'Standard unit value',
      icon: ShieldCheck,
      accent: 'slate' as const,
    },
  ];

  const columns: DataColumn<Investment>[] = [
    {
      key: 'id',
      header: pt('portal.investments.th.idDate', 'Investment ID & Date'),
      width: '170px',
      render: (inv) => (
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-md bg-brand-50 border border-brand-200 font-mono font-bold text-[11px] text-brand-800">
            {inv.id}
          </span>
          <div className="font-mono text-[10.5px] font-medium text-slate-600 mt-1">
            {formatDateTime(inv.date)}
          </div>
        </div>
      ),
    },
    {
      key: 'customerName',
      header: pt('portal.investments.th.investor', 'Investor & ID'),
      render: (inv) => (
        <div>
          <div className="font-bold text-slate-950 text-[13px]">{inv.customerName}</div>
          <div className="text-[11px] font-mono font-medium text-slate-600">{inv.customerId}</div>
        </div>
      ),
    },
    {
      key: 'investmentType',
      header: pt('portal.investments.th.category', 'Investment Category'),
      render: (inv) => <span className="font-semibold text-slate-800">{inv.investmentType}</span>,
    },
    {
      key: 'amount',
      header: pt('portal.investments.th.amount', 'Amount'),
      align: 'right',
      width: '130px',
      render: (inv) => <span className="font-extrabold text-brand-800 text-sm">{formatINR(inv.amount)}</span>,
    },
    {
      key: 'paymentMode',
      header: pt('portal.investments.th.modeUtr', 'Payment Mode & UTR'),
      render: (inv) => (
        <div>
          <div className="font-bold text-slate-900">{inv.paymentMode}</div>
          <div className="font-mono text-[11px] text-slate-600">{inv.referenceNo}</div>
        </div>
      ),
    },
    {
      key: 'paymentStatus',
      header: pt('portal.investments.th.status', 'Status'),
      align: 'center',
      width: '120px',
      render: (inv) => <StatusBadge status={inv.paymentStatus} />,
    },
  ];

  if (viewMode === 'create') {
    return (
      <InvestmentFormModal
        onClose={() => setViewMode('list')}
        onSubmit={handleCreateInvestment}
      />
    );
  }

  if (viewMode === 'view' && selectedInv) {
    const inv = selectedInv;
    return (
      <>
        <RecordPdfPreview
          title="Investment Voucher"
          subtitle={`${inv.id} • Investor: ${inv.customerName} • ${formatDateTime(inv.date)}`}
          reportCode={`INV-${inv.id}`}
          onBack={() => {
            setSelectedInv(null);
            setViewMode('list');
          }}
          sections={[
            {
              heading: 'Investment Summary',
              fields: [
                { label: 'Voucher ID', value: inv.id },
                { label: 'Capital Amount', value: formatINR(inv.amount) },
                { label: 'Status', value: inv.paymentStatus },
                { label: 'Investment Category', value: inv.investmentType },
              ],
            },
            {
              heading: 'Investor',
              fields: [
                { label: 'Investor Name', value: inv.customerName },
                { label: 'Member ID', value: inv.customerId },
                { label: 'Mobile', value: inv.customerPhone },
              ],
            },
            {
              heading: 'Payment & Approval',
              fields: [
                { label: 'Payment Channel', value: inv.paymentMode },
                { label: 'Bank UTR Reference', value: inv.referenceNo },
                { label: 'Recorded Timestamp', value: formatDateTime(inv.date) },
                { label: 'Approval Signoff', value: inv.approvedBy || 'Pending Executive Signoff' },
                { label: 'Approval Date', value: inv.approvalDate ? formatDateTime(inv.approvalDate) : '-' },
                { label: 'Remarks / Notes', value: inv.notes },
              ],
            },
          ]}
          footerActions={
            inv.paymentStatus === 'Pending' ? (
              <>
                <button
                  type="button"
                  onClick={() => handleReject(inv)}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Reject</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleApprove(inv)}
                  className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approve Investment</span>
                </button>
              </>
            ) : undefined
          }
        />

        <ConfirmModal
          isOpen={confirmDialog.isOpen}
          type={confirmDialog.type}
          onClose={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
          onConfirm={async () => {
            await confirmDialog.action();
            setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
          }}
          title={confirmDialog.title}
          message={confirmDialog.message}
        />
      </>
    );
  }

  if (viewMode === 'report') {
    return (
      <FullScreenReportPreview
        title="Investment Capital & Approvals Report"
        reportCode={`RPT-INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        filtersSummary={`Status: ${statusFilter}`}
        kpis={kpiCards.map((k) => ({ label: k.label, value: k.value, accentClass: k.accent }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="investments_ledger"
        onBack={() => setViewMode('list')}
      />
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<TrendingUp className="w-5 h-5" />}
        title={pt('portal.investments.title', 'Investment Portfolio & Approvals')}
        subtitle={pt('portal.investments.subtitle', 'Validate ₹50,000 Company Shares, ₹10,000 Joining Fees & Land Capital Entries.')}
        searchOpen={showSearchBar}
        onToggleSearch={() => setShowSearchBar((p) => !p)}
        onPdfReport={() => setViewMode('report')}
        onExcelExport={() => {
          exportRowsToExcel(reportHeaders, reportRows, 'investments_ledger');
          toast.success(`Exported ${reportRows.length} investment record(s) to Excel CSV`);
        }}
        onPrintReport={() =>
          printCorporateReport({
            title: 'Investment Capital & Approvals',
            filtersSummary: `Status=${statusFilter}`,
            kpis: kpiCards.map((k) => ({ label: k.label, value: k.value })),
            headers: reportHeaders,
            rows: reportRows,
          })
        }
        primaryAction={{
          label: pt('portal.investments.new', 'New Investment'),
          onClick: () => setViewMode('create'),
        }}
      />

      <KpiGrid items={kpiCards} />

      <FilterBar
        open={showSearchBar}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={pt('portal.investments.search', 'Search by Investment ID, customer name, or UTR reference...')}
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
          allLabel="All Months"
          options={availableMonths.map((m) => ({ value: m, label: m }))}
        />
        <FilterSelect
          label={pt('portal.common.status', 'Status')}
          value={statusFilter}
          onChange={setStatusFilter}
          allLabel="All Statuses"
          options={[
            { value: 'Pending', label: 'Pending' },
            { value: 'Approved', label: 'Approved' },
            { value: 'Rejected', label: 'Rejected' },
          ]}
        />
      </FilterBar>

      <BulkActionBar
        count={selectedIds.length}
        onClear={() => setSelectedIds([])}
      />

      <DataTable<Investment>
        columns={columns}
        rows={paginated}
        rowKey={(i) => i.id}
        selectable
        selectedKeys={selectedIds}
        onSelectionChange={setSelectedIds}
        loading={loading}
        emptyTitle="No investment records found"
        actions={(inv) => (
          <RowActions
            onView={() => {
              setSelectedInv(inv);
              setViewMode('view');
            }}
            onApprove={inv.paymentStatus === 'Pending' ? () => handleApprove(inv) : undefined}
            onDelete={inv.paymentStatus === 'Pending' ? () => handleReject(inv) : undefined}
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
        isOpen={confirmDialog.isOpen}
        type={confirmDialog.type}
        onClose={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={async () => {
          await confirmDialog.action();
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        }}
        title={confirmDialog.title}
        message={confirmDialog.message}
      />
    </PageShell>
  );
};
