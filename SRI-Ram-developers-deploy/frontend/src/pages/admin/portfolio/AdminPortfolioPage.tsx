import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRightLeft, ChevronDown, ChevronRight, Crown, Eye, History, Search, Users } from 'lucide-react';
import {
  Button, DataTable, ErrorState, FilterBar, FilterSelect, KpiGrid, LoadingState, ModuleBanner, PageShell, Pagination,
  StatusBadge, usePt, type DataColumn, type KpiItem, type StatusTone,
} from '@/components/portal';
import { Drawer } from '@/components/common/Drawer';
import { Tabs } from '@/components/common/Tabs';
import {
  CapacityBar, CustomerDetailPanel, CustomerFilters, EMPTY_FILTERS, ExportButtons, KycBadge, OnboardingBar,
  RegistrationBadge, dateOrDash, errMsg, filtersToQuery, hasPerm, rangeInvalid, useDebounced, type FilterState,
} from '@/components/portfolio/PortfolioParts';
import { ReassignDialog, type ReassignTarget } from '@/components/portfolio/ReassignDialog';
import { useAuth } from '@/context/AuthContext';
import {
  adminPortfolioApi, LEADER_ACCOUNT_STATUSES, MAX_PAGE_SIZE,
  type AdminLeaderRow, type CustomerRow, type LeaderAccountStatus, type LedgerEntry,
} from '@/services/portfolioService';

const LEADER_TONE: Record<LeaderAccountStatus, StatusTone> = {
  ACTIVE: 'success', SUSPENDED: 'danger', REJECTED: 'danger', PENDING_VERIFICATION: 'warning', DRAFT: 'info',
};

const LeaderStatusBadge: React.FC<{ status: LeaderAccountStatus }> = ({ status }) => {
  const { pt } = usePt();
  return <StatusBadge status={status} tone={LEADER_TONE[status] ?? 'neutral'} label={pt(`portal.pf.lstatus.${status.toLowerCase()}`, status)} />;
};

interface Actions {
  canReassign: boolean;
  canExport: boolean;
  onView: (id: string) => void;
  onReassign: (c: CustomerRow) => void;
}

/** Customer table used by both the expanded Leader row and the cross-search tab. */
const customerColumns = (
  pt: ReturnType<typeof usePt>['pt'], withLeader: boolean,
): DataColumn<CustomerRow>[] => [
  { key: 'member_login_id', header: pt('portal.pf.memberId', 'Member ID'), render: (r) => <span className="font-mono text-xs">{r.member_login_id ?? '-'}</span> },
  { key: 'full_name', header: pt('portal.pf.name', 'Name'), render: (r) => <span className="font-semibold text-slate-900">{r.full_name}</span> },
  { key: 'mobile_masked', header: pt('portal.pf.mobile', 'Mobile'), hideBelow: 'sm', render: (r) => <span className="font-mono text-xs">{r.mobile_masked}</span> },
  ...(withLeader ? [{
    key: 'leader', header: pt('portal.pf.leader', 'Assigned Leader'), hideBelow: 'md' as const,
    render: (r: CustomerRow) => (r.leader
      ? <span className="text-xs"><span className="font-semibold">{r.leader.full_name ?? r.leader.login_id}</span> <span className="font-mono text-slate-600">{r.leader.reference_id}</span></span>
      : '-'),
  }] : []),
  { key: 'status', header: pt('portal.pf.status', 'Status'), render: (r) => <RegistrationBadge status={r.status} /> },
  { key: 'kyc', header: pt('portal.pf.kyc', 'KYC status'), hideBelow: 'md', render: (r) => <KycBadge status={r.kyc_status} /> },
  { key: 'onboarding', header: pt('portal.pf.onboarding', 'Onboarding progress'), hideBelow: 'lg', width: 150, render: (r) => <OnboardingBar progress={r.onboarding} compact /> },
  { key: 'registered_at', header: pt('portal.pf.registered', 'Registered'), hideBelow: 'xl', render: (r) => dateOrDash(r.registered_at) },
];

