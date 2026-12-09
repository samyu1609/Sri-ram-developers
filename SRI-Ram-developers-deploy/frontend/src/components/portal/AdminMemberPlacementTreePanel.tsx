import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GitBranch, Users } from 'lucide-react';
import { usePt } from '@/components/portal';
import { adminMemberRegistrationsApi, type LeaderMemberTree, type MemberPlacementNode } from '@/services/memberOnboardingService';
import { leaderService, type Leader } from '@/services/leaderService';

function Node({ node }: { node: MemberPlacementNode }) {
  return <li>
    <div className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">{node.placement_side ?? 'ROOT'}</span>
      <span className="text-sm font-semibold text-slate-900">{node.full_name}</span>
      <span className="font-mono text-[11px] text-slate-600">{node.member_login_id ?? '—'}</span>
      <span className="text-[10px] text-slate-500">Stage {node.stage}</span>
    </div>
    {node.children.length > 0 && <ul className="ml-4 mt-2 space-y-2 border-l-2 border-emerald-100 pl-4 sm:ml-6 sm:pl-5">{node.children.map((child) => <Node key={child.registration_id} node={child} />)}</ul>}
  </li>;
}

export const AdminMemberPlacementTreePanel: React.FC = () => {
  const { pt } = usePt();
  const [leaderId, setLeaderId] = useState('');
  const leaders = useQuery({ queryKey: ['admin-member-tree-leaders'], queryFn: () => leaderService.list({ page: 1, page_size: 100, sort: 'login_id', order: 'asc' }), retry: 0 });
  const tree = useQuery<LeaderMemberTree>({ queryKey: ['admin-member-tree', leaderId], queryFn: () => adminMemberRegistrationsApi.tree(leaderId), enabled: !!leaderId, retry: 0 });
  return <section className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 shadow-sm sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="flex items-center gap-2 text-base font-bold text-emerald-950"><GitBranch className="h-4 w-4" />{pt('portal.tree.adminTitle', 'All Leader Member trees')}</h2>
        <p className="mt-1 text-xs text-slate-600">{pt('portal.tree.adminCaption', 'Choose a Leader to inspect their approved 1:2 placement tree.')}</p></div>
      <label className="text-xs font-semibold text-slate-700">{pt('portal.onb.adm.leader', 'Leader')}
        <select className="ml-2 max-w-[min(70vw,24rem)] rounded-lg border border-slate-300 bg-white px-3 py-2" value={leaderId} onChange={(e) => setLeaderId(e.target.value)}>
          <option value="">{pt('portal.tree.chooseLeader', 'Select a Leader')}</option>
          {(leaders.data?.rows ?? []).map((leader: Leader) => <option key={leader.id} value={leader.id}>{leader.login_id} · {leader.full_name}</option>)}
        </select>
      </label>
    </div>
    {leaders.isError && <p role="alert" className="mt-3 text-sm text-rose-700">{(leaders.error as Error).message}</p>}
    {leaderId && tree.isLoading && <p className="mt-4 text-sm text-slate-500">{pt('portal.tree.loading', 'Loading approved Member tree…')}</p>}
    {leaderId && tree.isError && <p role="alert" className="mt-4 text-sm text-rose-700">{(tree.error as Error).message}</p>}
    {tree.data && <div className="mt-4 rounded-xl border border-emerald-100 bg-white p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="rounded-lg bg-emerald-800 px-3 py-2 text-sm font-bold text-white">{tree.data.leader.full_name} · {tree.data.leader.login_id} · {tree.data.leader.reference_id}</div>
        <div className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-950"><Users className="h-4 w-4" />{tree.data.member_count} / {tree.data.capacity}</div></div>
      {tree.data.children.length ? <ul className="space-y-3 border-l-2 border-emerald-200 pl-4 sm:pl-5">{tree.data.children.map((node) => <Node key={node.registration_id} node={node} />)}</ul> : <p className="text-sm text-slate-500">{pt('portal.tree.empty', 'No approved Members have been placed yet.')}</p>}
    </div>}
  </section>;
};
