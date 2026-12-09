import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  CheckCircle2,
  FileCheck2,
  ShieldAlert,
  UserCheck,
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
import { auditService } from '@/services/auditService';
import { AuditLog } from '@/types';
import { formatDateTime } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';

export const AuditLogsPage: React.FC = () => {
  const { pt, tx } = usePt();
  const toast = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState('All');
  const [actionFilter, setActionFilter] = useState('All');
  const [searchOpen, setSearchOpen] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inspectLog, setInspectLog] = useState<AuditLog | null>(null);
  const [reportMode, setReportMode] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadLogs = async () => {
    setLoading(true);
    const data = await auditService.getLogs({
      module: moduleFilter,
      action: actionFilter,
      search: searchQuery,
    });
    setLogs(data);
    setSelectedIds([]);
    setLoading(false);
  };

  useEffect(() => {
    loadLogs();
  }, [moduleFilter, actionFilter, searchQuery]);

  useEffect(() => {
    setPage(1);
  }, [moduleFilter, actionFilter, searchQuery, pageSize]);

  const successCount = logs.filter((l) => l.status === 'Success').length;
  const approveCount = logs.filter((l) => l.action === 'APPROVE').length;
  const loginCount = logs.filter((l) => l.action === 'LOGIN').length;
  const alertCount = logs.filter((l) => l.status !== 'Success').length;

  const totalPages = Math.max(1, Math.ceil(logs.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = logs.slice((safePage - 1) * pageSize, safePage * pageSize);

  const exportList = useMemo(
    () => (selectedIds.length > 0 ? logs.filter((l) => selectedIds.includes(l.id)) : logs),
    [logs, selectedIds]
  );

  const reportHeaders = [
    tx('Audit ID'),
    tx('Timestamp'),
    tx('Actor User'),
    tx('Role'),
    tx('Action'),
    tx('Module'),
    tx('Event Description'),
    tx('IP Address'),
    tx('Outcome'),
  ];

  const reportRows: Array<Array<string | number>> = exportList.map((l) => [
    l.id,
    formatDateTime(l.date),
    l.user,
    l.userRole,
    l.action,
    l.module,
    l.description,
    l.ipAddress,
    l.status,
  ]);

  const kpiItems = [
    {
      id: 'all',
      label: pt('portal.audit.kpi.total', 'Total Events Logged'),
      value: logs.length,
      sub: 'Filtered audit stream',
      icon: Activity,
      accent: 'brand' as const,
      isActive: actionFilter === 'All',
      onClick: () => setActionFilter('All'),
    },
    {
      id: 'success',
      label: pt('portal.audit.kpi.verified', 'Verified Operations'),
      value: successCount,
      sub: 'Completed cleanly',
      icon: CheckCircle2,
      accent: 'teal' as const,
    },
    {
      id: 'approvals',
      label: pt('portal.audit.kpi.approvals', 'Sign-Off Approvals'),
      value: approveCount,
      sub: 'Sanctioned vouchers',
      icon: FileCheck2,
      accent: 'amber' as const,
      isActive: actionFilter === 'APPROVE',
      onClick: () => setActionFilter(actionFilter === 'APPROVE' ? 'All' : 'APPROVE'),
    },
    {
      id: 'logins',
      label: pt('portal.audit.kpi.logins', 'Session Logins'),
      value: loginCount,
      sub: 'Portal auth trail',
      icon: UserCheck,
      accent: 'slate' as const,
      isActive: actionFilter === 'LOGIN',
      onClick: () => setActionFilter(actionFilter === 'LOGIN' ? 'All' : 'LOGIN'),
    },
    {
      id: 'alerts',
      label: pt('portal.audit.kpi.alerts', 'Warnings & Flags'),
      value: alertCount,
      sub: 'Security exceptions',
      icon: ShieldAlert,
      accent: 'rose' as const,
    },
  ];

  const columns: DataColumn<AuditLog>[] = [
    {
      key: 'id',
      header: pt('portal.audit.th.idTime', 'Audit ID & Timestamp'),
      width: '170px',
      render: (l) => (
        <div>
          <span className="inline-block px-2 py-0.5 rounded bg-brand-50 border border-brand-200 font-mono font-bold text-[11px] text-brand-800">
            {l.id}
          </span>
          <div className="text-[10.5px] font-mono text-slate-600 mt-1">{formatDateTime(l.date)}</div>
        </div>
      ),
    },
    {
      key: 'user',
      header: pt('portal.audit.th.actor', 'Actor & Role'),
      render: (l) => (
        <div>
          <div className="font-bold text-slate-950 text-[13px]">{l.user}</div>
          <div className="text-[11px] font-semibold text-slate-600">{l.userRole}</div>
        </div>
      ),
    },
    {
      key: 'action',
      header: pt('portal.audit.th.action', 'Action & Module'),
      width: '150px',
      render: (l) => (
        <div>
          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
            {l.action}
          </span>
          <div className="text-[11px] font-medium text-slate-600 mt-0.5">{l.module}</div>
        </div>
      ),
    },
    {
      key: 'description',
      header: pt('portal.audit.th.desc', 'Event Description'),
      wrap: true,
      render: (l) => <span className="text-xs text-slate-800">{l.description}</span>,
    },
    {
      key: 'status',
      header: pt('portal.audit.th.outcome', 'Outcome'),
      align: 'center',
      width: '110px',
      render: (l) => <StatusBadge status={l.status} />,
    },
  ];

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title={tx('System Audit & Compliance Activity Report')}
        subtitle={tx('Immutable Governance Trail & Security Event Register')}
        reportCode={`AUD-LOG-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        filtersSummary={`Module: ${moduleFilter} | Action: ${actionFilter}`}
        kpis={kpiItems.map((k) => ({ label: k.label, value: k.value }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="SriRamCity_Audit_Logs"
        onBack={() => setReportMode(false)}
      />
    );
  }

  if (inspectLog) {
    return (
      <PageShell>
        <FormHeader
          icon={<ShieldAlert />}
          title={`Audit Log Event — ${inspectLog.id}`}
          subtitle={`${inspectLog.module} • ${inspectLog.action}`}
          refNo={inspectLog.id}
          onBack={() => setInspectLog(null)}
          actions={<StatusBadge status={inspectLog.status} />}
        />
        <FormSection title={tx('Event Details')} icon={<Activity />} columns={3}>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold uppercase text-slate-500">{tx('Actor User')}</div>
            <div className="text-sm font-bold text-slate-900 mt-1">{inspectLog.user} ({inspectLog.userRole})</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold uppercase text-slate-500">{tx('Timestamp')}</div>
            <div className="text-sm font-mono font-semibold text-slate-800 mt-1">{formatDateTime(inspectLog.date)}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold uppercase text-slate-500">{tx('IP Address')}</div>
            <div className="text-sm font-mono font-semibold text-slate-800 mt-1">{inspectLog.ipAddress}</div>
          </div>
          <div className="md:col-span-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold uppercase text-slate-500">{tx('Description')}</div>
            <div className="text-sm text-slate-900 mt-1">{inspectLog.description}</div>
          </div>
          <div className="md:col-span-3 flex justify-end">
            <Button variant="outline" onClick={() => setInspectLog(null)}>
              {tx('Back to Audit Stream')}
            </Button>
          </div>
        </FormSection>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<ShieldAlert className="w-5 h-5" />}
        title={pt('portal.audit.title', 'Audit & Activity Logs')}
        subtitle={pt('portal.audit.subtitle', 'Immutable governance trail of every approval, edit, login & security action.')}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((p) => !p)}
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => {
          exportRowsToExcel(reportHeaders, reportRows, 'SriRamCity_Audit_Logs');
          toast.success(`Exported ${reportRows.length} audit log(s)`);
        }}
        onPrintReport={() =>
          printCorporateReport({
            title: tx('System Audit & Compliance Activity Log'),
            filtersSummary: `Module: ${moduleFilter} | Action: ${actionFilter}`,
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
        searchPlaceholder={pt('portal.audit.search', 'Search actor, description, or audit ID...')}
        onClear={() => {
          setSearchQuery('');
          setModuleFilter('All');
          setActionFilter('All');
          setSelectedIds([]);
        }}
        hasActiveFilters={Boolean(searchQuery || moduleFilter !== 'All' || actionFilter !== 'All')}
      >
        <FilterSelect
          label={pt('portal.audit.filter.module', 'Module')}
          value={moduleFilter}
          onChange={setModuleFilter}
          allLabel={tx('All Modules')}
          options={[
            { value: 'Customers', label: 'Customers' },
            { value: 'Investments', label: 'Investments' },
            { value: 'Payments', label: tx('Payments') },
            { value: 'Land', label: 'Land' },
            { value: 'Users', label: 'Users' },
            { value: 'Auth', label: 'Auth' },
          ]}
        />
        <FilterSelect
          label={pt('portal.audit.filter.action', 'Action')}
          value={actionFilter}
          onChange={setActionFilter}
          allLabel={tx('All Actions')}
          options={[
            { value: 'CREATE', label: 'CREATE' },
            { value: 'UPDATE', label: 'UPDATE' },
            { value: 'APPROVE', label: 'APPROVE' },
            { value: 'REJECT', label: 'REJECT' },
            { value: 'DELETE', label: 'DELETE' },
            { value: 'LOGIN', label: 'LOGIN' },
          ]}
        />
      </FilterBar>

      <BulkActionBar count={selectedIds.length} onClear={() => setSelectedIds([])} />

      <DataTable<AuditLog>
        columns={columns}
        rows={paginated}
        rowKey={(l) => l.id}
        selectable
        selectedKeys={selectedIds}
        onSelectionChange={setSelectedIds}
        loading={loading}
        emptyTitle="No audit events found"
        actions={(l) => <RowActions onView={() => setInspectLog(l)} />}
        footer={
          <Pagination
            currentPage={safePage}
            totalItems={logs.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        }
      />
    </PageShell>
  );
};