const rowActions = (pt: ReturnType<typeof usePt>['pt'], a: Actions) => (r: CustomerRow) => (
  <div className="flex items-center justify-end gap-1">
    <Button variant="ghost" size="sm" leftIcon={<Eye className="h-3.5 w-3.5" />} onClick={() => a.onView(r.id)}>{pt('portal.pf.view', 'View')}</Button>
    {a.canReassign && (
      <Button variant="ghost" size="sm" leftIcon={<ArrowRightLeft className="h-3.5 w-3.5" />} onClick={() => a.onReassign(r)}>{pt('portal.pf.reassign.short', 'Reassign')}</Button>
    )}
  </div>
);

// ---- Leader row: customers (lazy, paginated) ---------------------------------------------------
const LeaderCustomers: React.FC<{ leader: AdminLeaderRow; actions: Actions; panelId: string }> = ({ leader, actions, panelId }) => {
  const { pt } = usePt();
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const dq = useDebounced(filters.q);
  const applied = { ...filters, q: dq };
  const invalid = rangeInvalid(filters);
  const q = useQuery({
    queryKey: ['pf-admin-leader-customers', leader.id, applied, page, size],
    queryFn: () => adminPortfolioApi.leaderCustomers(leader.id, { ...filtersToQuery(applied), page, page_size: size }),
    enabled: !invalid,
    retry: 0,
    placeholderData: (prev) => prev,
  });
  return (
    <div id={panelId} className="space-y-3 bg-slate-50 p-3 sm:p-4">
      <CustomerFilters value={filters} onChange={(f) => { setFilters(f); setPage(1); }} />
      {actions.canExport && (
        <ExportButtons
          onExport={(f) => adminPortfolioApi.export(f, { ...filtersToQuery(applied), leader_id: leader.id })}
          hint={pt('portal.pf.exportLeader', 'Exports this Leader’s customers with the filters above.')}
        />
      )}
      <DataTable<CustomerRow>
        columns={customerColumns(pt, false)}
        rows={q.data?.items ?? []}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        error={q.isError ? errMsg(q.error, pt('portal.pf.listFail', 'Could not load customers.')) : null}
        onRetry={() => q.refetch()}
        emptyTitle={pt('portal.pf.admin.leaderEmpty', 'No customers assigned')}
        emptyDescription={pt('portal.pf.admin.leaderEmptyDesc', 'This Leader has no customers matching the filters.')}
        actionsHeader={pt('portal.common.actions', 'Actions')}
        actions={rowActions(pt, actions)}
        footer={(
          <Pagination currentPage={page} totalItems={q.data?.meta.total ?? 0} pageSize={size}
            onPageChange={setPage} onPageSizeChange={(n) => { setSize(Math.min(n, MAX_PAGE_SIZE)); setPage(1); }} pageSizeOptions={[10, 20, 50, 100]} />
        )}
      />
    </div>
  );
};

