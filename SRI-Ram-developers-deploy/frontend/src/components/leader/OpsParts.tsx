import React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { Panel, LevelStack, Ring } from '@/components/dashboard/DashKit';
import { usePt } from '@/components/portal';
import { formatINR } from '@/utils/formatters';
import type { LandView, LeaderCommissionView, StageOverview } from '@/services/leaderOpsService';

export const money = (v: string | undefined) => (v === undefined ? '-' : formatINR(Number(v)));

/** Stage card: current stage, the rule checks (green/red) and how full each tree level is. */
export const StageCard: React.FC<{ s: StageOverview; action?: React.ReactNode }> = ({ s, action }) => {
  const { pt } = usePt();
  return (
    <Panel title={pt('portal.ops.stage.title', 'Stage progress')} hint={s.at_top
      ? pt('portal.ops.stage.top', 'Highest stage reached')
      : pt('portal.ops.stage.next', 'Stage {a} → stage {b}', { a: s.stage, b: s.next_stage ?? '-' })}>
      <div className="grid gap-4 md:grid-cols-2">
        <ul className="space-y-2">
          {s.checks.map((c) => (
            <li key={c.code} className="flex items-start gap-2 text-sm">
              {c.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />}
              <span className={c.ok ? 'text-slate-700' : 'font-semibold text-slate-900'}>{c.detail}</span>
            </li>
          ))}
          <li className="pt-1 text-[11px] text-slate-500">
            {pt('portal.ops.stage.rule', 'Rule: level filled {a}%, attendance {b}% over the last {c} meetings. The office confirms every promotion.',
              { a: s.rule.level_fill_percent, b: s.rule.min_attendance_percent, c: s.rule.attendance_window })}
          </li>
        </ul>
        <LevelStack levels={s.levels} levelLabel={(n) => pt('portal.ops.level', 'Level {n}', { n })} />
      </div>
      {action && <div className="mt-4">{action}</div>}
      {s.history.length > 0 && (
        <p className="mt-3 text-[11px] text-slate-500">{s.history.map((h) => `${h.from_stage}→${h.to_stage}`).join('  ·  ')}</p>
      )}
    </Panel>
  );
};

