import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  GitFork,
  Phone,
  ShieldCheck,
  Users,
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
  RecordModalPreview,
  RecordPdfPreview,
} from '@/components/enterprise';
import { useToast } from '@/context/ToastContext';
import { auditService } from '@/services/auditService';
import { customerService } from '@/services/customerService';
import { Customer } from '@/types';
import { formatDate, formatINR } from '@/utils/formatters';
import { maskAadhaar, maskPan } from '@/utils/mask';
import { CustomerFormModal } from './CustomerFormModal';

interface CustomersPageProps {
  initialSelectedId?: string;
}

type ViewMode = 'list' | 'create' | 'edit' | 'view' | 'report';

export const CustomersPage: React.FC<CustomersPageProps> = ({ initialSelectedId }) => {
  const { pt, tx } = usePt();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [monthFilter, setMonthFilter] = useState<string>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | 'Leaders' | 'Members'>('All');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [previewCustomer, setPreviewCustomer] = useState<Customer | null>(null);
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  const toast = useToast();

  const loadCustomers = async () => {
    setLoading(true);
    const data = await customerService.getAllCustomers();
    setCustomers(data);
    if (initialSelectedId) {
      const target = data.find((c) => c.id === initialSelectedId);
      if (target) {
        setSelectedCustomer(target);
        setViewMode('view');
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    loadCustomers();
  }, [initialSelectedId]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, monthFilter, typeFilter, pageSize]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    customers.forEach((c) => {
      if (c.joinedDate) set.add(c.joinedDate.slice(0, 7));
    });
    return Array.from(set).sort().reverse();
  }, [customers]);

  const metrics = useMemo(() => {
    const verified = customers.filter((c) => c.status === 'Verified').length;
    const active = customers.filter((c) => c.status === 'Active').length;
    const pending = customers.filter((c) => c.status === 'Pending').length;
    const leadersCount = customers.filter((c) => c.id.startsWith('SL')).length;
    const membersCount = customers.filter((c) => c.id.startsWith('SM')).length;
    const totalInvested = customers.reduce((sum, c) => sum + c.totalInvestment, 0);
    return { total: customers.length, verified, active, pending, leadersCount, membersCount, totalInvested };
  }, [customers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.panNumber.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
      const matchesMonth = monthFilter === 'All' || c.joinedDate.startsWith(monthFilter);
      const matchesType =
        typeFilter === 'All' ||
        (typeFilter === 'Leaders' && c.id.startsWith('SL')) ||
        (typeFilter === 'Members' && c.id.startsWith('SM'));
      return matchesSearch && matchesStatus && matchesMonth && matchesType;
    });
  }, [customers, search, statusFilter, monthFilter, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const exportList = useMemo(
    () => (selectedIds.length > 0 ? filtered.filter((c) => selectedIds.includes(c.id)) : filtered),
    [filtered, selectedIds]
  );

  const handleCreateOrUpdate = async (customerData: Partial<Customer>) => {
    if (viewMode === 'edit' && selectedCustomer) {
      const updated = await customerService.updateCustomer(selectedCustomer.id, customerData);
      await auditService.logAction('UPDATE', 'Customers', `Updated profile for ${customerData.name}`);
      toast.success(tx('Member profile updated successfully'));
      setSelectedCustomer(updated);
    } else {
      await customerService.createCustomer(customerData as any);
      await auditService.logAction('CREATE', 'Customers', `Registered new member ${customerData.name}`);
      toast.success(tx('New member enrolled successfully'));
    }
    await loadCustomers();
    setViewMode('list');
  };

  const handleVerifyCustomer = async (id: string) => {
    const verified = await customerService.verifyCustomer(id);
    await auditService.logAction('UPDATE', 'Customers', `Approved KYC verification for ${verified.name}`);
    toast.success(`KYC verified for ${verified.name}`);
    setSelectedCustomer(verified);
    await loadCustomers();
  };

  const handleDeleteCustomer = async () => {
    if (!customerToDelete) return;
    const name = customerToDelete.name;
    const id = customerToDelete.id;
    await customerService.deleteCustomer(id);
    await auditService.logAction('DELETE', 'Customers', `Deleted customer ${name} (${id})`);
    toast.success(`Member ${name} deleted successfully`);
    setSelectedIds((prev) => prev.filter((k) => k !== id));
    setCustomerToDelete(null);
    await loadCustomers();
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    for (const id of selectedIds) {
      await customerService.deleteCustomer(id);
    }
    await auditService.logAction('DELETE', 'Customers', `Bulk deleted ${selectedIds.length} members`);
    toast.success(`Deleted ${selectedIds.length} member record(s)`);
    setSelectedIds([]);
    setIsBulkDeleting(false);
    await loadCustomers();
  };

  const reportHeaders = [tx('Member ID'), tx('Name'), tx('Mobile'), tx('Tier'), tx('Total Invested'), tx('1:2 Team'), tx('KYC Status'), tx('Joined Date')];
  const reportRows = exportList.map((c) => [
    c.id,
    c.name,
    c.phone,
    c.membershipLevel,
    formatINR(c.totalInvestment),
    `L:${c.leftLegMembers} / R:${c.rightLegMembers}`,
    c.status,
    formatDate(c.joinedDate),
  ]);

  const kpiCards = [
    {
      id: 'all',
      label: pt('portal.customers.kpi.total', 'Total Members'),
      value: metrics.total,
      sub: '₹10,000 joining track',
      icon: Users,
      accent: 'brand' as const,
      isActive: statusFilter === 'All',
      onClick: () => setStatusFilter('All'),
    },
    {
      id: 'Verified',
      label: pt('portal.customers.kpi.verified', 'KYC Verified'),
      value: metrics.verified,
      sub: 'Audited documents',
      icon: CheckCircle2,
      accent: 'teal' as const,
      isActive: statusFilter === 'Verified',
      onClick: () => setStatusFilter((p) => (p === 'Verified' ? 'All' : 'Verified')),
    },
    {
      id: 'Active',
      label: pt('portal.customers.kpi.active', 'Active Members'),
      value: metrics.active,
      sub: 'Portal active',
      icon: ShieldCheck,
      accent: 'blue' as const,
      isActive: statusFilter === 'Active',
      onClick: () => setStatusFilter((p) => (p === 'Active' ? 'All' : 'Active')),
    },
    {
      id: 'Pending',
      label: pt('portal.customers.kpi.pending', 'Pending KYC'),
      value: metrics.pending,
      sub: 'Awaiting verification',
      icon: Clock,
      accent: 'amber' as const,
      isActive: statusFilter === 'Pending',
      onClick: () => setStatusFilter((p) => (p === 'Pending' ? 'All' : 'Pending')),
    },
    {
      id: 'volume',
      label: pt('portal.customers.kpi.capital', 'Member Capital'),
      value: formatINR(metrics.totalInvested, true),
      sub: '7 referral levels',
      icon: GitFork,
      accent: 'slate' as const,
    },
  ];

  const columns: DataColumn<Customer>[] = [
    {
      key: 'id',
      header: pt('portal.customers.th.idDate', 'Member ID & Joined'),
      width: '160px',
      render: (c) => (
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-md bg-brand-50 border border-brand-200 font-mono font-bold text-[11px] text-brand-800">
            {c.id}
          </span>
          <div className="font-mono text-[11px] font-medium text-slate-600 mt-1">
            {formatDate(c.joinedDate)}
          </div>
        </div>
      ),
    },
    {
      key: 'name',
      header: pt('portal.customers.th.nameContact', 'Name & Contact'),
      render: (c) => (
        <div>
          <div className="font-bold text-slate-950 text-[13px]">{c.name}</div>
          <div className="text-[11px] font-medium text-slate-700 flex items-center gap-1.5 mt-0.5">
            <Phone className="w-3 h-3 text-brand-800" />
            <span className="font-mono">{c.phone}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'membershipLevel',
      header: pt('portal.customers.th.tier', 'Tier'),
      width: '100px',
      render: (c) => (
        <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
          {c.membershipLevel}
        </span>
      ),
    },
    {
      key: 'totalInvestment',
      header: pt('portal.customers.th.invested', 'Total Invested'),
      align: 'right',
      width: '140px',
      render: (c) => (
        <div className="text-right">
          <div className="font-extrabold text-brand-800 text-sm">
            {formatINR(c.totalInvestment)}
          </div>
          <div className="text-[10px] text-slate-500">{tx('Joining: ₹10,000')}</div>
        </div>
      ),
    },
    {
      key: 'team',
      header: pt('portal.customers.th.team', '1:2 Team'),
      align: 'center',
      width: '120px',
      render: (c) => (
        <span className="font-mono text-xs font-bold text-slate-800">
          L: {c.leftLegMembers} | R: {c.rightLegMembers}
        </span>
      ),
    },
    {
      key: 'status',
      header: pt('portal.customers.th.status', 'KYC Status'),
      align: 'center',
      width: '120px',
      render: (c) => <StatusBadge status={c.status} />,
    },
  ];

  if (viewMode === 'create' || viewMode === 'edit') {
    return (
      <CustomerFormModal
        editingCustomer={viewMode === 'edit' ? selectedCustomer : null}
        onClose={() => {
          setSelectedCustomer(null);
          setViewMode('list');
        }}
        onSubmit={handleCreateOrUpdate}
      />
    );
  }

  if (viewMode === 'view' && selectedCustomer) {
    const c = selectedCustomer;
    const addr = (a?: { street: string; city: string; state: string; pincode: string }) =>
      a ? [a.street, a.city, a.state, a.pincode].filter(Boolean).join(', ') : '-';
    return (
      <RecordPdfPreview
        title={tx('Member Profile Details')}
        subtitle={`${c.name} • ${c.id}`}
        reportCode={`MEM-${c.id}`}
        onBack={() => {
          setSelectedCustomer(null);
          setViewMode('list');
        }}
        onEdit={() => setViewMode('edit')}
        extraActions={
          c.status !== 'Verified' ? (
            <button
              type="button"
              onClick={() => handleVerifyCustomer(c.id)}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-extrabold shadow-md inline-flex items-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{tx('Approve KYC')}</span>
            </button>
          ) : undefined
        }
        sections={[
          {
            heading: tx('Personal Information'),
            fields: [
              { label: tx('Member ID'), value: c.id },
              { label: tx('Full Name'), value: c.name },
              { label: tx('Mobile'), value: c.phone },
              { label: tx('Email'), value: c.email },
              { label: 'PAN', value: maskPan(c.panNumber) },
              { label: tx('Aadhaar'), value: maskAadhaar(c.aadhaarNumber) },
              { label: tx('Membership Tier'), value: c.membershipLevel },
              { label: tx('KYC Status'), value: c.status },
              { label: tx('Joined Date'), value: formatDate(c.joinedDate) },
            ],
          },
          {
            heading: tx('Address'),
            fields: [
              { label: tx('Present Address'), value: addr(c.address) },
              { label: tx('Permanent Address'), value: addr(c.permanentAddress) },
            ],
          },
          {
            heading: tx('Nominee'),
            fields: [
              { label: tx('Nominee Name'), value: c.nominee?.name },
              { label: tx('Relationship'), value: c.nominee?.relationship },
              { label: tx('Nominee Phone'), value: c.nominee?.phone },
            ],
          },
          {
            heading: tx('Bank Details'),
            fields: [
              { label: tx('Bank Name'), value: c.bankDetails?.bankName },
              {
                label: tx('Account Number'),
                value: c.bankDetails?.accountNumber
                  ? 'X'.repeat(Math.max(c.bankDetails.accountNumber.length - 4, 0)) + c.bankDetails.accountNumber.slice(-4)
                  : '-',
              },
              { label: 'IFSC', value: c.bankDetails?.ifscCode },
              { label: tx('Branch'), value: c.bankDetails?.branch },
            ],
          },
          {
            heading: tx('Investment & Network'),
            fields: [
              { label: tx('Total Investment'), value: formatINR(c.totalInvestment) },
              { label: tx('Total Commission'), value: formatINR(c.totalCommission) },
              { label: tx('Allocated Plots'), value: c.allocatedPlotsCount },
              { label: tx('Sponsor'), value: c.sponsorName ? `${c.sponsorName} (${c.sponsorId})` : c.sponsorId },
              { label: tx('Left / Right Team'), value: `${c.leftLegMembers} / ${c.rightLegMembers}` },
            ],
          },
        ]}
      />
    );
  }

  if (viewMode === 'report') {
    return (
      <FullScreenReportPreview
        title={tx('Customers & Members Registry Report')}
        reportCode={`RPT-MEM-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        filtersSummary={`Status: ${statusFilter}${search ? ` • Search: "${search}"` : ''}`}
        kpis={kpiCards.map((k) => ({ label: k.label, value: k.value, accentClass: k.accent }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="members_registry"
        onBack={() => setViewMode('list')}
      />
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<Users className="w-5 h-5" />}
        title={pt('portal.customers.title', 'Customer & Member Directory')}
        subtitle={pt('portal.customers.subtitle', 'Manage registered investors, KYC verification status, 1:2 referral legs & land enrollments.')}
        searchOpen={showSearchBar}
        onToggleSearch={() => setShowSearchBar((p) => !p)}
        onPdfReport={() => setViewMode('report')}
        onExcelExport={() => {
          exportRowsToExcel(reportHeaders, reportRows, 'members_registry');
          toast.success(`Exported ${reportRows.length} member record(s) to Excel CSV`);
        }}
        onPrintReport={() =>
          printCorporateReport({
            title: tx('Customers & Members Registry'),
            filtersSummary: `Status=${statusFilter}`,
            kpis: kpiCards.map((k) => ({ label: k.label, value: k.value })),
            headers: reportHeaders,
            rows: reportRows,
          })
        }
        primaryAction={{
          label: pt('portal.customers.new', 'Register Member'),
          onClick: () => {
            setSelectedCustomer(null);
            setViewMode('create');
          },
        }}
      />

      <KpiGrid items={kpiCards} />

      <FilterBar
        open={showSearchBar}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={pt('portal.customers.search', 'Search by customer ID, name, phone, or PAN...')}
        onClear={() => {
          setSearch('');
          setStatusFilter('All');
          setMonthFilter('All');
          setTypeFilter('All');
          setSelectedIds([]);
        }}
        hasActiveFilters={Boolean(search || statusFilter !== 'All' || monthFilter !== 'All' || typeFilter !== 'All')}
      >
        <FilterSelect
          label={pt('portal.customers.filter.type', 'Member Type')}
          value={typeFilter}
          onChange={(v) => setTypeFilter(v as any)}
          allLabel={`All Types (${customers.length})`}
          options={[
            { value: 'Leaders', label: `Leaders (${metrics.leadersCount})` },
            { value: 'Members', label: `Members (${metrics.membersCount})` },
          ]}
        />
        <FilterSelect
          label={pt('portal.customers.filter.month', 'Joining Month')}
          value={monthFilter}
          onChange={setMonthFilter}
          allLabel={tx('All Months')}
          options={availableMonths.map((m) => ({ value: m, label: m }))}
        />
        <FilterSelect
          label={pt('portal.customers.filter.status', 'KYC Status')}
          value={statusFilter}
          onChange={setStatusFilter}
          allLabel={tx('All Statuses')}
          options={[
            { value: 'Verified', label: tx('Verified') },
            { value: 'Active', label: tx('Active') },
            { value: 'Pending', label: tx('Pending') },
            { value: 'Inactive', label: tx('Inactive') },
          ]}
        />
      </FilterBar>

      <BulkActionBar
        count={selectedIds.length}
        onClear={() => setSelectedIds([])}
        onDelete={() => setIsBulkDeleting(true)}
      />

      <DataTable<Customer>
        columns={columns}
        rows={paginated}
        rowKey={(c) => c.id}
        selectable
        selectedKeys={selectedIds}
        onSelectionChange={setSelectedIds}
        loading={loading}
        emptyTitle={pt('portal.customers.empty', 'No matching members found')}
        actions={(c) => (
          <RowActions
            onView={() => setPreviewCustomer(c)}
            onEdit={() => {
              setSelectedCustomer(c);
              setViewMode('edit');
            }}
            onDelete={() => setCustomerToDelete(c)}
            onApprove={
              c.status !== 'Verified'
                ? () => handleVerifyCustomer(c.id)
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

      {/* Delete Single Member Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(customerToDelete)}
        type="delete"
        itemName={customerToDelete?.name}
        message={`Are you sure you want to delete member ${customerToDelete?.name} (${customerToDelete?.id})? This action will be recorded in the audit trail.`}
        onClose={() => setCustomerToDelete(null)}
        onConfirm={handleDeleteCustomer}
      />

      {/* Bulk Delete Members Confirmation Modal */}
      <ConfirmModal
        isOpen={isBulkDeleting}
        type="delete"
        title={tx('Confirm Bulk Deletion')}
        message={`Are you sure you want to delete all ${selectedIds.length} selected member records?`}
        onClose={() => setIsBulkDeleting(false)}
        onConfirm={handleBulkDelete}
      />

      {/* Official Profile Record Preview Modal */}
      {previewCustomer && (
        <RecordModalPreview
          isOpen={Boolean(previewCustomer)}
          onClose={() => setPreviewCustomer(null)}
          title={`${previewCustomer.id.startsWith('SL') ? 'LEADER' : 'MEMBER'} PROFILE Preview`}
          categoryTag={previewCustomer.id.startsWith('SL') ? tx('COMPANY LEADER') : 'MEMBER'}
          recordCode={previewCustomer.id}
          status={previewCustomer.status.toUpperCase()}
          date={formatDate(previewCustomer.joinedDate)}
          photoTitle={previewCustomer.name}
          photoSubtitle={previewCustomer.id.startsWith('SL') ? tx('LEADER PASSPORT PHOTO') : tx('MEMBER PASSPORT PHOTO')}
          sections={[
            {
              heading: tx('BASIC INFORMATION'),
              fields: [
                { label: tx('Entry Date'), value: formatDate(previewCustomer.joinedDate) },
                { label: tx('Member Code'), value: previewCustomer.id },
                { label: tx('Member Name'), value: previewCustomer.name },
                { label: tx('Role / Designation'), value: previewCustomer.id.startsWith('SL') ? tx('Company Direct Leader') : tx('Referral Member') },
                { label: tx('Membership Tier'), value: previewCustomer.membershipLevel },
                { label: tx('Sponsor ID'), value: previewCustomer.sponsorId || '-' },
                { label: tx('Sponsor Name'), value: previewCustomer.sponsorName || tx('Company Direct') },
                { label: tx('Left Leg Count'), value: previewCustomer.leftLegMembers },
                { label: tx('Right Leg Count'), value: previewCustomer.rightLegMembers },
              ],
            },
            {
              heading: tx('KYC & IDENTITY DETAILS'),
              fields: [
                { label: tx('Mobile No'), value: previewCustomer.phone },
                { label: tx('Email ID'), value: previewCustomer.email },
                { label: tx('Aadhaar Number'), value: maskAadhaar(previewCustomer.aadhaarNumber) },
                { label: tx('PAN Number'), value: maskPan(previewCustomer.panNumber) },
                { label: tx('KYC Status'), value: previewCustomer.status },
              ],
            },
            {
              heading: tx('PRESENT ADDRESS & NOMINEE'),
              fields: [
                { label: tx('Street'), value: previewCustomer.address?.street || '-' },
                { label: tx('City'), value: previewCustomer.address?.city || '-' },
                { label: tx('State'), value: previewCustomer.address?.state || 'Tamil Nadu' },
                { label: tx('Pincode'), value: previewCustomer.address?.pincode || '-' },
                { label: tx('Nominee Name'), value: previewCustomer.nominee?.name || '-' },
                { label: tx('Relationship'), value: previewCustomer.nominee?.relationship || '-' },
                { label: tx('Nominee Mobile'), value: previewCustomer.nominee?.phone || '-' },
              ],
            },
            {
              heading: tx('BANK & INVESTMENT DETAILS'),
              fields: [
                { label: tx('Bank Name'), value: previewCustomer.bankDetails?.bankName || '-' },
                { label: tx('Account No'), value: previewCustomer.bankDetails?.accountNumber || '-' },
                { label: tx('IFSC Code'), value: previewCustomer.bankDetails?.ifscCode || '-' },
                { label: tx('Branch'), value: previewCustomer.bankDetails?.branch || '-' },
                { label: tx('Total Investment'), value: formatINR(previewCustomer.totalInvestment) },
                { label: tx('Total Commission'), value: formatINR(previewCustomer.totalCommission) },
              ],
            },
          ]}
          onEdit={() => {
            setSelectedCustomer(previewCustomer);
            setPreviewCustomer(null);
            setViewMode('edit');
          }}
          onApprove={
            previewCustomer.status !== 'Verified'
              ? () => {
                  handleVerifyCustomer(previewCustomer.id);
                  setPreviewCustomer(null);
                }
              : undefined
          }
        />
      )}
    </PageShell>
  );
};
