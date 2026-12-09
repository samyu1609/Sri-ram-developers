import React from 'react';
import { FileText } from 'lucide-react';
import { Panel, Ring } from '@/components/dashboard/DashKit';
import { usePt } from '@/components/portal';
import { formatINR } from '@/utils/formatters';
import type { Announcement, Health, PaymentDue } from '@/services/insightsService';

const bar = (p: number) => (p >= 80 ? 'bg-emerald-600' : p >= 50 ? 'bg-amber-500' : 'bg-rose-500');

/** Team health: one score from team build-up, on-time payments and meeting attendance. */
export const HealthCard: React.FC<{ h?: Health }> = ({ h }) => {
  const { pt } = usePt();
  const label = h ? { GOOD: pt('portal.ins.good', 'Good'), WATCH: pt('portal.ins.watch', 'Needs attention'), ACTION_NEEDED: pt('portal.ins.action', 'Action needed') }[h.label] : '';
  const stroke = !h ? 'stroke-slate-300' : h.label === 'GOOD' ? 'stroke-emerald-600' : h.label === 'WATCH' ? 'stroke-amber-500' : 'stroke-rose-500';
  const rows = h ? [
    { k: 'team', t: pt('portal.ins.team', 'Team built'), p: h.parts.team },
    { k: 'payments', t: pt('portal.ins.pay', 'Members paying on time'), p: h.parts.payments },
    { k: 'attendance', t: pt('portal.ins.att', 'Meeting attendance'), p: h.parts.attendance },
  ] : [];
  return (
    <Panel title={pt('portal.ins.title', 'Team health')} hint={label}>
      {h ? (
        <div className="flex flex-wrap items-center gap-6">
          <Ring value={h.score} max={100} size={120} label={`${h.score}`} strokeClass={stroke} trackClass="stroke-slate-200" textClass="text-slate-900" />
          <ul className="min-w-[200px] flex-1 space-y-3">
            {rows.map((r) => (
              <li key={r.k} className="text-xs">
                <div className="flex justify-between"><span className="font-semibold text-slate-800">{r.t}</span><span>{r.p.percent}%</span></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={r.p.percent} aria-label={r.t}>
                  <div className={`h-full rounded-full ${bar(r.p.percent)}`} style={{ width: `${r.p.percent}%` }} />
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">{r.p.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : <p className="py-6 text-center text-sm text-slate-500">-</p>}
    </Panel>
  );
};

/** Members whose stage payment is past its due date, most overdue first. */
export const PaymentDueCard: React.FC<{ due?: PaymentDue }> = ({ due }) => {
  const { pt } = usePt();
  return (
    <Panel title={pt('portal.ins.due.title', 'Payments overdue')}
      hint={due ? pt('portal.ins.due.hint', '{n} members · {amt} pending', { n: due.members_overdue, amt: formatINR(Number(due.total_pending)) }) : undefined}>
      {!due || due.items.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">{pt('portal.ins.due.none', 'No overdue payments in your team.')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">{pt('portal.ins.due.member', 'Member')}</th>
                <th className="px-3 py-2">{pt('portal.ins.due.stage', 'Stage')}</th>
                <th className="px-3 py-2 text-right">{pt('portal.ins.due.amount', 'Pending')}</th>
                <th className="px-3 py-2 text-right">{pt('portal.ins.due.days', 'Days late')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {due.items.slice(0, 10).map((i) => (
                <tr key={`${i.booking_number}-${i.milestone}`}>
                  <td className="px-3 py-2"><div className="font-semibold text-slate-900">{i.member_name}</div><div className="text-[10px] text-slate-500">{i.mobile ?? ''}</div></td>
                  <td className="px-3 py-2">{i.milestone}<div className="text-[10px] text-slate-500">{i.booking_number}</div></td>
                  <td className="px-3 py-2 text-right">{formatINR(Number(i.pending_amount))}</td>
                  <td className={`px-3 py-2 text-right font-bold ${i.days_overdue > 30 ? 'text-rose-600' : 'text-amber-600'}`}>{i.days_overdue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
};

export const StatementButton: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
  const { pt } = usePt();
  return (
    <button type="button" onClick={onOpen}
      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50">
      <FileText className="h-4 w-4" />{pt('portal.ins.statement', 'Commission statement (PDF)')}
    </button>
  );
};

/** Notices from the office. Renders nothing when there are none. */
export const AnnouncementsCard: React.FC<{ items?: Announcement[] }> = ({ items }) => {
  const { pt } = usePt();
  if (!items || items.length === 0) return null;
  return (
    <Panel title={pt('portal.ins.ann.title', 'Notices from the office')}>
      <ul className="space-y-3">
        {items.slice(0, 5).map((a) => (
          <li key={a.id} className="rounded-lg bg-brand-50/60 px-3 py-2">
            <p className="text-sm font-semibold text-slate-900">{a.title}</p>
            <p className="mt-0.5 whitespace-pre-line text-sm text-slate-700">{a.body}</p>
            <p className="mt-1 text-[10px] text-slate-500">{a.created_at ? new Date(a.created_at).toLocaleDateString() : ''}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
};