// ---- Leaders tab -------------------------------------------------------------------------------
const LeadersTab: React.FC<{ actions: Actions }> = ({ actions }) => {
  const { pt } = usePt();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<LeaderAccountStatus | ''>('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(50);
  const [openId, setOpenId] = useState<string | null>(null);
  const dq = useDebounced(search);
  const q = useQuery({
    queryKey: ['pf-admin-leaders', dq, status, page, size],
    queryFn: () => adminPortfolioApi.leaders({ q: dq, status, page, page_size: size }),
    retry: 0,
    placeholderData: (prev) => prev,
  });
  const rows = q.data?.items ?? [];

  return (
    <div className="space-y-3">
      <FilterBar
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder={pt('portal.pf.admin.searchLeaders', 'Leader name, login ID or reference')}
        onClear={() => { setSearch(''); setStatus(''); setPage(1); }}
        hasActiveFilters={search !== '' || status !== ''}
      >
        <FilterSelect
          label={pt('portal.pf.status', 'Status')}
          value={status}
          onChange={(v) => { setStatus(v as LeaderAccountStatus | ''); setPage(1); }}
          allLabel={pt('portal.onb.filter.all', 'All')}
          options={LEADER_ACCOUNT_STATUSES.map((s) => ({ value: s, label: pt(`portal.pf.lstatus.${s.toLowerCase()}`, s) }))}
        />
      </FilterBar>

      {q.isLoading && <LoadingState label={pt('portal.pf.loading', 'Loading')} />}
      {q.isError && <ErrorState message={errMsg(q.error, pt('portal.pf.listFail', 'Could not load.'))} onRetry={() => q.refetch()} />}

      {q.data && (
        <div className="portal-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <caption className="sr-only">{pt('portal.pf.admin.leadersCaption', 'Leaders with their assigned customer counts. Use the arrow to expand a Leader.')}</caption>
              <thead className="bg-slate-50 text-[11px] font-bold text-slate-600">
                <tr>
                  <th scope="col" className="w-10 px-3 py-2"><span className="sr-only">{pt('portal.pf.admin.expand', 'Expand')}</span></th>
                  <th scope="col" className="px-3 py-2">{pt('portal.pf.admin.leader', 'Leader')}</th>
                  <th scope="col" className="px-3 py-2">{pt('portal.pf.status', 'Status')}</th>
                  <th scope="col" className="px-3 py-2">{pt('portal.pf.kyc', 'KYC status')}</th>
                  <th scope="col" className="w-56 px-3 py-2">{pt('portal.pf.capacity', 'Capacity')}</th>
                  <th scope="col" className="px-3 py-2 text-right">{pt('portal.pf.admin.approved', 'Approved')}</th>
                  <th scope="col" className="px-3 py-2 text-right">{pt('portal.pf.admin.inProgress', 'In progress')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.length === 0 && (
                  <tr><td colSpan={7} className="px-3 py-8 text-center text-slate-500">{pt('portal.pf.admin.noLeaders', 'No Leaders match.')}</td></tr>
                )}
                {rows.map((l) => {
                  const open = openId === l.id;
                  const panelId = `leader-panel-${l.id}`;
                  const by = l.counts.by_status;
                  return (
                    <React.Fragment key={l.id}>
                      <tr className={open ? 'bg-brand-50/40' : 'hover:bg-slate-50'}>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            aria-expanded={open}
                            aria-controls={panelId}
                            aria-label={`${open ? pt('portal.pf.admin.collapse', 'Collapse') : pt('portal.pf.admin.expand', 'Expand')} ${l.full_name ?? l.login_id}`}
                            onClick={() => setOpenId(open ? null : l.id)}
                            className="rounded-md p-1 text-slate-700 hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                          >
                            {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </button>
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900">{l.full_name ?? '-'}</div>
                          <div className="font-mono text-xs text-slate-600">{l.login_id} / {l.reference_id}</div>
                        </td>
                        <td className="px-3 py-2"><LeaderStatusBadge status={l.status} /></td>
                        <td className="px-3 py-2 text-xs text-slate-700">{l.kyc_status}</td>
                        <td className="px-3 py-2"><CapacityBar used={l.counts.assigned_customers} limit={l.counts.capacity_limit} label={pt('portal.pf.admin.assigned', 'Assigned')} /></td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums">{by.APPROVED}</td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums">{by.DRAFT + by.PENDING_APPROVAL}</td>
                      </tr>
                      {open && (
                        <tr>
                          <td colSpan={7} className="p-0">
                            <LeaderCustomers leader={l} actions={actions} panelId={panelId} />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination currentPage={page} totalItems={q.data.meta.total} pageSize={size}
            onPageChange={setPage} onPageSizeChange={(n) => { setSize(Math.min(n, MAX_PAGE_SIZE)); setPage(1); }} pageSizeOptions={[25, 50, 100]} />
        </div>
      )}
    </div>
  );
};

// ---- Cross-search tab --------------------------------------------------------------------------
const SearchTab: React.FC<{ actions: Actions }> = ({ actions }) => {
  const { pt } = usePt();
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [leaderId, setLeaderId] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const dq = useDebounced(filters.q);
  const applied = { ...filters, q: dq };
  const invalid = rangeInvalid(filters);

  const leaderOptions = useQuery({
    queryKey: ['pf-admin-leaders', '', '', 1, 100],
    queryFn: () => adminPortfolioApi.leaders({ page: 1, page_size: 100 }),
    retry: 0,
    staleTime: 60_000,
  });
  const q = useQuery({
    queryKey: ['pf-admin-customers', applied, leaderId, page, size],
    queryFn: () => adminPortfolioApi.customers({ ...filtersToQuery(applied), leader_id: leaderId, page, page_size: size }),
    enabled: !invalid,
    retry: 0,
    placeholderData: (prev) => prev,
  });

  return (
    <div className="space-y-3">
      <CustomerFilters
        value={filters}
        onChange={(f) => { setFilters(f); setPage(1); }}
        placeholder={pt('portal.pf.admin.searchAll', 'Member ID, name, mobile digits (all Leaders)')}
      />
      <div className="flex flex-wrap items-end gap-3">
        <FilterSelect
          label={pt('portal.pf.admin.leader', 'Leader')}
          value={leaderId}
          onChange={(v) => { setLeaderId(v); setPage(1); }}
          allLabel={pt('portal.pf.admin.allLeaders', 'All Leaders')}
          options={(leaderOptions.data?.items ?? []).map((l) => ({ value: l.id, label: `${l.full_name ?? l.login_id} (${l.reference_id})` }))}
        />
        {actions.canExport && (
          <ExportButtons
            onExport={(f) => adminPortfolioApi.export(f, { ...filtersToQuery(applied), leader_id: leaderId })}
            hint={pt('portal.pf.exportAll', 'Exports every customer matching the filters (masked).')}
          />
        )}
      </div>
      <DataTable<CustomerRow>
        columns={customerColumns(pt, true)}
        rows={q.data?.items ?? []}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        error={q.isError ? errMsg(q.error, pt('portal.pf.listFail', 'Could not load customers.')) : null}
        onRetry={() => q.refetch()}
        emptyTitle={pt('portal.pf.admin.searchEmpty', 'No customers match')}
        emptyDescription={pt('portal.pf.admin.searchEmptyDesc', 'Try a different Member ID, name or filter.')}
        actionsHeader={pt('portal.common.actions', 'Actions')}
        actions={rowActions(pt, actions)}
        footer={(
          <Pagination currentPage={page} totalItems={q.data?.meta.total ?? 0} pageSize={size}
            onPageChange={setPage} onPageSizeChange={(n) => { setSize(Math.min(n, MAX_PAGE_SIZE)); setPage(1); }} pageSizeOptions={[10, 20, 50, 100]} />
        )}
      />
    </div>
  );
};

// ---- Ledger tab --------------------------------------------------------------------------------
const LeaderCell: React.FC<{ l: LedgerEntry['from_leader'] }> = ({ l }) => (
  <span className="text-xs">
    <span className="font-semibold">{l.full_name ?? l.login_id ?? l.id.slice(0, 8)}</span>{' '}
    {l.reference_id && <span className="font-mono text-slate-600">{l.reference_id}</span>}
  </span>
);

export const ledgerColumns = (pt: ReturnType<typeof usePt>['pt']): DataColumn<LedgerEntry>[] => [
  { key: 'created_at', header: pt('portal.pf.date', 'Date'), render: (r) => dateOrDash(r.created_at) },
  { key: 'from', header: pt('portal.pf.ledger.from', 'From Leader'), render: (r) => <LeaderCell l={r.from_leader} /> },
  { key: 'to', header: pt('portal.pf.ledger.to', 'To Leader'), render: (r) => <LeaderCell l={r.to_leader} /> },
  { key: 'reason', header: pt('portal.pf.reassign.reason', 'Reason'), hideBelow: 'md', wrap: true, render: (r) => <span className="text-xs">{r.reason}</span> },
  { key: 'approval_reference', header: pt('portal.pf.reassign.approvalRef', 'Admin approval reference'), hideBelow: 'sm', render: (r) => <span className="font-mono text-xs">{r.approval_reference}</span> },
  { key: 'approved_by', header: pt('portal.pf.ledger.by', 'Approved by'), hideBelow: 'lg', render: (r) => r.approved_by.full_name ?? r.approved_by.login_id ?? '-' },
];

const LedgerTab: React.FC = () => {
  const { pt } = usePt();
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const q = useQuery({
    queryKey: ['pf-admin-ledger', page, size],
    queryFn: () => adminPortfolioApi.ledger(page, size),
    retry: 0,
    placeholderData: (prev) => prev,
  });
  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-600">
        {pt('portal.pf.ledger.note', 'Every reassignment is recorded here permanently. Entries cannot be edited or deleted, not even by Admin.')}
      </p>
      <DataTable<LedgerEntry>
        columns={ledgerColumns(pt)}
        rows={q.data?.items ?? []}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        error={q.isError ? errMsg(q.error, pt('portal.pf.listFail', 'Could not load.')) : null}
        onRetry={() => q.refetch()}
        emptyTitle={pt('portal.pf.ledger.empty', 'No reassignments yet')}
        emptyDescription={pt('portal.pf.ledger.emptyDesc', 'Reassignments made by Admin will be listed here.')}
        footer={(
          <Pagination currentPage={page} totalItems={q.data?.meta.total ?? 0} pageSize={size}
            onPageChange={setPage} onPageSizeChange={(n) => { setSize(Math.min(n, MAX_PAGE_SIZE)); setPage(1); }} pageSizeOptions={[20, 50, 100]} />
        )}
      />
    </div>
  );
};

// ---- Customer drawer ---------------------------------------------------------------------------
const CustomerDrawer: React.FC<{ id: string | null; onClose: () => void; canReassign: boolean; onReassign: (c: ReassignTarget) => void }> = ({
  id, onClose, canReassign, onReassign,
}) => {
  const { pt } = usePt();
  const detail = useQuery({ queryKey: ['pf-admin-customer', id], queryFn: () => adminPortfolioApi.customer(id as string), enabled: !!id, retry: 0 });
  const history = useQuery({ queryKey: ['pf-admin-history', id], queryFn: () => adminPortfolioApi.customerHistory(id as string, 1, 20), enabled: !!id, retry: 0 });
  const d = detail.data;
  return (
    <Drawer
      isOpen={!!id}
      onClose={onClose}
      title={d?.full_name ?? pt('portal.pf.detail', 'Customer details')}
      subtitle={d?.member_login_id ?? undefined}
      width="2xl"
    >
      {detail.isLoading && <LoadingState bare label={pt('portal.pf.loading', 'Loading')} />}
      {detail.isError && <ErrorState bare message={errMsg(detail.error, pt('portal.pf.detailFail', 'Customer not found.'))} onRetry={() => detail.refetch()} />}
      {d && (
        <CustomerDetailPanel
          detail={d}
          footer={(
            <>
              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <History aria-hidden className="h-4 w-4 text-brand-700" />
                  {pt('portal.pf.admin.history', 'Reassignment history')}
                  <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold tabular-nums">{history.data?.meta.total ?? 0}</span>
                </h3>
                {history.isError && <p role="alert" className="mt-2 text-xs text-rose-700">{errMsg(history.error, pt('portal.pf.listFail', 'Could not load.'))}</p>}
                {history.data && history.data.items.length === 0 && <p className="mt-2 text-xs text-slate-500">{pt('portal.pf.admin.noHistory', 'This customer has never been reassigned.')}</p>}
                <ul className="mt-2 divide-y divide-slate-100">
                  {history.data?.items.map((h) => (
                    <li key={h.id} className="py-2 text-xs">
                      <div className="flex flex-wrap items-center gap-1 font-semibold text-slate-900">
                        <LeaderCell l={h.from_leader} /> <span aria-hidden>→</span><span className="sr-only">{pt('portal.pf.ledger.to', 'To Leader')}</span> <LeaderCell l={h.to_leader} />
                        <span className="ml-auto font-normal text-slate-500">{dateOrDash(h.created_at)}</span>
                      </div>
                      <div className="mt-0.5 text-slate-700">{h.reason}</div>
                      <div className="font-mono text-slate-500">{h.approval_reference}</div>
                    </li>
                  ))}
                </ul>
              </section>
              {canReassign && (
                <Button variant="danger" leftIcon={<ArrowRightLeft className="h-4 w-4" />}
                  onClick={() => onReassign({ id: d.id, full_name: d.full_name, member_login_id: d.member_login_id, leader: d.leader })}>
                  {pt('portal.pf.reassign.title', 'Reassign customer')}
                </Button>
              )}
            </>
          )}
        />
      )}
    </Drawer>
  );
};

// ---- Page --------------------------------------------------------------------------------------
type TabId = 'leaders' | 'search' | 'ledger';

/**
 * Admin master view. Needs portfolio:read_all (reassign: portfolio:reassign, export: portfolio:export).
 * Button visibility below is a convenience; the API refuses every call the signed-in Admin is not permitted.
 */
export const AdminPortfolioPage: React.FC = () => {
  const { pt } = usePt();
  const { permissions } = useAuth();
  const [tab, setTab] = useState<TabId>('leaders');
  const [viewId, setViewId] = useState<string | null>(null);
  const [reassign, setReassign] = useState<ReassignTarget | null>(null);

  const summary = useQuery({ queryKey: ['pf-admin-summary'], queryFn: adminPortfolioApi.summary, retry: 0 });
  const s = summary.data;

  const actions: Actions = {
    canReassign: hasPerm(permissions, 'portfolio:reassign'),
    canExport: hasPerm(permissions, 'portfolio:export'),
    onView: setViewId,
    onReassign: (c) => setReassign({ id: c.id, full_name: c.full_name, member_login_id: c.member_login_id, leader: c.leader }),
  };

  const kpis: KpiItem[] = [
    { id: 'leaders', label: pt('portal.pf.admin.kpi.leaders', 'Leaders'), value: s?.total_leaders ?? 0,
      sub: pt('portal.pf.admin.kpi.active', '{n} active', { n: s?.leaders_by_status?.ACTIVE ?? 0 }), icon: Crown, accent: 'brand' },
    { id: 'customers', label: pt('portal.pf.kpi.assigned', 'Assigned customers'), value: s?.assigned_customers ?? 0,
      sub: pt('portal.pf.admin.kpi.countsNote', 'Draft, pending and approved'), icon: Users, accent: 'teal' },
    { id: 'approved', label: pt('portal.pf.kpi.approved', 'Approved'), value: s?.customers_by_status?.APPROVED ?? 0,
      sub: pt('portal.pf.admin.kpi.pendingNote', '{n} awaiting approval', { n: s?.customers_by_status?.PENDING_APPROVAL ?? 0 }), icon: Search, accent: 'blue' },
    { id: 'full', label: pt('portal.pf.admin.kpi.full', 'Leaders at capacity'), value: s?.leaders_at_capacity ?? 0,
      sub: pt('portal.pf.kpi.ofMax', 'of {max} allowed', { max: s?.capacity_limit ?? 128 }), icon: ArrowRightLeft, accent: 'amber' },
  ];

  return (
    <PageShell>
      <ModuleBanner
        icon={<Crown className="h-6 w-6" />}
        title={pt('portal.pf.admin.title', 'Customer Portfolio Master View')}
        subtitle={pt('portal.pf.admin.subtitle', 'Every Leader and their assigned customers. Customers can be moved only with a reason and a permanent record.')}
      />
      {summary.isError
        ? <ErrorState message={errMsg(summary.error, pt('portal.pf.admin.noAccess', 'Could not load the portfolio summary.'))} onRetry={() => summary.refetch()} />
        : <KpiGrid items={kpis} />}

      <Tabs
        activeTab={tab}
        onChange={(id) => setTab(id as TabId)}
        tabs={[
          { id: 'leaders', label: pt('portal.pf.admin.tab.leaders', 'Leaders'), icon: <Crown className="h-4 w-4" />, badge: s?.total_leaders },
          { id: 'search', label: pt('portal.pf.admin.tab.search', 'Search all customers'), icon: <Search className="h-4 w-4" /> },
          { id: 'ledger', label: pt('portal.pf.admin.tab.ledger', 'Reassignment ledger'), icon: <History className="h-4 w-4" /> },
        ]}
      />
      <div role="tabpanel">
        {tab === 'leaders' && <LeadersTab actions={actions} />}
        {tab === 'search' && <SearchTab actions={actions} />}
        {tab === 'ledger' && <LedgerTab />}
      </div>

      <CustomerDrawer id={viewId} onClose={() => setViewId(null)} canReassign={actions.canReassign} onReassign={setReassign} />
      <ReassignDialog customer={reassign} onClose={() => setReassign(null)} />
    </PageShell>
  );
};

export default AdminPortfolioPage;
