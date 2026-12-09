import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Eye, GitFork, IndianRupee, Users, Wallet, UserCheck } from 'lucide-react';
import {
  Button, DataTable, ErrorState, FilterBar, FilterSelect, KpiGrid, LoadingState, ModuleBanner, PageShell, Pagination, StatusBadge, usePt,
  type DataColumn, type KpiItem,
} from '@/components/portal';
import { Drawer } from '@/components/common/Drawer';
import { Panel, StatusBars, type BarItem } from '@/components/dashboard/DashKit';
import { HEALTH_BAR, HealthBadge, MemberDetailPanel, ReceiptButton, TeamTreeView, dateOrDash, inr, useHealthLabel } from '@/components/leader/TeamParts';
import { LeaderTeamDiagram } from '@/components/leader/LeaderTeamDiagram';
import { TeamDirectory } from '@/components/leader/TeamDirectory';
import { useDebounced } from '@/components/portfolio/PortfolioParts';
import {
  PAYMENT_HEALTHS, leaderTeamApi, type ActivityPerson, type TeamPaymentItem, type TeamPaymentRow,
} from '@/services/leaderTeamService';
import { cn } from '@/utils/cn';

type Tab = 'diagram' | 'tree' | 'directory' | 'payments' | 'activity';
const errText = (e: unknown, fallback: string): string => (e instanceof Error && e.message ? e.message : fallback);

/**
 * Leader portal - My Team.
 * ONE source: the Phase 19 binary tree (member_registrations). Click any member to open their details, upline,
 * bookings, payment schedule, payments and receipt numbers. Read-only: nothing here changes a placement or a payment.
 */
