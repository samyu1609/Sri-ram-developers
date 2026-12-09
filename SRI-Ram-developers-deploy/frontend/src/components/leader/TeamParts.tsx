import React, { useState } from 'react';
import { ChevronDown, ChevronRight, FileText } from 'lucide-react';
import { StatusBadge, usePt, type StatusTone } from '@/components/portal';
import { Ring } from '@/components/dashboard/DashKit';
import { cn } from '@/utils/cn';
import { formatDate, formatINR } from '@/utils/formatters';
import { leaderTeamApi, type MoneyBrief, type PaymentHealth, type TeamMemberDetail, type TeamNode } from '@/services/leaderTeamService';

const asNum = (v: string | undefined): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
export const inr = (v: string | undefined): string => (v === undefined ? '-' : formatINR(asNum(v)));
export const dateOrDash = (v: string | null | undefined): string => (v ? formatDate(v) : '-');

export const HEALTH_TONE: Record<PaymentHealth, StatusTone> = {
  OVERDUE: 'danger', NO_BOOKING: 'neutral', ON_TRACK: 'success', COMPLETED: 'info',
};
const HEALTH_DOT: Record<PaymentHealth, string> = {
  OVERDUE: 'bg-rose-500', NO_BOOKING: 'bg-slate-400', ON_TRACK: 'bg-emerald-500', COMPLETED: 'bg-blue-500',
};
export const HEALTH_BAR: Record<PaymentHealth, string> = {
  OVERDUE: 'bg-rose-500', NO_BOOKING: 'bg-slate-400', ON_TRACK: 'bg-emerald-500', COMPLETED: 'bg-blue-500',
};

export const useHealthLabel = () => {
  const { pt } = usePt();
  return (h: PaymentHealth): string => ({
    OVERDUE: pt('portal.team.health.overdue', 'Overdue'),
    NO_BOOKING: pt('portal.team.health.nobooking', 'No booking yet'),
    ON_TRACK: pt('portal.team.health.ontrack', 'Paying on time'),
    COMPLETED: pt('portal.team.health.completed', 'Fully paid'),
  }[h]);
};

export const HealthBadge: React.FC<{ health: PaymentHealth }> = ({ health }) => {
  const label = useHealthLabel();
  return <StatusBadge status={health} tone={HEALTH_TONE[health]} label={label(health)} />;
};

// ------------------------------------------------------------------ binary tree
const Branch: React.FC<{
  node: TeamNode; depth: number; openDepth: number; needle: string; selected: string | null; showMoney: boolean;
  onSelect: (id: string) => void;
}> = ({ node, depth, openDepth, needle, selected, showMoney, onSelect }) => {
  const { pt } = usePt();
  const label = useHealthLabel();
  const [open, setOpen] = useState(depth < openDepth);
  const kids = node.children;
  const hit = needle !== '' && `${node.full_name} ${node.member_login_id ?? ''}`.toLowerCase().includes(needle);
  const m = node.money;
  return (
    <li className="relative">
      <div className="flex items-stretch gap-1.5">
        <button
          type="button"
          onClick={() => kids.length && setOpen((v) => !v)}
          disabled={!kids.length}
          aria-expanded={kids.length ? open : undefined}
          aria-label={pt('portal.team.tree.toggle', 'Show or hide members under this member')}
          className="flex w-6 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30"
        >
          {kids.length ? (open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />) : <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />}
        </button>
        <button
          type="button"
          onClick={() => onSelect(node.registration_id)}
          className={cn(
            'flex min-w-0 flex-1 items-center gap-3 rounded-xl border bg-white px-3 py-2 text-left shadow-sm transition hover:border-emerald-400 hover:shadow-md',
            selected === node.registration_id ? 'border-emerald-600 ring-2 ring-emerald-200' : 'border-slate-200',
            hit && 'bg-amber-50 ring-2 ring-amber-300',
          )}
        >
          <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', HEALTH_DOT[m.health])} title={label(m.health)} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-extrabold text-slate-900">{node.full_name}</span>
            <span className="block truncate font-mono text-[10px] text-slate-500">
              {node.member_login_id ?? '-'} · {pt('portal.team.tree.level', 'Level')} {node.level}{node.side ? ` · ${node.side === 'LEFT' ? pt('portal.team.tree.left', 'Left') : pt('portal.team.tree.right', 'Right')}` : ''}
            </span>
          </span>
          {showMoney && m.paid_percent !== undefined && m.bookings > 0 && (
            <span className="hidden shrink-0 text-[10px] font-bold tabular-nums text-slate-600 sm:block">{m.paid_percent}%</span>
          )}
          {m.overdue_count > 0 && (
            <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">{pt('portal.team.health.overdue', 'Overdue')}</span>
          )}
          {node.descendants > 0 && (
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">+{node.descendants}</span>
          )}
        </button>
      </div>
      {open && kids.length > 0 && (
        <ul className="ml-3 mt-1.5 space-y-1.5 border-l-2 border-slate-200 pl-4">
          {kids.map((c) => <Branch key={c.registration_id} node={c} depth={depth + 1} openDepth={openDepth} needle={needle} selected={selected} showMoney={showMoney} onSelect={onSelect} />)}
        </ul>
      )}
    </li>
  );
};

