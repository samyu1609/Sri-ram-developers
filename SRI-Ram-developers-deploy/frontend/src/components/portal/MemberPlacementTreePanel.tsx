import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { GitBranch, Users } from 'lucide-react';
import { usePt } from '@/components/portal';
import { leaderMembersApi, type LeaderMemberTree, type MemberPlacementNode } from '@/services/memberOnboardingService';

function TreeNode({ node }: { node: MemberPlacementNode }) {
  return <li className="min-w-0">
    <div className="inline-flex max-w-full items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 shadow-sm">
      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">{node.placement_side ?? 'ROOT'}</span>
      <span className="min-w-0 truncate text-sm font-semibold text-slate-900">{node.full_name}</span>
      <span className="shrink-0 font-mono text-[11px] text-slate-600">{node.member_login_id ?? '—'}</span>
      <span className="shrink-0 text-[10px] text-slate-500">L{node.stage}</span>
    </div>
    {node.children.length > 0 && <ul className="ml-4 mt-2 space-y-2 border-l-2 border-emerald-100 pl-4 sm:ml-6 sm:pl-5">
      {node.children.map((child) => <TreeNode key={child.registration_id} node={child} />)}
    </ul>}
  </li>;
}

export const MemberPlacementTreePanel: React.FC = () => {
  const { pt } = usePt();
  const tree = useQuery<LeaderMemberTree>({ queryKey: ['leader-member-placement-tree'], queryFn: leaderMembersApi.tree, retry: 0 });
  if (tree.isLoading) return <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">{pt('portal.tree.loading', 'Loading approved Member tree…')}</div>;
  if (tree.isError) return <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{(tree.error as Error).message || pt('portal.tree.failed', 'Could not load the Member tree.')}</div>;
  const data = tree.data;
  if (!data) return null;
  return <section className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 shadow-sm sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 text-base font-bold text-emerald-950"><GitBranch className="h-4 w-4" />{pt('portal.tree.title', 'My 1:2 Member tree')}</h2>
        <p className="mt-1 text-xs text-slate-600">{pt('portal.tree.caption', 'Approved Members only · breadth-first placement · max {max} total', { max: data.capacity })}</p>
      </div>
      <div className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-emerald-950"><Users className="h-4 w-4" />{data.member_count} / {data.capacity}</div>
    </div>
    <div className="mt-4 rounded-xl border border-emerald-100 bg-white p-3 sm:p-4">
      <div className="mb-3 inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-3 py-2 text-sm font-bold text-white">{data.leader.full_name || data.leader.login_id}<span className="font-mono text-xs font-normal">{data.leader.login_id}</span></div>
      {data.children.length ? <ul className="space-y-3 border-l-2 border-emerald-200 pl-4 sm:pl-5">{data.children.map((node) => <TreeNode key={node.registration_id} node={node} />)}</ul> : <p className="text-sm text-slate-500">{pt('portal.tree.empty', 'No approved Members have been placed yet.')}</p>}
    </div>
  </section>;
};
