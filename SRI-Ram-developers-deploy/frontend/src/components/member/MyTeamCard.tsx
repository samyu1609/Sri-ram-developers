import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { usePt } from '@/components/portal';
import { memberDownlineApi } from '@/services/memberDownlineService';
import { DownlineTree } from '@/components/member/DownlineParts';

/** Member dashboard "My team": counts of paying / overdue / not started + a small tree (first two levels). */
export const MyTeamCard: React.FC = () => {
  const { pt } = usePt();
  const q = useQuery({ queryKey: ['member-downline'], queryFn: memberDownlineApi.get, retry: 0 });
  if (q.isLoading || q.isError || !q.data) return null;      // not shown for a member without an approved place in the tree
  const d = q.data;
  const cells = [
    { k: 'paying', label: pt('portal.down.st.paying', 'Paying'), v: d.counts.paying, cls: 'bg-emerald-50 text-emerald-800' },
    { k: 'overdue', label: pt('portal.down.st.overdue', 'Overdue'), v: d.counts.overdue, cls: 'bg-rose-50 text-rose-800' },
    { k: 'ns', label: pt('portal.down.st.notstarted', 'Not started'), v: d.counts.not_started, cls: 'bg-slate-100 text-slate-700' },
  ];
  return (
    <section className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold text-emerald-950"><Users className="h-4 w-4" />{pt('portal.down.card.title', 'My team')}</h2>
        <Link to="/member/downline" className="text-xs font-bold text-brand-800 hover:underline">{pt('portal.down.card.all', 'See my whole team')}</Link>
      </div>
      {d.total === 0 ? (
        <p className="mt-3 text-sm text-slate-500">{pt('portal.down.empty', 'Nobody has joined under you yet.')}</p>
      ) : (
        <>
          <p className="mt-1 text-xs text-slate-600">{pt('portal.down.card.total', '{n} people are under you.', { n: d.total })}</p>
          <div className="mt-3 grid grid-cols-3 gap-3">
            {cells.map((c) => <div key={c.k} className={`rounded-xl p-3 text-center ${c.cls}`}><div className="text-xl font-extrabold">{c.v}</div><div className="text-[11px] font-bold">{c.label}</div></div>)}
          </div>
          <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={cells.map((c) => `${c.label} ${c.v}`).join(', ')}>
            {cells.map((c, i) => (c.v > 0 ? <div key={c.k} className={['bg-emerald-500', 'bg-rose-400', 'bg-slate-300'][i]} style={{ width: `${(c.v / Math.max(d.total, 1)) * 100}%` }} /> : null))}
          </div>
          <div className="mt-4"><DownlineTree nodes={d.children} openDepth={1} filter="" needle="" /></div>
        </>
      )}
    </section>
  );
};
export default MyTeamCard;
