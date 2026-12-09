import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileWarning,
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
  StatusBadge,
  FormHeader,
  FormSection,
  Button,
  usePt,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '@/components/enterprise';
import { verificationService } from '@/services/verificationService';
import { formatDateTime } from '@/utils/formatters';
import { VerificationCase } from '@/types';
import { useToast } from '@/context/ToastContext';

export const VerificationPage: React.FC = () => {
  const { pt, tx } = usePt();
  const toast = useToast();
  const [cases, setCases] = useState<VerificationCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'All' | VerificationCase['status']>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(true);
  const [selectedCase, setSelectedCase] = useState<VerificationCase | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [reviewNote, setReviewNote] = useState('');
  const [reportMode, setReportMode] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadCases = async () => {
    setLoading(true);
    const data = await verificationService.getAll();
    setCases(data);
    setSelectedIds([]);
    setLoading(false);
  };

  useEffect(() => {
    loadCases();
  }, []);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cases.filter((record) => {
      const matchStatus = statusFilter === 'All' || record.status === statusFilter;
      const matchSearch =
        !q ||
        record.id.toLowerCase().includes(q) ||
        record.customerId.toLowerCase().includes(q) ||
        record.customerName.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [cases, statusFilter, searchQuery]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, searchQuery, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleOpenInspect = (record: VerificationCase) => {
    setSelectedCase(record);
    setReviewNote(record.reviewNote || '');
  };

  const handleReviewDecision = async (status: 'Verified' | 'Needs Update') => {
    if (!selectedCase) return;
    if (status === 'Needs Update' && !reviewNote.trim()) {
      toast.error(tx('Please enter a short review note explaining which document requires re-submission.'));
      return;
    }
    const updated = await verificationService.updateStatus(
      selectedCase.id,
      status,
      reviewNote.trim() || undefined
    );
    toast.success(`KYC status updated to ${status}`);
    setSelectedCase(updated);
    await loadCases();
  };

  const handleMarkReceived = async () => {
    if (!selectedCase) return;
    const updated = await verificationService.recordSubmission(selectedCase.id);
    toast.success(tx('Documents marked as received'));
    setSelectedCase(updated);
    setReviewNote('');
    await loadCases();
  };

  const totalCount = cases.length;
  const pendingCount = cases.filter((c) => c.status === 'Pending Review').length;
  const updateCount = cases.filter((c) => c.status === 'Needs Update').length;
  const verifiedCount = cases.filter((c) => c.status === 'Verified').length;
  const notStartedCount = cases.filter((c) => c.status === 'Not Started').length;

  const kpiItems = [
    {
      id: 'all',
      label: pt('portal.verification.kpi.total', 'Total KYC Cases'),
      value: totalCount,
      sub: 'Registered members',
      icon: ShieldCheck,
      accent: 'brand' as const,
      isActive: statusFilter === 'All',
      onClick: () => setStatusFilter('All'),
    },
    {
      id: 'pending',
      label: pt('portal.verification.kpi.pending', 'Pending Review'),
      value: pendingCount,
      sub: 'Awaiting staff sign-off',
      icon: Clock,
      accent: 'amber' as const,
      isActive: statusFilter === 'Pending Review',
      onClick: () => setStatusFilter(statusFilter === 'Pending Review' ? 'All' : 'Pending Review'),
    },
    {
      id: 'update',
      label: pt('portal.verification.kpi.update', 'Needs Update'),
      value: updateCount,
      sub: 'Clarification requested',
      icon: AlertTriangle,
      accent: 'rose' as const,
      isActive: statusFilter === 'Needs Update',
      onClick: () => setStatusFilter(statusFilter === 'Needs Update' ? 'All' : 'Needs Update'),
    },
    {
      id: 'verified',
      label: pt('portal.verification.kpi.verified', 'Verified Complete'),
      value: verifiedCount,
      sub: 'Cleared for allotment',
      icon: CheckCircle2,
      accent: 'teal' as const,
      isActive: statusFilter === 'Verified',
      onClick: () => setStatusFilter(statusFilter === 'Verified' ? 'All' : 'Verified'),
    },
    {
      id: 'notstarted',
      label: pt('portal.verification.kpi.notStarted', 'Not Started'),
      value: notStartedCount,
      sub: 'Documents pending',
      icon: FileWarning,
      accent: 'slate' as const,
      isActive: statusFilter === 'Not Started',
      onClick: () => setStatusFilter(statusFilter === 'Not Started' ? 'All' : 'Not Started'),
    },
  ];

  const reportHeaders = [
    tx('Case ID'),
    tx('Customer ID'),
    tx('Member Name'),
    tx('PAN / Address / Photo'),
    tx('Submitted'),
    tx('KYC Status'),
    tx('Reviewed By'),
  ];

  const exportList = selectedIds.length > 0
    ? filtered.filter((c) => selectedIds.includes(c.id))
    : filtered;

  const reportRows: Array<Array<string | number>> = exportList.map((c) => [
    c.id,
    c.customerId,
    c.customerName,
    c.documents.map((d) => `${d.type}: ${d.status}`).join(' | '),
    c.submittedAt ? formatDateTime(c.submittedAt) : 'Not Submitted',
    c.status,
    c.reviewedBy || 'Pending Review',
  ]);

  const columns: DataColumn<VerificationCase>[] = [
    {
      key: 'id',
      header: pt('portal.verification.th.caseId', 'Case ID'),
      width: '130px',
      render: (c) => (
        <span className="inline-block px-2.5 py-0.5 rounded-md bg-brand-50 border border-brand-200 font-mono font-bold text-[11px] text-brand-800">
          {c.id}
        </span>
      ),
    },
    {
      key: 'customerName',
      header: pt('portal.verification.th.member', 'Member & ID'),
      render: (c) => (
        <div>
          <div className="font-bold text-slate-950 text-[13px]">{c.customerName}</div>
          <div className="text-[11px] font-mono text-slate-600">{c.customerId}</div>
        </div>
      ),
    },
    {
      key: 'documents',
      header: pt('portal.verification.th.docs', 'Documents Checklist'),
      render: (c) => (
        <div className="flex flex-wrap gap-1.5">
          {c.documents.map((d) => (
            <span
              key={d.type}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200"
            >
              {d.type}: <StatusBadge status={d.status} className="border-0 bg-transparent px-0 py-0 text-[10px]" />
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'submittedAt',
      header: pt('portal.verification.th.submitted', 'Submitted At'),
      width: '160px',
      render: (c) => (
        <span className="text-xs font-mono text-slate-600">
          {c.submittedAt ? formatDateTime(c.submittedAt) : tx('Not Submitted')}
        </span>
      ),
    },
    {
      key: 'status',
      header: pt('portal.verification.th.status', 'KYC Status'),
      align: 'center',
      width: '140px',
      render: (c) => <StatusBadge status={c.status} />,
    },
  ];

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title={tx('Member KYC & Verification Compliance Report')}
        subtitle={tx('Government Identity, Address Proof & Member Photo Verification Queue')}
        reportCode={`KYC-REG-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        filtersSummary={`Status Filter: ${statusFilter} | Total Rows: ${exportList.length}`}
        kpis={kpiItems.map((k) => ({ label: k.label, value: k.value }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="SriRamCity_KYC_Verification"
        onBack={() => setReportMode(false)}
      />
    );
  }

  if (selectedCase) {
    return (
      <PageShell>
        <FormHeader
          icon={<ShieldCheck />}
          title={`KYC Document Inspection — ${selectedCase.customerName}`}
          subtitle={`Verification Case: ${selectedCase.id} · Member ID: ${selectedCase.customerId}`}
          refNo={selectedCase.id}
          onBack={() => setSelectedCase(null)}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selectedCase.status} />
              <Button variant="secondary" size="sm" onClick={handleMarkReceived}>
                {tx('Mark Docs Received')}
              </Button>
            </div>
          }
        />

        <FormSection title={tx('Case Overview')} icon={<ShieldCheck />} columns={4}>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold uppercase text-slate-500">{tx('Verification ID')}</div>
            <div className="text-sm font-mono font-bold text-brand-800 mt-1">{selectedCase.id}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold uppercase text-slate-500">{tx('Member ID')}</div>
            <div className="text-sm font-mono font-bold text-slate-900 mt-1">{selectedCase.customerId}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold uppercase text-slate-500">{tx('Submitted At')}</div>
            <div className="text-sm font-semibold text-slate-800 mt-1">
              {selectedCase.submittedAt ? formatDateTime(selectedCase.submittedAt) : tx('Not Submitted')}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold uppercase text-slate-500">{tx('Reviewed By')}</div>
            <div className="text-sm font-semibold text-slate-800 mt-1">
              {selectedCase.reviewedBy || tx('Awaiting Review')}
            </div>
          </div>
        </FormSection>

        <FormSection title={tx('Submitted Documentary Checklist')} icon={<FileText />} columns={3}>
          {selectedCase.documents.map((doc) => (
            <div
              key={doc.type}
              className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs flex items-start justify-between gap-2"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-800 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">{doc.type}</div>
                  <div className="text-xs font-mono text-slate-600 mt-0.5">{doc.reference}</div>
                </div>
              </div>
              <StatusBadge status={doc.status} />
            </div>
          ))}
        </FormSection>

        <FormSection title={tx('Compliance Reviewer Remarks')} icon={<AlertTriangle />} columns={1}>
          <textarea
            rows={3}
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder={tx('Enter compliance observations, mismatch notes, or re-upload instruction...')}
            className="portal-field w-full"
          />
          {selectedCase.reviewNote && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-900">
              <span className="font-bold uppercase tracking-wider block text-[10px] text-rose-700 mb-1">
                {tx('Previous Compliance Note')}
              </span>
              {selectedCase.reviewNote}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setSelectedCase(null)}>
              {tx('Back to Queue')}
            </Button>
            <Button
              variant="danger"
              onClick={() => handleReviewDecision('Needs Update')}
              leftIcon={<AlertTriangle className="w-4 h-4" />}
            >
              {tx('Request Document Update')}
            </Button>
            <Button
              variant="primary"
              onClick={() => handleReviewDecision('Verified')}
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
            >
              {tx('Approve Verification')}
            </Button>
          </div>
        </FormSection>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<ShieldCheck className="w-5 h-5" />}
        title={pt('portal.verification.title', 'KYC & Document Verification')}
        subtitle={pt('portal.verification.subtitle', 'Verify member PAN, Aadhaar, Address Proof & Identity Compliance Queue.')}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((p) => !p)}
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => {
          exportRowsToExcel(reportHeaders, reportRows, 'SriRamCity_KYC_Verification');
          toast.success(`Exported ${reportRows.length} KYC record(s)`);
        }}
        onPrintReport={() =>
          printCorporateReport({
            title: tx('Member KYC & Document Verification Register'),
            subtitle: tx('PAN, Address Proof & Identity Compliance Queue'),
            filtersSummary: `Status: ${statusFilter} | Records: ${exportList.length}`,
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
        onSearchChange={setSearchQuery}
        searchPlaceholder={pt('portal.verification.search', 'Search Case ID, Customer ID, or Member Name...')}
        onClear={() => {
          setSearchQuery('');
          setStatusFilter('All');
          setSelectedIds([]);
        }}
        hasActiveFilters={Boolean(searchQuery || statusFilter !== 'All')}
      >
        <FilterSelect
          label={pt('portal.common.status', 'Status')}
          value={statusFilter}
          onChange={(v) => setStatusFilter(v as any)}
          allLabel={tx('All Statuses')}
          options={[
            { value: 'Pending Review', label: tx('Pending Review') },
            { value: 'Needs Update', label: tx('Needs Update') },
            { value: 'Verified', label: tx('Verified') },
            { value: 'Not Started', label: tx('Not Started') },
          ]}
        />
      </FilterBar>

      <BulkActionBar count={selectedIds.length} onClear={() => setSelectedIds([])} />

      <DataTable<VerificationCase>
        columns={columns}
        rows={paginated}
        rowKey={(c) => c.id}
        selectable
        selectedKeys={selectedIds}
        onSelectionChange={setSelectedIds}
        loading={loading}
        emptyTitle="No KYC verification cases found"
        actions={(c) => (
          <RowActions
            onView={() => handleOpenInspect(c)}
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
    </PageShell>
  );
};
