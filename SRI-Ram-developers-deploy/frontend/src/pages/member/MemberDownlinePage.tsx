import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, CircleDashed, GitFork, Users } from 'lucide-react';
import { Button, ErrorState, FilterBar, FilterSelect, KpiGrid, LoadingState, ModuleBanner, PageShell, usePt, type KpiItem } from '@/components/portal';
import { Panel, StatusBars, type BarItem } from '@/components/dashboard/DashKit';
import { DownlineTree, useStatusLabel } from '@/components/member/DownlineParts';
import { memberDownlineApi, type DownlineStatus } from '@/services/memberDownlineService';

/** Member portal - My downline. Own tree only; each person shows a payment status, never amounts or contact data. */
export const MemberDownlinePage: React.FC = () => {
  const { pt } = usePt();
  const label = useStatusLabel();
  const [filter, setFilter] = useState<DownlineStatus | ''>('');
  const [search, setSearch] = useState('');
  const [depth, setDepth] = useState({ open: 1, v: 0 });
  const q = useQuery({ queryKey: ['member-downline'], queryFn: memberDownlineApi.get, retry: 0 });

  if (q.isLoading) return <PageShell><LoadingState label={pt('portal.down.loading', 'Loading your team')} /></PageShell>;
  const d = q.data;
  const kpis: KpiItem[] = d ? [
    { id: 'total', label: pt('portal.down.kpi.total', 'People under me'), value: d.total, sub: pt('portal.down.kpi.depth', 'Filled down to level {n}', { n: d.deepest_filled }), icon: Users, accent: 'brand' },
    { id: 'paying', label: label('PAYING'), value: d.counts.paying, sub: pt('portal.down.kpi.payingSub', 'No overdue payment'), icon: CheckCircle2, accent: 'teal' },
    { id: 'overdue', label: label('OVERDUE'), value: d.counts.overdue, sub: pt('portal.down.kpi.overdueSub', 'A payment date has passed'), icon: AlertTriangle, accent: d.counts.overdue ? 'amber' : 'teal' },
    { id: 'ns', label: label('NOT_STARTED'), value: d.counts.not_started, sub: pt('portal.down.kpi.nsSub', 'No booking yet'), icon: CircleDashed, accent: 'blue' },
  ] : [];
  const bars: BarItem[] = d ? d.by_level.filter((l) => l.members > 0).map((l) => ({
    key: String(l.level), label: `${pt('portal.down.level', 'Level')} ${l.level}`, value: l.members, barClass: 'bg-brand-600',
  })) : [];

  return (
    <PageShell>
      <ModuleBanner icon={<GitFork className="h-6 w-6" />} title={pt('portal.down.title', 'My downline')}
        subtitle={pt('portal.down.subtitle', 'The people under you and whether they are paying. You see only your own team, and no amounts.')} />
      {q.isError || !d ? (
        <ErrorState message={q.error instanceof Error && q.error.message ? q.error.message : pt('portal.down.err', 'Could not load your team.')} onRetry={() => q.refetch()} />
      ) : (
        <>
          <KpiGrid items={kpis} />
          <div className="grid gap-4 lg:grid-cols-3">
            <Panel title={pt('portal.down.bylevel', 'People per level')} hint={pt('portal.down.bylevel.hint', 'Level 1 = directly under you')}>
              <StatusBars items={bars} emptyText={pt('portal.down.empty', 'Nobody has joined under you yet.')} />
            </Panel>
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 lg:col-span-2">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-[200px] flex-1">
                  <FilterBar search={search} onSearchChange={setSearch} searchPlaceholder={pt('portal.team.tree.search', 'Find a member by name or ID')}
                    hasActiveFilters={!!search || !!filter} onClear={() => { setSearch(''); setFilter(''); }}>
                    <FilterSelect label={pt('portal.down.status', 'Payment status')} value={filter} onChange={(v) => setFilter(v as DownlineStatus | '')} allLabel={pt('portal.team.filter.all', 'All')}
                      options={(['PAYING', 'OVERDUE', 'NOT_STARTED'] as DownlineStatus[]).map((s) => ({ value: s, label: label(s) }))} />
                  </FilterBar>
                </div>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setDepth((x) => ({ open: 9, v: x.v + 1 }))}>{pt('portal.team.tree.expand', 'Open all')}</Button>
                  <Button variant="secondary" size="sm" onClick={() => setDepth((x) => ({ open: 0, v: x.v + 1 }))}>{pt('portal.team.tree.collapse', 'Close all')}</Button>
                </div>
              </div>
              {d.total === 0 ? <p className="py-8 text-center text-sm text-slate-500">{pt('portal.down.empty', 'Nobody has joined under you yet.')}</p>
                : <div key={`${depth.v}-${filter}-${search ? 'f' : 'n'}`}><DownlineTree nodes={d.children} openDepth={filter || search ? 9 : depth.open} filter={filter} needle={search.trim().toLowerCase()} /></div>}
            </section>
          </div>
        </>
      )}
    </PageShell>
  );
};
export default MemberDownlinePage;
