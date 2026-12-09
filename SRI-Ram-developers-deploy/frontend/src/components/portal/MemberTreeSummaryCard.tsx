import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { GitBranch } from 'lucide-react';
import { usePt } from '@/components/portal';
import { memberTreeApi } from '@/services/memberOnboardingService';

export const MemberTreeSummaryCard: React.FC = () => {
  const { pt } = usePt();
  const tree = useQuery({ queryKey: ['member-onboarding-tree'], queryFn: memberTreeApi.myTree, retry: 0 });
  if (tree.isLoading || tree.isError || !tree.data) return null;
  const d = tree.data;
  return <section className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
    <h2 className="flex items-center gap-2 font-semibold text-emerald-950"><GitBranch className="h-4 w-4" />{pt('portal.tree.memberTitle', 'My Member connections')}</h2>
    <p className="mt-1 text-xs text-slate-600">{pt('portal.tree.memberPrivacy', 'You can view your Leader, your own profile, and only your direct children.')}</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-3">
      <div className="rounded-lg bg-emerald-50 p-3"><div className="text-[10px] font-bold uppercase text-emerald-800">{pt('portal.onb.adm.leader', 'Leader')}</div><div className="mt-1 text-sm font-semibold">{d.leader?.full_name || '—'}</div><div className="font-mono text-xs">{d.leader?.login_id || '—'}</div></div>
      {d.parent && <div className="rounded-lg bg-slate-50 p-3"><div className="text-[10px] font-bold uppercase text-slate-600">{pt('portal.tree.parent', 'Your direct parent')}</div><div className="mt-1 text-sm font-semibold">{d.parent.full_name}</div><div className="font-mono text-xs">{d.parent.member_login_id || '—'}</div></div>}
      <div className="rounded-lg bg-emerald-50 p-3"><div className="text-[10px] font-bold uppercase text-emerald-800">{pt('portal.tree.you', 'You')}</div><div className="mt-1 text-sm font-semibold">{d.self.full_name}</div><div className="font-mono text-xs">{d.self.member_login_id || '—'} · Stage {d.self.stage}</div></div>
    </div>
    <div className="mt-4"><h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">{pt('portal.tree.directChildren', 'Your direct children')}</h3>
      {d.direct_children.length ? <ul className="mt-2 grid gap-2 sm:grid-cols-2">{d.direct_children.map((child) => <li key={child.member_login_id} className="rounded-lg border border-slate-200 p-3 text-sm"><div className="font-semibold">{child.full_name}</div><div className="font-mono text-xs text-slate-600">{child.member_login_id || '—'} · {child.placement_side}</div></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">{pt('portal.tree.noChildren', 'No direct children are assigned to you.')}</p>}
    </div>
  </section>;
};