export const TeamTreeView: React.FC<{
  nodes: TeamNode[]; openDepth: number; needle: string; selected: string | null; showMoney: boolean; onSelect: (id: string) => void;
}> = ({ nodes, openDepth, needle, selected, showMoney, onSelect }) => (
  <ul className="space-y-1.5">
    {nodes.map((n) => <Branch key={n.registration_id} node={n} depth={0} openDepth={openDepth} needle={needle} selected={selected} showMoney={showMoney} onSelect={onSelect} />)}
  </ul>
);

// ------------------------------------------------------------------ member detail (drawer body)
const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-2">
    <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">{title}</h3>
    {children}
  </section>
);

const Th: React.FC<{ children?: React.ReactNode; right?: boolean }> = ({ children, right }) => (
  <th className={cn('px-3 py-2 text-[10px] font-bold uppercase text-slate-600', right && 'text-right')}>{children}</th>
);

export const MemberDetailPanel: React.FC<{ detail: TeamMemberDetail; onOpenMember: (id: string) => void }> = ({ detail, onOpenMember }) => {
  const { pt } = usePt();
  const p = detail.profile;
  const m: MoneyBrief = detail.money;
  const chip = 'rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-emerald-400 hover:text-emerald-800';

  return (
    <div className="space-y-6 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <HealthBadge health={m.health} />
        {p.level !== null && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">{pt('portal.team.tree.level', 'Level')} {p.level}{p.side ? ` · ${p.side === 'LEFT' ? pt('portal.team.tree.left', 'Left') : pt('portal.team.tree.right', 'Right')}` : ''}</span>}
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">{p.status}</span>
        {m.pending_payments > 0 && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">{pt('portal.team.detail.awaiting', '{n} payment(s) awaiting verification', { n: m.pending_payments })}</span>}
      </div>

      <Section title={pt('portal.team.detail.profile', 'Member details')}>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs">
          <div><dt className="text-slate-500">{pt('portal.pf.memberId', 'Member ID')}</dt><dd className="font-mono font-bold">{p.member_login_id ?? '-'}</dd></div>
          <div><dt className="text-slate-500">{pt('portal.pf.mobile', 'Mobile')}</dt><dd className="font-mono font-bold">{p.mobile_masked}</dd></div>
          <div><dt className="text-slate-500">{pt('portal.team.detail.email', 'Email')}</dt><dd className="break-all font-bold">{p.email_masked}</dd></div>
          <div><dt className="text-slate-500">{pt('portal.team.detail.city', 'City')}</dt><dd className="font-bold">{[p.city, p.state].filter(Boolean).join(', ') || '-'}</dd></div>
          <div><dt className="text-slate-500">{pt('portal.pf.registered', 'Registered')}</dt><dd className="font-bold">{dateOrDash(p.registered_at)}</dd></div>
          <div><dt className="text-slate-500">{pt('portal.team.detail.approved', 'Approved')}</dt><dd className="font-bold">{dateOrDash(p.approved_at)}</dd></div>
          <div><dt className="text-slate-500">{pt('portal.team.detail.lastLogin', 'Last login')}</dt><dd className="font-bold">{dateOrDash(p.last_login_at)}</dd></div>
          <div><dt className="text-slate-500">{pt('portal.pf.onboarding', 'Onboarding progress')}</dt><dd className="font-bold">{p.onboarding.percent}%</dd></div>
        </dl>
      </Section>

      {p.level !== null && (
        <Section title={pt('portal.team.detail.position', 'Position in my tree')}>
          <p className="text-xs text-slate-600">
            {detail.upline.length === 0
              ? pt('portal.team.detail.direct', 'Directly under you (first level).')
              : pt('portal.team.detail.upline', 'Above this member, nearest to you first:')}
          </p>
          {detail.upline.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {detail.upline.map((u, i) => (
                <React.Fragment key={u.registration_id}>
                  {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
                  <button type="button" className={chip} onClick={() => onOpenMember(u.registration_id)}>{u.full_name}</button>
                </React.Fragment>
              ))}
            </div>
          )}
          <p className="pt-1 text-xs text-slate-600">
            {pt('portal.team.detail.below', 'Directly below: {n} · everyone below: {all}', { n: detail.direct_children.length, all: detail.descendants })}
          </p>
          {detail.direct_children.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {detail.direct_children.map((c) => (
                <button key={c.registration_id} type="button" className={chip} onClick={() => onOpenMember(c.registration_id)}>
                  {c.side === 'LEFT' ? 'L' : 'R'} · {c.full_name}
                </button>
              ))}
            </div>
          )}
        </Section>
      )}

      {!detail.money_visible ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          {pt('portal.team.moneyHidden', 'Payment amounts and receipts are not shown to Leaders at the moment. The office can see them.')}
        </p>
      ) : (
        <>
          <Section title={pt('portal.team.detail.payment', 'Payment position')}>
            <div className="flex flex-wrap items-center gap-5 rounded-xl border border-slate-200 p-4">
              <Ring value={m.paid_percent ?? 0} max={100} size={104} label={`${m.paid_percent ?? 0}%`} strokeClass="stroke-emerald-600" trackClass="stroke-slate-200" textClass="text-slate-900" caption={pt('portal.team.detail.paidOf', 'paid of agreed')} />
              <dl className="grid flex-1 grid-cols-2 gap-3 text-xs">
                <div><dt className="text-slate-500">{pt('portal.team.col.agreed', 'Agreed')}</dt><dd className="text-sm font-extrabold">{inr(m.agreed)}</dd></div>
                <div><dt className="text-slate-500">{pt('portal.team.col.paid', 'Paid')}</dt><dd className="text-sm font-extrabold text-emerald-700">{inr(m.paid)}</dd></div>
                <div><dt className="text-slate-500">{pt('portal.team.col.balance', 'Balance')}</dt><dd className="text-sm font-extrabold">{inr(m.balance)}</dd></div>
                <div><dt className="text-slate-500">{pt('portal.team.col.overdue', 'Overdue amount')}</dt><dd className={cn('text-sm font-extrabold', m.overdue_count > 0 && 'text-rose-700')}>{inr(m.overdue_amount)}</dd></div>
              </dl>
            </div>
          </Section>

          {detail.bookings.length > 0 && (
            <Section title={pt('portal.team.detail.bookings', 'Bookings')}>
              <ul className="space-y-3">
                {detail.bookings.map((b) => (
                  <li key={b.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                    <div className="mb-1.5 flex flex-wrap justify-between gap-1">
                      <span className="font-bold">{b.booking_number}{b.plot_number ? ` · ${pt('portal.team.detail.plot', 'Plot')} ${b.plot_number}` : ''}</span>
                      <span className="text-slate-500">{b.status}</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.min(100, b.paid_percent ?? 0)}%` }} />
                    </div>
                    <div className="mt-1.5 flex justify-between tabular-nums text-slate-600">
                      <span>{inr(b.paid)} / {inr(b.agreed)}</span>
                      <span>{pt('portal.team.col.balance', 'Balance')} {inr(b.balance)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {detail.milestones.length > 0 && (
            <Section title={pt('portal.team.detail.milestones', 'Payment schedule')}>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50"><tr><Th>{pt('portal.team.detail.stage', 'Stage')}</Th><Th>{pt('portal.team.detail.due', 'Due date')}</Th><Th right>{pt('portal.team.detail.pending', 'Pending')}</Th><Th>{pt('portal.pf.status', 'Status')}</Th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.milestones.map((x, i) => (
                      <tr key={`${x.booking_number}-${i}`} className={x.overdue ? 'bg-rose-50/60' : undefined}>
                        <td className="px-3 py-2 font-semibold">{x.stage}</td>
                        <td className="px-3 py-2">{dateOrDash(x.due_date)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{inr(x.pending)}</td>
                        <td className="px-3 py-2">{x.overdue ? <span className="font-bold text-rose-700">{pt('portal.team.health.overdue', 'Overdue')}</span> : x.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}

          <Section title={pt('portal.team.detail.payments', 'Payments and receipts')}>
            {detail.payments.items.length === 0 ? (
              <p className="text-xs text-slate-500">{pt('portal.team.detail.noPayments', 'No payments have been recorded yet.')}</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50"><tr><Th>{pt('portal.team.detail.date', 'Date')}</Th><Th right>{pt('portal.dash.mem2.led.amt', 'Amount')}</Th><Th>{pt('portal.dash.mem2.led.status', 'Status')}</Th><Th>{pt('portal.dash.mem2.led.rec', 'Receipt')}</Th><Th>{' '}</Th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.payments.items.map((x) => (
                      <tr key={x.id}>
                        <td className="px-3 py-2">{dateOrDash(x.date)}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">{inr(x.amount)}</td>
                        <td className="px-3 py-2"><StatusBadge status={x.status} /></td>
                        <td className="px-3 py-2 font-mono">{x.receipt_number ?? '-'}</td>
                        <td className="px-3 py-2">
                          {x.receipt_number ? <ReceiptButton paymentId={x.id} receiptNumber={x.receipt_number} /> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {detail.payments.total > detail.payments.items.length && (
                  <p className="border-t border-slate-100 px-3 py-2 text-[11px] text-slate-500">
                    {pt('portal.team.detail.latest', 'Showing the latest {n} of {total}.', { n: detail.payments.items.length, total: detail.payments.total })}
                  </p>
                )}
              </div>
            )}
          </Section>
        </>
      )}
    </div>
  );
};

/** Opens the receipt PDF of one payment in a new tab. Shows the server's reason inline when it is refused. */
export const ReceiptButton: React.FC<{ paymentId: string; receiptNumber?: string | null }> = ({ paymentId, receiptNumber }) => {
  const { pt } = usePt();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const open = async () => {
    setBusy(true);
    setErr(null);
    try {
      await leaderTeamApi.openReceipt(paymentId, receiptNumber, 'view');
    } catch (e) {
      setErr(e instanceof Error && e.message ? e.message : pt('portal.team.rcpt.fail', 'Could not open the receipt.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <button type="button" onClick={(e) => { e.stopPropagation(); void open(); }} disabled={busy}
        className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60">
        <FileText className="h-3 w-3" />{busy ? pt('portal.pf.loading', 'Loading') : pt('portal.team.rcpt.open', 'Receipt')}
      </button>
      {err && <span role="alert" className="max-w-[160px] text-[10px] font-semibold text-rose-700">{err}</span>}
    </span>
  );
};
