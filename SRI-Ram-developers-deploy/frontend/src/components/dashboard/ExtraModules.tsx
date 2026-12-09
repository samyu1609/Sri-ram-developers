import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarClock, CheckCircle2, Circle, ListChecks, Calculator, UserPlus, Users } from 'lucide-react';
import { Panel } from '@/components/dashboard/DashKit';
import { usePt } from '@/components/portal/i18n';
import { formatDateTime, formatINR } from '@/utils/formatters';
import { cn } from '@/utils/cn';

/**
 * Phase 27 part 6 modules. Pure components: every number comes from props the page already loaded from the API,
 * so nothing here invents data and nothing adds a new backend call.
 */

export type ActionCenterProps = {
  pendingApprovals: number;
  overdueMembers: number;
  overduePending: number;
  freeFirstLevelSlots: number;
  nextMeeting?: { title: string; starts_at?: string | null } | null;
  meetingHoldTitle?: string | null;
  stageTodo: string[];
};

/** Leader "Today's actions": the short list of things that need the Leader now, each linking to where it is done. */
export const LeaderActionCenter: React.FC<ActionCenterProps> = (p) => {
  const { pt } = usePt();
  const rows: { key: string; tone: 'rose' | 'amber' | 'sky' | 'slate'; icon: React.ReactNode; text: string; to: string; cta: string }[] = [];
  if (p.meetingHoldTitle) {
    rows.push({ key: 'hold', tone: 'rose', icon: <AlertTriangle className="h-4 w-4" />, to: '/leader/commission', cta: pt('portal.act.cta.comm', 'See commission'),
      text: pt('portal.act.hold', 'Commission is on hold because you missed "{t}". Attend the next meeting.', { t: p.meetingHoldTitle }) });
  }
  if (p.pendingApprovals > 0) {
    rows.push({ key: 'appr', tone: 'amber', icon: <UserPlus className="h-4 w-4" />, to: '/leader/members', cta: pt('portal.act.cta.review', 'Review'),
      text: pt('portal.act.pending', '{n} member registration(s) are waiting for review.', { n: p.pendingApprovals }) });
  }
  if (p.overdueMembers > 0) {
    rows.push({ key: 'due', tone: 'rose', icon: <Users className="h-4 w-4" />, to: '/leader/team', cta: pt('portal.act.cta.team', 'Open My Team'),
      text: pt('portal.act.overdue', '{n} member(s) have overdue payments ({a} pending). Ask them to pay.', { n: p.overdueMembers, a: formatINR(p.overduePending) }) });
  }
  if (p.nextMeeting) {
    rows.push({ key: 'meet', tone: 'sky', icon: <CalendarClock className="h-4 w-4" />, to: '/leader/dashboard', cta: '',
      text: pt('portal.act.meeting', 'Next meeting: {t} on {d}. Attendance decides your commission.', { t: p.nextMeeting.title, d: p.nextMeeting.starts_at ? formatDateTime(p.nextMeeting.starts_at) : '—' }) });
  }
  if (p.freeFirstLevelSlots > 0) {
    rows.push({ key: 'slot', tone: 'slate', icon: <UserPlus className="h-4 w-4" />, to: '/leader/members', cta: pt('portal.act.cta.invite', 'Share invite'),
      text: pt('portal.act.slots', 'You have {n} free first-level slot(s). Share your reference ID to fill them.', { n: p.freeFirstLevelSlots }) });
  }
  if (p.stageTodo.length > 0) {
    rows.push({ key: 'stage', tone: 'slate', icon: <ListChecks className="h-4 w-4" />, to: '/leader/commission', cta: pt('portal.act.cta.stage', 'See stage'),
      text: pt('portal.act.stage', 'For your next stage: {t}', { t: p.stageTodo[0] }) });
  }
  const tone: Record<string, string> = { rose: 'bg-rose-50 text-rose-800', amber: 'bg-amber-50 text-amber-900', sky: 'bg-sky-50 text-sky-900', slate: 'bg-slate-100 text-slate-800' };
  return (
    <Panel title={pt('portal.act.title', 'Today’s actions')} hint={pt('portal.act.hint', 'What needs your attention right now')} action={<ListChecks className="h-4 w-4 text-brand-600" aria-hidden />}>
      {rows.length === 0 ? (
        <p className="flex items-center gap-2 py-4 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4" aria-hidden />{pt('portal.act.none', 'Nothing needs your attention. Well done.')}</p>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((r) => (
            <li key={r.key} className={cn('flex items-start justify-between gap-3 rounded-xl px-3 py-2.5 text-sm', tone[r.tone])}>
              <span className="flex min-w-0 items-start gap-2"><span className="mt-0.5 shrink-0">{r.icon}</span><span>{r.text}</span></span>
              {r.cta ? <Link to={r.to} className="shrink-0 text-xs font-bold underline">{r.cta}</Link> : null}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
};

/** Leader "what would I earn" calculator. An estimate from the office's current rate; the real amount is calculated and approved by the office. */
export const CommissionEstimator: React.FC<{ ratePercent?: string; tdsPercent?: string; engineEnabled?: boolean }> = ({ ratePercent, tdsPercent, engineEnabled }) => {
  const { pt } = usePt();
  const [raw, setRaw] = useState('');
  const value = Number(raw.replace(/[^0-9.]/g, ''));
  const rate = Number(ratePercent);
  const tds = Number(tdsPercent);
  const ready = Number.isFinite(rate) && Number.isFinite(tds) && ratePercent !== undefined;
  const gross = ready && value > 0 ? (value * rate) / 100 : 0;
  const tdsAmt = (gross * (ready ? tds : 0)) / 100;
  return (
    <Panel title={pt('portal.est.title', 'Commission estimator')} hint={pt('portal.est.hint', 'An estimate only. The office calculates and approves the real amount.')} action={<Calculator className="h-4 w-4 text-brand-600" aria-hidden />}>
      {!ready ? (
        <p className="py-4 text-sm text-slate-500">{pt('portal.est.na', 'The commission rate is not available right now.')}</p>
      ) : (
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-slate-600">
            {pt('portal.est.input', 'Plot sale value (₹)')}
            <input inputMode="numeric" value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="1000000"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-brand-600 focus:outline-none" />
          </label>
          <dl className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl bg-slate-50 p-3"><dt className="text-slate-500">{pt('portal.est.gross', 'Gross')} ({rate}%)</dt><dd className="mt-1 text-sm font-extrabold">{formatINR(gross)}</dd></div>
            <div className="rounded-xl bg-slate-50 p-3"><dt className="text-slate-500">TDS ({tds}%)</dt><dd className="mt-1 text-sm font-extrabold">{formatINR(tdsAmt)}</dd></div>
            <div className="rounded-xl bg-emerald-50 p-3"><dt className="text-emerald-800">{pt('portal.est.net', 'You receive')}</dt><dd className="mt-1 text-sm font-extrabold text-emerald-900">{formatINR(gross - tdsAmt)}</dd></div>
          </dl>
          {engineEnabled === false ? <p className="rounded-lg bg-amber-50 px-2 py-1 text-[11px] text-amber-900">{pt('portal.ops.comm.off', 'Commission is not active yet. Amounts appear here once the office starts it.')}</p> : null}
        </div>
      )}
    </Panel>
  );
};

export type ChecklistItem = { key: string; label: string; done: boolean; to?: string };

/** Member "Getting started": a short checklist so a new Member knows what is left (KYC, documents, first payment ...). */
export const MemberChecklist: React.FC<{ items: ChecklistItem[] }> = ({ items }) => {
  const { pt } = usePt();
  const done = items.filter((i) => i.done).length;
  if (items.length === 0 || done === items.length) return null;
  return (
    <Panel title={pt('portal.chk.title', 'Getting started')} hint={`${done} / ${items.length} ${pt('portal.chk.done', 'steps done')}`} action={<ListChecks className="h-4 w-4 text-brand-600" aria-hidden />}>
      <div className="mb-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={done} aria-label={pt('portal.chk.title', 'Getting started')}>
        <div className="h-full rounded-full bg-brand-600 transition-[width] duration-700" style={{ width: `${(done / items.length) * 100}%` }} />
      </div>
      <ul className="space-y-2">
        {items.map((i) => (
          <li key={i.key} className="flex items-center justify-between gap-3 text-sm">
            <span className={cn('flex items-center gap-2', i.done ? 'text-slate-500 line-through' : 'font-semibold text-slate-900')}>
              {i.done ? <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden /> : <Circle className="h-4 w-4 text-slate-400" aria-hidden />}{i.label}
            </span>
            {!i.done && i.to ? <Link to={i.to} className="text-xs font-bold text-brand-800 hover:underline">{pt('portal.chk.go', 'Do it')}</Link> : null}
          </li>
        ))}
      </ul>
    </Panel>
  );
};
