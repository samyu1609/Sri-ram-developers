import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { usePt } from '@/components/portal';
import { cn } from '@/utils/cn';
import { STATUS_DOT, type DownlineNode, type DownlineStatus } from '@/services/memberDownlineService';

export const useStatusLabel = () => {
  const { pt } = usePt();
  return (s: DownlineStatus): string => ({
    PAYING: pt('portal.down.st.paying', 'Paying'),
    OVERDUE: pt('portal.down.st.overdue', 'Overdue'),
    NOT_STARTED: pt('portal.down.st.notstarted', 'Not started'),
  }[s]);
};

export const StatusPill: React.FC<{ status: DownlineStatus }> = ({ status }) => {
  const label = useStatusLabel();
  const tone = status === 'PAYING' ? 'bg-emerald-50 text-emerald-800' : status === 'OVERDUE' ? 'bg-rose-50 text-rose-800' : 'bg-slate-100 text-slate-700';
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold', tone)}>
      <span className={cn('h-2 w-2 rounded-full', STATUS_DOT[status])} />{label(status)}
    </span>
  );
};

/** Collapsible tree of the Member's own downline. Shows Member ID, name and a payment status only. */
export const DownlineTree: React.FC<{ nodes: DownlineNode[]; openDepth: number; filter: DownlineStatus | ''; needle: string }> = ({ nodes, openDepth, filter, needle }) => (
  <ul className="space-y-1.5">
    {nodes.map((n) => <Row key={n.member_login_id ?? n.full_name} node={n} openDepth={openDepth} filter={filter} needle={needle} />)}
  </ul>
);

const matches = (n: DownlineNode, filter: DownlineStatus | '', needle: string): boolean =>
  ((!filter || n.payment_status === filter) && (!needle || n.full_name.toLowerCase().includes(needle) || (n.member_login_id ?? '').toLowerCase().includes(needle)))
  || n.children.some((c) => matches(c, filter, needle));

const Row: React.FC<{ node: DownlineNode; openDepth: number; filter: DownlineStatus | ''; needle: string }> = ({ node, openDepth, filter, needle }) => {
  const { pt } = usePt();
  const [open, setOpen] = useState(node.level <= openDepth);
  if (!matches(node, filter, needle)) return null;
  const has = node.children.length > 0;
  return (
    <li>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
        {has ? (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={node.full_name} className="rounded p-0.5 text-slate-500 hover:bg-slate-100">
            {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
        ) : <span className="w-5" />}
        <span className="font-semibold text-slate-900">{node.full_name}</span>
        <span className="font-mono text-[11px] text-slate-500">{node.member_login_id ?? '-'}</span>
        <span className="text-[11px] text-slate-500">{pt('portal.down.level', 'Level')} {node.level}{node.side ? ` · ${node.side === 'LEFT' ? 'L' : 'R'}` : ''}</span>
        {has && <span className="text-[11px] text-slate-500">{pt('portal.down.below', '{n} below', { n: node.descendants })}</span>}
        <span className="ml-auto"><StatusPill status={node.payment_status} /></span>
      </div>
      {has && open && <div className="ml-5 mt-1.5 border-l border-slate-200 pl-3"><DownlineTree nodes={node.children} openDepth={openDepth} filter={filter} needle={needle} /></div>}
    </li>
  );
};
