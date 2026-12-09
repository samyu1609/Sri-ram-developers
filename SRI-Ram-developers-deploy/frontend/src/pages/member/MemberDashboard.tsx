import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CalendarClock, FileCheck2, Landmark, Home, IndianRupee, Receipt, ShieldCheck, UserRound, Wallet } from 'lucide-react';
import { KpiGrid, KpiItem, LoadingState, PageShell } from '@/components/portal';
import { MyTeamCard } from '@/components/member/MyTeamCard';
import { MemberTreeSummaryCard } from '@/components/portal/MemberTreeSummaryCard';
import { Panel, Ring, StatusBars, TrendChart, RangeTabs, BarItem, SeriesPoint } from '@/components/dashboard/DashKit';
import { useAuth } from '@/context/AuthContext';
import { dashboardApi } from '@/services/api';
import { formatDateTime, formatINR } from '@/utils/formatters';
import { usePt } from '@/components/portal/i18n';
import { leaderOpsApi } from '@/services/leaderOpsService';
import { insightsApi } from '@/services/insightsService';
import { AnnouncementsCard } from '@/components/leader/InsightsParts';
import { LandTable } from '@/components/leader/OpsParts';
import { MemberChecklist } from '@/components/dashboard/ExtraModules';

const istDay = (offsetDays: number): string => new Date(Date.now() + offsetDays * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export const MemberDashboard: React.FC = () => {
  const { pt } = usePt();
  const { user } = useAuth();
  const [days, setDays] = useState(30);
  const range = useMemo(() => ({ date_from: istDay(-(days - 1)), date_to: istDay(0) }), [days]);
  const dash = useQuery({ queryKey: ['member-dashboard', range], queryFn: () => dashboardApi.member(range), retry: 0 });

  const land = useQuery({ queryKey: ['member-land-holdings'], queryFn: leaderOpsApi.memberLand, retry: 0 });
  const notices = useQuery({ queryKey: ['member-announcements'], queryFn: insightsApi.memberAnnouncements, retry: 0 });

  if (dash.isLoading) return <LoadingState />;

  const d = (dash.data?.data ?? {}) as Record<string, any>;
  const profile = d.profile ?? {};
  const k = d.kpis ?? {};
  const bookings: any[] = d.bookings?.latest ?? [];
  const ledger: any[] = d.payments?.ledger ?? [];
  const payBy = d.payments?.by_status ?? {};
  const docsBy = d.documents?.by_status ?? {};
  const visits: any[] = d.site_visits?.upcoming ?? [];
  const services = d.service_requests ?? { total: 0 };
  const leader = profile.leader as { full_name?: string; reference_id?: string } | null | undefined;
  const agreed = num(k.agreed_total);
  const paid = num(k.paid_total);
  const pct = agreed > 0 ? Math.round((paid / agreed) * 100) : 0;

  const tiles: KpiItem[] = [
    { id: 'paid', label: pt('portal.dash.mem2.k.paid', 'Total paid'), value: formatINR(paid, true), sub: pt('portal.dash.mem2.k.paids', 'Across my active bookings'), icon: IndianRupee, accent: 'teal' },
    { id: 'bal', label: pt('portal.dash.mem2.k.bal', 'Balance to pay'), value: formatINR(num(k.pending_balance), true), sub: pt('portal.dash.mem2.k.bals', 'Still pending on my bookings'), icon: Wallet, accent: 'amber' },
    { id: 'book', label: pt('portal.dash.mem2.k.book', 'Active bookings'), value: k.active_bookings ?? 0, sub: `${k.bookings ?? 0} ${pt('portal.dash.mem2.k.books', 'in total')}`, icon: Home, accent: 'brand' },
    { id: 'rec', label: pt('portal.dash.mem2.k.rec', 'Receipts issued'), value: k.receipts_issued ?? 0, sub: pt('portal.dash.mem2.k.recs', 'Verified payments'), icon: Receipt, accent: 'blue' },
    { id: 'ver', label: pt('portal.dash.mem2.k.ver', 'Awaiting verification'), value: k.payments_pending_verification ?? 0, sub: pt('portal.dash.mem2.k.vers', 'Payments the office is checking'), icon: ShieldCheck, accent: 'violet' },
    { id: 'land', label: pt('portal.dash.mem2.k.land', 'Land recorded for me'), value: land.data ? formatINR(num(land.data.verified_total), true) : '—', sub: land.data ? `${land.data.items.filter((i) => i.status === 'VERIFIED').length} ${pt('portal.dash.mem2.k.lands', 'verified entries')}` : '', icon: Landmark, accent: 'teal' },
    { id: 'doc', label: pt('portal.dash.mem2.k.doc', 'Documents pending'), value: k.documents_pending ?? 0, sub: pt('portal.dash.mem2.k.docs', 'Waiting for review'), icon: FileCheck2, accent: 'rose' },
  ];

  const payItems: BarItem[] = [
    { key: 'VERIFIED', label: pt('portal.dash.mem2.pay.verified', 'Verified'), value: num(payBy.VERIFIED), barClass: 'bg-brand-600' },
    { key: 'PENDING', label: pt('portal.dash.mem2.pay.pending', 'Waiting for verification'), value: num(payBy.PENDING), barClass: 'bg-amber-400' },
    { key: 'REJECTED', label: pt('portal.dash.mem2.pay.rejected', 'Rejected'), value: num(payBy.REJECTED), barClass: 'bg-rose-400' },
    { key: 'REFUNDED', label: pt('portal.dash.mem2.pay.refunded', 'Refunded'), value: num(payBy.REFUNDED), barClass: 'bg-slate-400' },
  ];
  const docItems: BarItem[] = [
    { key: 'dv', label: pt('portal.dash.mem2.doc.verified', 'Documents verified'), value: num(docsBy.VERIFIED), barClass: 'bg-brand-600' },
    { key: 'dp', label: pt('portal.dash.mem2.doc.pending', 'Documents pending'), value: num(docsBy.PENDING), barClass: 'bg-amber-400' },
    { key: 'dr', label: pt('portal.dash.mem2.doc.rejected', 'Documents rejected'), value: num(docsBy.REJECTED), barClass: 'bg-rose-400' },
    { key: 'sr', label: pt('portal.dash.mem2.doc.services', 'Service requests'), value: num(services.total), barClass: 'bg-sky-400' },
  ];
  const rangeOptions = [
    { value: 7, label: pt('portal.dash.ldr2.range.7', '7 days') },
    { value: 30, label: pt('portal.dash.ldr2.range.30', '30 days') },
    { value: 90, label: pt('portal.dash.ldr2.range.90', '90 days') },
  ];

  return (
    <PageShell>
      <section
        className="relative overflow-hidden rounded-3xl bg-brand-900 text-white shadow-lg"
        style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.045) 1px, transparent 1px)',
          backgroundSize: '34px 34px',
        }}
      >
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="min-w-0 space-y-4">
            <div>
              <p className="text-xs font-semibold text-brand-200">{pt('portal.dash.mem2.hero.welcome', 'Member dashboard')}</p>
              <h1 className="mt-1 break-words text-2xl font-extrabold sm:text-3xl">{profile.full_name || user?.name || pt('portal.dash.mem.crumb', 'Member')}</h1>
              <p className="mt-1 text-sm text-brand-100">{pt('portal.dash.mem2.hero.sub', 'Your payments, receipts, bookings and Leader in one place')}</p>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                <dt className="text-[11px] font-semibold text-brand-200">{pt('portal.dash.mem2.hero.mid', 'Member ID')}</dt>
                <dd className="mt-0.5 font-mono text-base font-bold tracking-wide">{profile.member_login_id ?? '—'}</dd>
              </div>
              <div className="rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                <dt className="text-[11px] font-semibold text-brand-200">{pt('portal.dash.mem2.hero.leader', 'My Leader')}</dt>
                <dd className="mt-0.5 text-base font-bold">{leader?.full_name ?? '—'}</dd>
                {leader?.reference_id ? <dd className="font-mono text-[11px] text-brand-200">{leader.reference_id}</dd> : null}
              </div>
            </dl>
            <div className="flex flex-wrap gap-2 text-[11px] font-bold">
              <span className="rounded-full bg-white/15 px-3 py-1">{pt('portal.dash.mem2.hero.reg', 'Registration')}: {profile.registration_status ?? '—'}</span>
              <span className="rounded-full bg-white/15 px-3 py-1">KYC: {profile.kyc_status ?? pt('portal.dash.mem.notsub', 'Not submitted')}</span>
              <span className="rounded-full bg-white/15 px-3 py-1">{pt('portal.dash.mem2.hero.notif', 'Unread notifications')}: {k.unread_notifications ?? 0}</span>
            </div>
          </div>
          <Ring value={paid} max={agreed} label={`${pct}%`} caption={pt('portal.dash.mem2.hero.progress', 'Paid of agreed price')} />
        </div>
      </section>

      {dash.isError ? (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{pt('portal.dash.mem.err', 'Some account information could not be loaded. Refresh or contact support if the issue continues.')}</div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-extrabold text-slate-900">{pt('portal.dash.mem2.overview', 'My account overview')}</h2>
        <RangeTabs options={rangeOptions} value={days} onChange={setDays} ariaLabel={pt('portal.dash.ldr2.range.label', 'Date range')} />
      </div>

      <AnnouncementsCard items={notices.data} />
      <MemberChecklist
        items={[
          { key: 'kyc', label: pt('portal.chk.kyc', 'Complete your KYC'), done: profile.kyc_status === 'VERIFIED', to: '/member/profile' },
          { key: 'book', label: pt('portal.chk.book', 'Have a plot booking linked'), done: bookings.length > 0 },
          { key: 'pay', label: pt('portal.chk.pay', 'Make your first verified payment'), done: num(payBy.VERIFIED) > 0, to: '/member/payments' },
          { key: 'doc', label: pt('portal.chk.doc', 'Get your documents verified'), done: num(docsBy.VERIFIED) > 0, to: '/member/profile' },
        ]}
      />
      <KpiGrid items={tiles} />

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title={pt('portal.dash.mem2.trend.title', 'My payments over time')} hint={pt('portal.dash.mem2.trend.hint', 'Verified payments per day in the selected range')}>
          <TrendChart
            data={(d.charts?.payments_by_day ?? []) as SeriesPoint[]}
            metric="amount"
            format={(n) => formatINR(n)}
            emptyText={pt('portal.dash.mem2.trend.empty', 'No verified payments in this range yet.')}
          />
        </Panel>
        <Panel title={pt('portal.dash.mem2.pays.title', 'Payment status')} hint={pt('portal.dash.mem2.pays.hint', 'All my payments')}>
          <StatusBars items={payItems} emptyText={pt('portal.dash.mem2.pays.empty', 'No payments recorded yet.')} />
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title={pt('portal.dash.mem.mybk', 'My bookings')} hint={pt('portal.dash.mem2.bk.hint', 'Payment progress for each plot')}>
          {bookings.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">{pt('portal.dash.mem.nobk', 'No property bookings are linked to your account yet.')}</p>
          ) : (
            <ul className="space-y-4">
              {bookings.map((b) => {
                const a = num(b.agreed_total_price);
                const p = a > 0 ? Math.min(100, Math.round((num(b.total_paid_amount) / a) * 100)) : 0;
                return (
                  <li key={b.id} className="text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{b.booking_number} · {b.plot_number || pt('portal.dash.mem.prop', 'Property')}</span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">{b.status}</span>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p} aria-label={String(b.booking_number)}>
                      <div className="h-full rounded-full bg-brand-600 transition-[width] duration-700" style={{ width: `${p}%` }} />
                    </div>
                    <div className="mt-1 flex justify-between text-xs text-slate-500">
                      <span>{pt('portal.dash.mem.paid', 'Paid')} {formatINR(num(b.total_paid_amount))} ({p}%)</span>
                      <span>{pt('portal.dash.mem2.bk.bal', 'Balance')} {formatINR(num(b.pending_balance))}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <Panel title={pt('portal.dash.mem2.misc.title', 'Documents and services')} hint={pt('portal.dash.mem2.misc.hint', 'Review status of what I submitted')}>
          <StatusBars items={docItems} emptyText={pt('portal.dash.mem2.misc.empty', 'Nothing submitted yet.')} />
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title={pt('portal.dash.mem2.led.title', 'Receipts and payment history')} hint={pt('portal.dash.mem2.led.hint', 'Latest entries in the selected range; open Payments for PDF receipts')}
          action={<Link className="text-xs font-bold text-brand-800 hover:underline" to="/member/payments">{pt('portal.dash.mem.hist', 'View payment history')}</Link>}>
          {ledger.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">{pt('portal.dash.mem2.led.empty', 'No payments in this range.')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[11px] text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">{pt('portal.dash.mem2.led.date', 'Date')}</th>
                    <th className="py-2 pr-3">{pt('portal.dash.mem2.led.stage', 'Stage')}</th>
                    <th className="py-2 pr-3 text-right">{pt('portal.dash.mem2.led.amt', 'Amount')}</th>
                    <th className="py-2 pr-3">{pt('portal.dash.mem2.led.status', 'Status')}</th>
                    <th className="py-2">{pt('portal.dash.mem2.led.rec', 'Receipt')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledger.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-3 whitespace-nowrap">{p.date ? formatDateTime(p.date) : '—'}</td>
                      <td className="py-2.5 pr-3">{p.stage}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">{formatINR(num(p.amount))}</td>
                      <td className="py-2.5 pr-3">{p.status}</td>
                      <td className="py-2.5 font-mono">{p.receipt_number ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <Panel title={pt('portal.dash.mem2.vis.title', 'Upcoming site visits')} action={<CalendarClock className="h-4 w-4 text-brand-600" aria-hidden />}>
          {visits.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">{pt('portal.dash.mem2.vis.none', 'No site visits are scheduled.')}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {visits.map((v) => (
                <li key={v.id} className="py-3 text-sm">
                  <p className="font-semibold text-slate-900">{v.project}</p>
                  <p className="text-xs text-brand-800">{v.scheduled_at ? formatDateTime(v.scheduled_at) : '—'}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel
        title={pt('portal.dash.mem2.land.title', 'Land recorded for me')}
        hint={pt('portal.dash.mem2.land.hint', 'Entries made by the office; only verified entries count in the total')}
        action={<Landmark className="h-4 w-4 text-brand-600" aria-hidden />}
      >
        {land.data ? (
          <LandTable v={land.data} empty={pt('portal.dash.mem2.land.empty', 'No land has been recorded for you yet.')} />
        ) : (
          <p className="py-6 text-center text-sm text-slate-500">{land.isLoading ? '…' : pt('portal.dash.mem2.land.empty', 'No land has been recorded for you yet.')}</p>
        )}
      </Panel>

      <MyTeamCard />
      <MemberTreeSummaryCard />

      <div className="flex flex-wrap gap-3">
        <Link className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white" to="/member/payments"><Receipt className="h-4 w-4" aria-hidden />{pt('portal.dash.mem.hist', 'View payment history')}</Link>
        <Link className="rounded-lg border border-emerald-800 px-4 py-2 text-sm font-semibold text-emerald-900" to="/member/my-leader">{pt('portal.dash.mem2.link.leader', 'My Leader')}</Link>
        <Link className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold" to="/member/profile"><UserRound className="h-4 w-4" aria-hidden />{pt('portal.dash.mem.pd', 'Profile and documents')}</Link>
      </div>
    </PageShell>
  );
};
