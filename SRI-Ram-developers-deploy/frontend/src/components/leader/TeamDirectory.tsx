import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Download, Eye, Users } from 'lucide-react';
import {
  Button, DataTable, FilterBar, FilterSelect, usePt, type DataColumn,
} from '@/components/portal';
import { HealthBadge, dateOrDash, inr, useHealthLabel } from '@/components/leader/TeamParts';
import { useDebounced } from '@/components/portfolio/PortfolioParts';
import { PAYMENT_HEALTHS, leaderTeamApi, type DirectoryRow } from '@/services/leaderTeamService';

const errText = (e: unknown, fallback: string): string => (e instanceof Error && e.message ? e.message : fallback);

/**
 * Leader portal - "All members" directory (Phase 27 part 2).
 * Every member of THIS Leader (up to 128) on one page with full details; search, filters, sort and a CSV download that
 * uses the same filters. The server derives the Leader from the login, so another Leader's members can never appear.
 * Contact data is masked by the server. Money columns appear only while the office allows Leaders to see them.
 */
export const TeamDirectory: React.FC<{ onOpenMember: (registrationId: string) => void }> = ({ onOpenMember }) => {
  const { pt } = usePt();
  const healthLabel = useHealthLabel();
  const [search, setSearch] = useState('');
  const [health, setHealth] = useState('');
  const [level, setLevel] = useState('');
  const [side, setSide] = useState('');
  const [sort, setSort] = useState<'level' | 'name' | 'joined' | 'health'>('level');
  const q = useDebounced(search);
  const filters = { q, health, level: level ? Number(level) : ('' as const), side, sort };

  const dir = useQuery({ queryKey: ['team-directory', q, health, level, side, sort], queryFn: () => leaderTeamApi.directory(filters), retry: 0, placeholderData: (prev) => prev });
  const csv = useMutation({ mutationFn: () => leaderTeamApi.downloadDirectoryCsv(filters) });
  const money = dir.data?.money_visible ?? true;
  const hasFilters = !!(search || health || level || side);

  const cols: DataColumn<DirectoryRow>[] = [
    { key: 'id', header: pt('portal.team.dir.memberId', 'Member ID'), render: (r) => <span className="font-mono text-[11px] font-semibold">{r.member_login_id ?? '-'}</span> },
    { key: 'name', header: pt('portal.pf.name', 'Name'), render: (r) => (<div><div className="font-semibold text-slate-900">{r.full_name}</div><div className="text-[10px] text-slate-500">{r.email_masked}</div></div>) },
    { key: 'mobile', header: pt('portal.team.dir.mobile', 'Mobile'), hideBelow: 'md', render: (r) => <span className="font-mono text-[11px]">{r.mobile_masked}</span> },
    { key: 'joined', header: pt('portal.team.dir.joined', 'Joined'), hideBelow: 'lg', render: (r) => dateOrDash(r.joined_at) },
    { key: 'parent', header: pt('portal.team.dir.parent', 'Placed under'), hideBelow: 'lg', render: (r) => (r.parent_is_leader ? <span className="text-slate-500">{pt('portal.team.dir.you', 'You (Leader)')}</span> : (<div><div className="text-xs">{r.parent_name}</div><div className="font-mono text-[10px] text-slate-500">{r.parent_member_login_id}</div></div>)) },
    { key: 'level', header: pt('portal.team.tree.level', 'Level'), align: 'center', render: (r) => `${r.level}${r.side ? ` · ${r.side === 'LEFT' ? 'L' : 'R'}` : ''}` },
    { key: 'booking', header: pt('portal.team.dir.booking', 'Booking'), hideBelow: 'md', render: (r) => (r.bookings ? (r.plots.length ? `${pt('portal.team.detail.plot', 'Plot')} ${r.plots.join(', ')}` : String(r.bookings)) : '-') },
    ...(money ? [
      { key: 'paid', header: pt('portal.team.col.paid', 'Paid'), align: 'right' as const, render: (r: DirectoryRow) => <span className="font-semibold text-emerald-700">{inr(r.paid)}</span> },
      { key: 'balance', header: pt('portal.team.col.balance', 'Balance'), align: 'right' as const, hideBelow: 'sm' as const, render: (r: DirectoryRow) => inr(r.balance) },
    ] : []),
    { key: 'health', header: pt('portal.team.col.health', 'Payment status'), render: (r) => <HealthBadge health={r.health} /> },
  ];

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-[220px] flex-1">
          <FilterBar search={search} onSearchChange={setSearch} searchPlaceholder={pt('portal.team.tree.search', 'Find a member by name or ID')}
            hasActiveFilters={hasFilters} onClear={() => { setSearch(''); setHealth(''); setLevel(''); setSide(''); }}>
            <FilterSelect label={pt('portal.team.col.health', 'Payment status')} value={health} onChange={setHealth} allLabel={pt('portal.team.filter.all', 'All')}
              options={PAYMENT_HEALTHS.map((k) => ({ value: k, label: healthLabel(k) }))} />
            <FilterSelect label={pt('portal.team.tree.level', 'Level')} value={level} onChange={setLevel} allLabel={pt('portal.team.filter.all', 'All')}
              options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: String(n), label: String(n) }))} />
            <FilterSelect label={pt('portal.team.dir.side', 'Side')} value={side} onChange={setSide} allLabel={pt('portal.team.filter.all', 'All')}
              options={[{ value: 'LEFT', label: pt('portal.team.tree.left', 'Left') }, { value: 'RIGHT', label: pt('portal.team.tree.right', 'Right') }]} />
            <FilterSelect label={pt('portal.team.dir.sort', 'Sort by')} value={sort} onChange={(v) => setSort((v || 'level') as typeof sort)} allLabel={pt('portal.team.dir.sortLevel', 'Level')}
              options={[{ value: 'name', label: pt('portal.pf.name', 'Name') }, { value: 'joined', label: pt('portal.team.dir.joined', 'Joined') }, { value: 'health', label: pt('portal.team.col.health', 'Payment status') }]} />
          </FilterBar>
        </div>
        <Button variant="secondary" size="sm" leftIcon={<Download className="h-3.5 w-3.5" />} isLoading={csv.isPending} onClick={() => csv.mutate()}>
          {pt('portal.team.dir.csv', 'Download CSV')}
        </Button>
      </div>
      {csv.isError && <p role="alert" className="text-xs font-semibold text-rose-700">{errText(csv.error, pt('portal.team.dir.csvFail', 'Could not download the file.'))}</p>}
      <p className="flex items-center gap-1.5 text-xs text-slate-600">
        <Users className="h-3.5 w-3.5 text-emerald-700" />
        {dir.data ? pt('portal.team.dir.count', 'Showing {shown} of {n} members (maximum {max}).', { shown: dir.data.shown, n: dir.data.team_size, max: dir.data.capacity }) : ''}
      </p>
      <DataTable<DirectoryRow>
        columns={cols} rows={dir.data?.items ?? []} rowKey={(r) => r.registration_id} loading={dir.isLoading}
        error={dir.isError ? errText(dir.error, pt('portal.team.err', 'Could not load your team.')) : null} onRetry={() => dir.refetch()}
        emptyTitle={pt('portal.team.pay.empty', 'No members match')} emptyDescription={pt('portal.team.pay.emptyDesc', 'Change the filters above.')}
        onRowClick={(r) => onOpenMember(r.registration_id)} actionsHeader={pt('portal.common.actions', 'Actions')}
        actions={(r) => (<Button variant="ghost" size="sm" leftIcon={<Eye className="h-3.5 w-3.5" />} onClick={() => onOpenMember(r.registration_id)}>{pt('portal.pf.view', 'View')}</Button>)}
      />
    </section>
  );
};

export default TeamDirectory;