export const LeaderTeamPage: React.FC = () => {
  const { pt } = usePt();
  const healthLabel = useHealthLabel();
  const [tab, setTab] = useState<Tab>('diagram');
  const [openId, setOpenId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [expand, setExpand] = useState({ depth: 2, version: 0 });
  const [health, setHealth] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const debounced = useDebounced(search);

  const tree = useQuery({ queryKey: ['team-tree'], queryFn: leaderTeamApi.tree, retry: 0 });
  const table = useQuery({
    queryKey: ['team-payments', health, debounced, page, pageSize],
    queryFn: () => leaderTeamApi.payments({ health, q: debounced, page, page_size: pageSize }),
    enabled: tab === 'payments', retry: 0, placeholderData: (prev) => prev,
  });
  const recent = useQuery({ queryKey: ['team-payment-list'], queryFn: leaderTeamApi.memberPayments, enabled: tab === 'payments', retry: 0 });
  const activity = useQuery({ queryKey: ['team-activity'], queryFn: leaderTeamApi.activity, enabled: tab === 'activity', retry: 0 });
  const detail = useQuery({
    queryKey: ['team-member', openId], queryFn: () => leaderTeamApi.member(openId as string), enabled: !!openId, retry: 0,
  });

  const t = tree.data;
  const money = t?.money_visible ?? true;
  const h = t?.summary.health;
  const needle = tab === 'tree' ? debounced.trim().toLowerCase() : '';

  const kpis: KpiItem[] = useMemo(() => {
    if (!t) return [];
    const s = t.summary;
    const base: KpiItem[] = [
      { id: 'members', label: pt('portal.team.kpi.members', 'Members in my tree'), value: s.members, sub: pt('portal.pf.kpi.ofMax', 'of {max} allowed', { max: s.capacity }), icon: Users, accent: 'brand' },
      { id: 'overdue', label: pt('portal.team.kpi.overdueMembers', 'Members with overdue payment'), value: s.health.OVERDUE, sub: pt('portal.team.kpi.overdueSub', 'Call these first'), icon: AlertTriangle, accent: s.health.OVERDUE ? 'amber' : 'teal',
        onClick: () => { setTab('payments'); setHealth('OVERDUE'); setPage(1); } },
    ];
    if (t.money_visible) {
      base.splice(1, 0,
        { id: 'collected', label: pt('portal.team.kpi.collected', 'Collected from my team'), value: inr(s.collected_total), sub: pt('portal.team.kpi.collectedSub', 'Verified payments'), icon: IndianRupee, accent: 'teal' },
        { id: 'balance', label: pt('portal.team.kpi.balance', 'Still to be paid'), value: inr(s.balance_total), sub: `${pt('portal.team.col.overdue', 'Overdue amount')}: ${inr(s.overdue_total)}`, icon: Wallet, accent: 'blue' });
    }
    base.push({ id: 'waiting', label: pt('portal.team.kpi.waiting', 'Waiting for approval'), value: s.waiting_for_approval, sub: pt('portal.team.kpi.waitingSub', 'Not in the tree yet'), icon: UserCheck, accent: 'amber' });
    return base;
  }, [t, pt]);

  const healthBars: BarItem[] = h ? PAYMENT_HEALTHS.map((k) => ({ key: k, label: healthLabel(k), value: h[k], barClass: HEALTH_BAR[k] })) : [];

  const payCols: DataColumn<TeamPaymentRow>[] = [
    { key: 'name', header: pt('portal.pf.name', 'Name'), render: (r) => (<div><div className="font-semibold text-slate-900">{r.full_name}</div><div className="font-mono text-[10px] text-slate-500">{r.member_login_id ?? '-'}</div></div>) },
    { key: 'level', header: pt('portal.team.tree.level', 'Level'), hideBelow: 'sm', align: 'center', render: (r) => `${r.level}${r.side ? ` · ${r.side === 'LEFT' ? 'L' : 'R'}` : ''}` },
    { key: 'health', header: pt('portal.team.col.health', 'Payment status'), render: (r) => <HealthBadge health={r.health} /> },
    ...(table.data?.money_visible ?? money ? [
      { key: 'agreed', header: pt('portal.team.col.agreed', 'Agreed'), align: 'right' as const, hideBelow: 'md' as const, render: (r: TeamPaymentRow) => inr(r.agreed) },
      { key: 'paid', header: pt('portal.team.col.paid', 'Paid'), align: 'right' as const, render: (r: TeamPaymentRow) => <span className="font-semibold text-emerald-700">{inr(r.paid)}</span> },
      { key: 'balance', header: pt('portal.team.col.balance', 'Balance'), align: 'right' as const, hideBelow: 'sm' as const, render: (r: TeamPaymentRow) => inr(r.balance) },
      { key: 'overdue', header: pt('portal.team.col.overdue', 'Overdue amount'), align: 'right' as const, hideBelow: 'lg' as const, render: (r: TeamPaymentRow) => (r.overdue_count > 0 ? <span className="font-bold text-rose-700">{inr(r.overdue_amount)}</span> : '-') },
    ] : []),
    { key: 'last', header: pt('portal.team.col.lastPayment', 'Last payment'), hideBelow: 'lg', render: (r) => dateOrDash(r.last_payment_at) },
    { key: 'next', header: pt('portal.team.col.nextDue', 'Next due'), hideBelow: 'xl', render: (r) => dateOrDash(r.next_due_date) },
  ];

  const recentCols: DataColumn<TeamPaymentItem>[] = [
    { key: 'date', header: pt('portal.team.detail.date', 'Date'), render: (r) => dateOrDash(r.date) },
    { key: 'name', header: pt('portal.pf.name', 'Name'), render: (r) => (<div><div className="font-semibold text-slate-900">{r.member_name}</div><div className="font-mono text-[10px] text-slate-500">{r.member_login_id ?? '-'}</div></div>) },
    { key: 'amount', header: pt('portal.dash.mem2.led.amt', 'Amount'), align: 'right', render: (r) => <span className="font-semibold tabular-nums">{inr(r.amount)}</span> },
    { key: 'status', header: pt('portal.dash.mem2.led.status', 'Status'), hideBelow: 'sm', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'receipt', header: pt('portal.dash.mem2.led.rec', 'Receipt'), render: (r) => (r.receipt_available
      ? (<div className="flex flex-col items-start gap-1"><span className="font-mono text-[10px] text-slate-600">{r.receipt_number}</span><ReceiptButton paymentId={r.id} receiptNumber={r.receipt_number} /></div>)
      : <span className="text-[11px] text-slate-400">{pt('portal.team.rcpt.none', 'After verification')}</span>) },
  ];

  const actCols: DataColumn<ActivityPerson>[] = [
    { key: 'name', header: pt('portal.pf.name', 'Name'), render: (r) => (<div><div className="font-semibold text-slate-900">{r.full_name}</div><div className="font-mono text-[10px] text-slate-500">{r.member_login_id ?? '-'}</div></div>) },
    { key: 'active', header: pt('portal.team.act.state', 'Activity'), render: (r) => (
      <StatusBadge status={r.active ? 'active' : 'inactive'} tone={r.active ? 'success' : 'warning'}
        label={r.active ? pt('portal.team.act.active', 'Active') : r.has_account && !r.last_login_at ? pt('portal.team.act.never', 'Never logged in') : pt('portal.team.act.inactive', 'Inactive')} />) },
    { key: 'login', header: pt('portal.team.detail.lastLogin', 'Last login'), hideBelow: 'sm', render: (r) => dateOrDash(r.last_login_at) },
    { key: 'bookings', header: pt('portal.team.act.bookings', 'Bookings'), align: 'center', hideBelow: 'md', render: (r) => r.bookings },
    { key: 'visits', header: pt('portal.team.act.visits', 'Site visits'), align: 'center', hideBelow: 'md', render: (r) => r.site_visits },
    { key: 'pending', header: pt('portal.team.act.pending', 'Payments awaiting verification'), align: 'center', hideBelow: 'lg', render: (r) => r.pending_payments },
    { key: 'health', header: pt('portal.team.col.health', 'Payment status'), render: (r) => <HealthBadge health={r.health} /> },
  ];

  if (tree.isLoading) return <PageShell><LoadingState label={pt('portal.team.loading', 'Loading your team')} /></PageShell>;

  const tabBtn = (id: Tab, label: string) => (
    <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
      className={cn('rounded-lg px-4 py-2 text-xs font-bold transition', tab === id ? 'bg-emerald-800 text-white shadow' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50')}>
      {label}
    </button>
  );

  return (
    <PageShell>
      <ModuleBanner icon={<GitFork className="h-6 w-6" />} title={pt('portal.team.title', 'My Team')}
        subtitle={pt('portal.team.subtitle', 'Your binary tree, each member\'s payments and receipts, and who needs a follow-up. Read-only.')} />

      {tree.isError || !t ? (
        <ErrorState message={errText(tree.error, pt('portal.team.err', 'Could not load your team.'))} onRetry={() => tree.refetch()} />
      ) : (
        <>
          <KpiGrid items={kpis} />

          <div className="grid gap-4 lg:grid-cols-3">
            <Panel title={pt('portal.team.health.title', 'Payment status of my members')} hint={pt('portal.team.health.hint', 'Overdue = a scheduled payment date has passed and money is still pending')} className="lg:col-span-1">
              <StatusBars items={healthBars} emptyText={pt('portal.team.empty', 'No members are placed in your tree yet.')} />
            </Panel>
            <div className="space-y-3 lg:col-span-2">
              <div role="tablist" className="flex flex-wrap gap-2">
                {tabBtn('diagram', pt('portal.team.tab.diagram', 'Diagram'))}
                {tabBtn('tree', pt('portal.team.tab.list', 'List'))}
                {tabBtn('directory', pt('portal.team.tab.directory', 'All members'))}
                {tabBtn('payments', pt('portal.team.tab.payments', 'Member payments'))}
                {tabBtn('activity', pt('portal.team.tab.activity', 'Downline activity'))}
              </div>
              {tab === 'activity' && activity.data && (
                <p className="text-xs text-slate-600">
                  {pt('portal.team.act.summary', '{a} of {n} members logged in during the last {d} days. {x} have never logged in.', { a: activity.data.active_members, n: activity.data.members, d: activity.data.window_days, x: activity.data.never_logged_in })}
                </p>
              )}
            </div>
          </div>

          {tab === 'diagram' && (
            t.children.length === 0
              ? <p className="py-8 text-center text-sm text-slate-500">{pt('portal.team.empty', 'No members are placed in your tree yet.')}</p>
              : <LeaderTeamDiagram tree={t} onOpenMember={setOpenId} />
          )}

          {tab === 'directory' && <TeamDirectory onOpenMember={setOpenId} />}

          {tab === 'tree' && (
            <section className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 shadow-sm">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-[200px] flex-1">
                  <FilterBar search={search} onSearchChange={setSearch} searchPlaceholder={pt('portal.team.tree.search', 'Find a member by name or ID')} onClear={() => setSearch('')} />
                </div>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setExpand((v) => ({ depth: 9, version: v.version + 1 }))}>{pt('portal.team.tree.expand', 'Open all')}</Button>
                  <Button variant="secondary" size="sm" onClick={() => setExpand((v) => ({ depth: 0, version: v.version + 1 }))}>{pt('portal.team.tree.collapse', 'Close all')}</Button>
                </div>
              </div>
              {t.children.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">{pt('portal.team.empty', 'No members are placed in your tree yet.')}</p>
              ) : (
                <div key={`${expand.version}-${needle ? 'f' : 'n'}`}>
                  <TeamTreeView nodes={t.children} openDepth={needle ? 9 : expand.depth} needle={needle} selected={openId} showMoney={money} onSelect={setOpenId} />
                </div>
              )}
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                {PAYMENT_HEALTHS.map((k) => (<span key={k} className="inline-flex items-center gap-1.5"><span className={cn('h-2 w-2 rounded-full', HEALTH_BAR[k])} />{healthLabel(k)}</span>))}
              </p>
            </section>
          )}

          {tab === 'payments' && (
            <section className="space-y-3">
              <FilterBar search={search} onSearchChange={(v) => { setSearch(v); setPage(1); }} searchPlaceholder={pt('portal.team.tree.search', 'Find a member by name or ID')}
                hasActiveFilters={!!health || !!search} onClear={() => { setSearch(''); setHealth(''); setPage(1); }}>
                <FilterSelect label={pt('portal.team.col.health', 'Payment status')} value={health} onChange={(v) => { setHealth(v); setPage(1); }}
                  allLabel={pt('portal.team.filter.all', 'All')} options={PAYMENT_HEALTHS.map((k) => ({ value: k, label: healthLabel(k) }))} />
              </FilterBar>
              <DataTable<TeamPaymentRow>
                columns={payCols} rows={table.data?.items ?? []} rowKey={(r) => r.registration_id} loading={table.isLoading}
                error={table.isError ? errText(table.error, pt('portal.team.err', 'Could not load your team.')) : null} onRetry={() => table.refetch()}
                emptyTitle={pt('portal.team.pay.empty', 'No members match')} emptyDescription={pt('portal.team.pay.emptyDesc', 'Change the filters above.')}
                onRowClick={(r) => setOpenId(r.registration_id)} actionsHeader={pt('portal.common.actions', 'Actions')}
                actions={(r) => (<Button variant="ghost" size="sm" leftIcon={<Eye className="h-3.5 w-3.5" />} onClick={() => setOpenId(r.registration_id)}>{pt('portal.pf.view', 'View')}</Button>)}
                footer={(<Pagination currentPage={page} totalItems={table.data?.total ?? 0} pageSize={pageSize} onPageChange={setPage}
                  onPageSizeChange={(n) => { setPageSize(Math.min(n, 100)); setPage(1); }} pageSizeOptions={[10, 20, 50, 100]} />)}
              />
              {(recent.data?.money_visible ?? money) && (
                <div className="space-y-2 pt-2">
                  <h3 className="text-sm font-bold text-slate-900">{pt('portal.team.rcpt.title', 'Recent payments and receipts')}</h3>
                  <DataTable<TeamPaymentItem>
                    columns={recentCols} rows={recent.data?.items ?? []} rowKey={(r) => r.id} loading={recent.isLoading}
                    error={recent.isError ? errText(recent.error, pt('portal.team.err', 'Could not load your team.')) : null} onRetry={() => recent.refetch()}
                    emptyTitle={pt('portal.team.rcpt.empty', 'No payments yet')} emptyDescription={pt('portal.team.rcpt.emptyDesc', 'Payments made by your members will appear here.')}
                  />
                </div>
              )}
            </section>
          )}

          {tab === 'activity' && (
            <DataTable<ActivityPerson>
              columns={actCols} rows={activity.data?.people ?? []} rowKey={(r) => r.registration_id} loading={activity.isLoading}
              error={activity.isError ? errText(activity.error, pt('portal.team.err', 'Could not load your team.')) : null} onRetry={() => activity.refetch()}
              emptyTitle={pt('portal.team.empty', 'No members are placed in your tree yet.')} onRowClick={(r) => setOpenId(r.registration_id)}
            />
          )}
        </>
      )}

      <Drawer isOpen={!!openId} onClose={() => setOpenId(null)} title={detail.data?.profile.full_name ?? pt('portal.pf.detail', 'Customer details')}
        subtitle={detail.data?.profile.member_login_id ?? undefined} width="xl">
        {detail.isLoading && <LoadingState bare label={pt('portal.pf.loading', 'Loading')} />}
        {detail.isError && <ErrorState bare message={errText(detail.error, pt('portal.pf.detailFail', 'Customer not found.'))} onRetry={() => detail.refetch()} />}
        {detail.data && <MemberDetailPanel detail={detail.data} onOpenMember={setOpenId} />}
      </Drawer>
    </PageShell>
  );
};

export default LeaderTeamPage;
