import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GitFork } from 'lucide-react';
import { ErrorState, LoadingState, ModuleBanner, PageShell, usePt } from '@/components/portal';
import { Drawer } from '@/components/common/Drawer';
import { MemberDetailPanel, TeamTreeView } from '@/components/leader/TeamParts';
import { LeaderPicker } from '@/components/leader/LeaderPicker';
import { leaderOpsApi } from '@/services/leaderOpsService';

const errText = (e: unknown, fb: string) => (e instanceof Error && e.message ? e.message : fb);

/** Admin - Team. One source: the Phase 19 binary tree (same as the Leader sees), for any Leader, money always visible. */
export const AdminLeaderTeamPage: React.FC = () => {
  const { pt } = usePt();
  const [leaderId, setLeaderId] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [expand, setExpand] = useState(2);
  const tree = useQuery({ queryKey: ['admin-team-tree', leaderId], queryFn: () => leaderOpsApi.team(leaderId), enabled: !!leaderId, retry: 0 });
  const detail = useQuery({ queryKey: ['admin-team-member', leaderId, openId], queryFn: () => leaderOpsApi.teamMember(leaderId, openId as string), enabled: !!leaderId && !!openId, retry: 0 });

  return (
    <PageShell>
      <ModuleBanner icon={<GitFork className="h-6 w-6" />} title={pt('portal.ops.adminTeam.title', 'Leader Teams')}
        subtitle={pt('portal.ops.adminTeam.sub', 'Pick a Leader to see the full tree of members under them. Click a member for details, payments and receipts.')} />
      <LeaderPicker value={leaderId} onChange={(v) => { setLeaderId(v); setOpenId(null); }} />
      {!leaderId && <p className="py-8 text-center text-sm text-slate-500">{pt('portal.ops.pick', 'Choose a Leader above.')}</p>}
      {leaderId && tree.isLoading && <LoadingState label={pt('portal.team.loading', 'Loading team')} />}
      {leaderId && tree.isError && <ErrorState message={errText(tree.error, pt('portal.team.err', 'Could not load the team.'))} onRetry={() => tree.refetch()} />}
      {tree.data && leaderId && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span><b>{tree.data.summary.members}</b> / {tree.data.summary.capacity} {pt('portal.ops.members', 'members')} · {pt('portal.ops.waiting', 'waiting for approval')}: {tree.data.summary.waiting_for_approval}</span>
            <span className="flex gap-2">
              <button className="rounded border px-2 py-1 text-xs" onClick={() => setExpand(9)}>{pt('portal.team.tree.expand', 'Open all')}</button>
              <button className="rounded border px-2 py-1 text-xs" onClick={() => setExpand(0)}>{pt('portal.team.tree.collapse', 'Close all')}</button>
            </span>
          </div>
          {tree.data.children.length === 0
            ? <p className="py-6 text-center text-sm text-slate-500">{pt('portal.ops.noTree', 'No members placed under this Leader yet.')}</p>
            : <div key={expand}><TeamTreeView nodes={tree.data.children} openDepth={expand} needle="" selected={openId} showMoney onSelect={setOpenId} /></div>}
        </section>
      )}
      <Drawer isOpen={!!openId} onClose={() => setOpenId(null)} title={detail.data?.profile.full_name ?? pt('portal.pf.detail', 'Member details')}
        subtitle={detail.data?.profile.member_login_id ?? undefined} width="xl">
        {detail.isLoading && <LoadingState bare label={pt('portal.pf.loading', 'Loading')} />}
        {detail.isError && <ErrorState bare message={errText(detail.error, pt('portal.pf.detailFail', 'Not found.'))} onRetry={() => detail.refetch()} />}
        {detail.data && <MemberDetailPanel detail={detail.data} onOpenMember={setOpenId} />}
      </Drawer>
    </PageShell>
  );
};

export default AdminLeaderTeamPage;