export const LandTable: React.FC<{ v: LandView; empty: string; actions?: (id: string, status: string) => React.ReactNode }> = ({ v, empty, actions }) => {
  const { pt } = usePt();
  if (v.items.length === 0) return <p className="py-6 text-center text-sm text-slate-500">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-600">
          <tr>
            <th className="px-3 py-2">{pt('portal.ops.land.holder', 'Holder')}</th>
            <th className="px-3 py-2">{pt('portal.ops.land.desc', 'Land')}</th>
            <th className="px-3 py-2 text-right">{pt('portal.ops.land.amount', 'Amount')}</th>
            <th className="px-3 py-2">{pt('portal.ops.land.date', 'Date')}</th>
            <th className="px-3 py-2">{pt('portal.ops.status', 'Status')}</th>
            {actions && <th className="px-3 py-2" />}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {v.items.map((h) => (
            <tr key={h.id}>
              <td className="px-3 py-2"><div className="font-semibold text-slate-900">{h.holder_name ?? '-'}</div><div className="text-[10px] text-slate-500">{h.holder_type}</div></td>
              <td className="px-3 py-2">{h.description}{h.plot_number ? ` · ${h.plot_number}` : ''}{h.area_sqft ? ` · ${h.area_sqft} sq ft` : ''}</td>
              <td className="px-3 py-2 text-right font-semibold">{money(h.amount)}</td>
              <td className="px-3 py-2">{h.invested_on}</td>
              <td className="px-3 py-2">{h.status}</td>
              {actions && <td className="px-3 py-2 text-right">{actions(h.id, h.status)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-3 pt-2 text-xs text-slate-600">{pt('portal.ops.land.total', 'Verified total')}: <b>{money(v.verified_total)}</b></p>
    </div>
  );
};

/** Dashboard strip for a Leader: stage ring, commission split, land total and attendance in one glance. */
export const GrowthSnapshot: React.FC<{ stage?: StageOverview; comm?: LeaderCommissionView; land?: LandView }> = ({ stage, comm, land }) => {
  const { pt } = usePt();
  const att = stage?.attendance;
  const net = comm?.totals_net;
  const parts = net ? [
    { k: 'c', label: pt('portal.ops.comm.waiting', 'Waiting for approval'), v: Number(net.calculated), bar: 'bg-amber-400' },
    { k: 'a', label: pt('portal.ops.comm.approved', 'Approved, to be paid'), v: Number(net.approved), bar: 'bg-sky-500' },
    { k: 'p', label: pt('portal.ops.comm.paid', 'Paid (after TDS)'), v: Number(net.paid), bar: 'bg-emerald-600' },
  ] : [];
  const total = parts.reduce((s, x) => s + x.v, 0);
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Panel title={pt('portal.ops.snap.stage', 'My stage')} hint={stage ? (stage.at_top ? pt('portal.ops.stage.top', 'Highest stage reached') : pt('portal.ops.stage.next', 'Stage {a} → stage {b}', { a: stage.stage, b: stage.next_stage ?? '-' })) : undefined}>
        {stage ? (
          <div className="flex items-center gap-5">
            <Ring value={stage.stage} max={stage.max_stage} size={110} label={`${stage.stage}/${stage.max_stage}`} strokeClass="stroke-brand-600" trackClass="stroke-slate-200" textClass="text-slate-900" />
            <div className="text-xs text-slate-600">
              <p className="font-semibold text-slate-900">{stage.eligible ? pt('portal.ops.snap.ready', 'Ready for the next stage') : pt('portal.ops.snap.todo', 'Still to complete')}</p>
              <p>{stage.checks.filter((c) => c.ok).length} / {stage.checks.length} {pt('portal.ops.snap.checks', 'checks done')}</p>
            </div>
          </div>
        ) : <p className="py-6 text-center text-sm text-slate-500">-</p>}
      </Panel>
      <Panel title={pt('portal.ops.snap.att', 'Meeting attendance')} hint={att ? pt('portal.ops.snap.attHint', 'Last {n} completed meetings', { n: att.considered }) : undefined}>
        {att ? (
          <div className="flex items-center gap-5">
            <Ring value={att.percent ?? 0} max={100} size={110} label={att.percent === null ? '-' : `${Math.round(att.percent)}%`} strokeClass={(att.percent ?? 0) >= (stage?.rule.min_attendance_percent ?? 75) ? 'stroke-emerald-600' : 'stroke-rose-500'} trackClass="stroke-slate-200" textClass="text-slate-900" />
            <ul className="text-xs text-slate-600">
              <li>{pt('portal.ops.snap.present', 'Present')}: <b>{att.present}</b></li>
              <li>{pt('portal.ops.snap.absent', 'Absent')}: <b>{att.absent}</b></li>
              <li>{pt('portal.ops.snap.excused', 'Excused')}: <b>{att.excused}</b></li>
            </ul>
          </div>
        ) : <p className="py-6 text-center text-sm text-slate-500">-</p>}
      </Panel>
      <Panel title={pt('portal.ops.snap.earn', 'Commission and land')} hint={comm && !comm.engine_enabled ? pt('portal.ops.comm.off', 'Commission is not active yet. Amounts appear here once the office starts it.') : undefined}>
        <div className="space-y-2">
          {parts.length > 0 && (
            <>
              <div className="flex h-3 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                {total > 0 && parts.map((x) => <div key={x.k} className={x.bar} style={{ width: `${(x.v / total) * 100}%` }} />)}
              </div>
              {parts.map((x) => (
                <div key={x.k} className="flex items-center justify-between text-xs"><span className="flex items-center gap-1.5 text-slate-600"><i className={`h-2 w-2 rounded-full ${x.bar}`} />{x.label}</span><b>{money(String(x.v))}</b></div>
              ))}
            </>
          )}
          {land && <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-xs"><span className="text-slate-600">{pt('portal.ops.land.total', 'Verified total')}</span><b>{money(land.verified_total)}</b></div>}
          {comm?.meeting_hold && <p className="rounded-lg bg-amber-50 px-2 py-1 text-[11px] text-amber-900">{pt('portal.ops.comm.hold', 'On hold after missed meeting "{t}". Attend the next one.', { t: comm.meeting_hold.title })}</p>}
        </div>
      </Panel>
    </div>
  );
};
