import React, { useMemo, useState } from 'react';
import { CalendarCheck, CheckCircle2, Copy, GitFork, IndianRupee, Landmark, UserCheck, Users, Wallet } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { KpiGrid, KpiItem, LoadingState, PageShell } from '@/components/portal';
import { Panel, Ring, LevelStack, StatusBars, TrendChart, RangeTabs, BarItem, LevelRow, SeriesPoint } from '@/components/dashboard/DashKit';
import { useAuth } from '@/context/AuthContext';
import { dashboardApi, membershipApi, partnersApi } from '@/services/api';
import { formatDateTime, formatINR } from '@/utils/formatters';
import { usePt } from '@/components/portal/i18n';
import { GrowthSnapshot } from '@/components/leader/OpsParts';
import { CommissionEstimator, LeaderActionCenter } from '@/components/dashboard/ExtraModules';
import { leaderOpsApi } from '@/services/leaderOpsService';
import { insightsApi } from '@/services/insightsService';
import { AnnouncementsCard, HealthCard, PaymentDueCard, StatementButton } from '@/components/leader/InsightsParts';

type PartnerDashboard = {
  partner: { partner_code: string; referral_reference_id?: string; verification_status: string; rera_registration_number: string };
  direct_bookings_count: number;
  direct_bookings: Array<{ booking_id: string; booking_number: string; booking_status: string; agreed_total_price: string; total_paid_amount: string }>;
  brokerage_ledger: Array<{ net_payable: string; status: string }>;
};

/** Calendar days in India Standard Time, `YYYY-MM-DD`, matching the API's IST range rule. */
const istDay = (offsetDays: number): string => {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
};

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export const LeaderDashboardPage: React.FC<{ onNavigate?: (module: string) => void }> = () => {
  const { user } = useAuth();
  const { pt } = usePt();
  const queryClient = useQueryClient();
  const [days, setDays] = useState(30);
  const [copied, setCopied] = useState(false);

  const range = useMemo(() => ({ date_from: istDay(-(days - 1)), date_to: istDay(0) }), [days]);
  const dash = useQuery({ queryKey: ['leader-dashboard', range], queryFn: () => dashboardApi.leader(range), retry: 0 });
  const partner = useQuery({ queryKey: ['myReraPartnerDashboard'], queryFn: partnersApi.getMyPartnerDashboard, retry: 0 });
  const applicationsQuery = useQuery({ queryKey: ['leader-member-applications'], queryFn: () => membershipApi.listApplications(), retry: 0 });
  const review = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVED' | 'REJECTED' }) =>
      membershipApi.reviewLeaderApplication(id, {
        decision,
        reason: decision === 'REJECTED' ? window.prompt(pt('portal.dash.ldr.rejprompt', 'Enter a rejection reason')) || pt('portal.dash.ldr.rejdef', 'Application requires correction') : undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leader-member-applications'] });
      queryClient.invalidateQueries({ queryKey: ['leader-dashboard'] });
    },
  });

  const myStage = useQuery({ queryKey: ['my-stage'], queryFn: leaderOpsApi.myStage, retry: 0 });
  const myComm = useQuery({ queryKey: ['my-commissions'], queryFn: leaderOpsApi.myCommissions, retry: 0 });
  const myLand = useQuery({ queryKey: ['my-land'], queryFn: leaderOpsApi.myLand, retry: 0 });
  const insights = useQuery({ queryKey: ['my-insights'], queryFn: insightsApi.myInsights, retry: 0 });
  const notices = useQuery({ queryKey: ['leader-announcements'], queryFn: insightsApi.leaderAnnouncements, retry: 0 });

  if (dash.isLoading) return <LoadingState />;

  const d = (dash.data?.data ?? {}) as Record<string, any>;
  const profile = d.profile ?? {};
  const capacity = d.capacity ?? { assigned_customers: 0, capacity_limit: 128, available_capacity: 128 };
  const kpis = d.kpis ?? {};
  const network = d.network ?? { placed_members: 0, deepest_level: 0, levels: [], direct: { left: 0, right: 0, filled: 0, slots: 2 } };
  const collections = d.collections ?? { by_status: {}, collected_total: '0.00', paying_members: 0, series: [] };
  const charts = d.charts ?? {};
  const meetings = d.meetings ?? { available: false, upcoming: [], past: [], my_attendance_counts: {} };
  const attendance = meetings.my_attendance_counts ?? {};
  const regs = d.registrations?.by_status ?? {};
  const enquiries = d.enquiries ?? {};
  const visits = d.site_visits?.by_status ?? {};

  const partnerData = partner.data?.data as PartnerDashboard | undefined;
  const bookings = partnerData?.direct_bookings ?? [];
  const ledger = partnerData?.brokerage_ledger ?? [];
  const payable = ledger.filter((r) => r.status === 'APPROVED' || r.status === 'PAID').reduce((sum, r) => sum + num(r.net_payable), 0);
  const pendingApplications = (applicationsQuery.data?.data || []).filter((a: any) => a.leader_review_status === 'PENDING');

  const copyRef = async () => {
    try {
      await navigator.clipboard.writeText(String(profile.reference_id ?? ''));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const tiles: KpiItem[] = [
    { id: 'placed', label: pt('portal.dash.ldr2.k.placed', 'Members in my tree'), value: network.placed_members, sub: `${capacity.assigned_customers} / ${capacity.capacity_limit} ${pt('portal.dash.ldr2.k.slots', 'slots used')}`, icon: Users, accent: 'brand' },
    { id: 'pending', label: pt('portal.dash.ldr2.k.pending', 'Awaiting approval'), value: kpis.pending_registrations ?? 0, sub: pt('portal.dash.ldr2.k.pendings', 'New registrations in the queue'), icon: UserCheck, accent: 'amber' },
    { id: 'collected', label: pt('portal.dash.ldr2.k.collected', 'Collected from my members'), value: formatINR(num(collections.collected_total), true), sub: pt('portal.dash.ldr2.k.collecteds', 'Verified payments, all time'), icon: IndianRupee, accent: 'teal' },
    { id: 'paying', label: pt('portal.dash.ldr2.k.paying', 'Members who have paid'), value: collections.paying_members ?? 0, sub: `${pt('portal.dash.ldr2.k.payings', 'out of')} ${network.placed_members}`, icon: Wallet, accent: 'blue' },
    { id: 'kyc', label: pt('portal.dash.ldr2.k.kyc', 'KYC verified'), value: kpis.kyc_verified ?? 0, sub: `${kpis.pending_kyc ?? 0} ${pt('portal.dash.ldr2.k.kycs', 'under review')}`, icon: CheckCircle2, accent: 'violet' },
    { id: 'meet', label: pt('portal.dash.ldr2.k.meet', 'Meetings attended'), value: attendance.PRESENT ?? 0, sub: `${attendance.ABSENT ?? 0} ${pt('portal.dash.ldr2.k.meets', 'missed')}`, icon: CalendarCheck, accent: 'rose' },
  ];

  const statusBars = (obj: Record<string, number>, labels: Record<string, string>, tones: Record<string, string>): BarItem[] =>
    Object.keys(labels).map((k) => ({ key: k, label: labels[k], value: num(obj[k]), barClass: tones[k] ?? 'bg-brand-500' }));

  const regItems = statusBars(
    regs,
    {
      APPROVED: pt('portal.dash.ldr2.reg.approved', 'Approved'),
      PENDING_APPROVAL: pt('portal.dash.ldr2.reg.pending', 'Pending approval'),
      DRAFT: pt('portal.dash.ldr2.reg.draft', 'In progress'),
      REJECTED: pt('portal.dash.ldr2.reg.rejected', 'Rejected'),
    },
    { APPROVED: 'bg-brand-600', PENDING_APPROVAL: 'bg-amber-400', DRAFT: 'bg-sky-400', REJECTED: 'bg-rose-400' },
  );
  const payItems = statusBars(
    collections.by_status ?? {},
    {
      VERIFIED: pt('portal.dash.ldr2.pay.verified', 'Verified'),
      PENDING: pt('portal.dash.ldr2.pay.pending', 'Waiting for verification'),
      REJECTED: pt('portal.dash.ldr2.pay.rejected', 'Rejected'),
      REFUNDED: pt('portal.dash.ldr2.pay.refunded', 'Refunded'),
    },
    { VERIFIED: 'bg-brand-600', PENDING: 'bg-amber-400', REJECTED: 'bg-rose-400', REFUNDED: 'bg-slate-400' },
  );
  const interestItems: BarItem[] = [
    { key: 'e_new', label: pt('portal.dash.ldr2.int.enqnew', 'New enquiries'), value: num(enquiries.NEW), barClass: 'bg-sky-400' },
    { key: 'e_conv', label: pt('portal.dash.ldr2.int.enqconv', 'Enquiries converted'), value: num(enquiries.CONVERTED), barClass: 'bg-brand-600' },
    { key: 'v_sched', label: pt('portal.dash.ldr2.int.vsched', 'Visits scheduled'), value: num(visits.SCHEDULED) + num(visits.CONFIRMED), barClass: 'bg-amber-400' },
    { key: 'v_done', label: pt('portal.dash.ldr2.int.vdone', 'Visits completed'), value: num(visits.COMPLETED), barClass: 'bg-brand-600' },
  ];

  const levels: LevelRow[] = network.levels ?? [];
  const rangeOptions = [
    { value: 7, label: pt('portal.dash.ldr2.range.7', '7 days') },
    { value: 30, label: pt('portal.dash.ldr2.range.30', '30 days') },
    { value: 90, label: pt('portal.dash.ldr2.range.90', '90 days') },
  ];
  const direct = network.direct ?? { left: 0, right: 0, filled: 0, slots: 2 };
  const upcoming: any[] = meetings.upcoming ?? [];

  return (
    <PageShell>
      {/* ───────── Identity band ───────── */}
      <section
        className="relative overflow-hidden rounded-3xl bg-brand-900 text-white shadow-lg"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.045) 1px, transparent 1px)',
          backgroundSize: '34px 34px',
        }}
      >
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="min-w-0 space-y-4">
            <div>
              <p className="text-xs font-semibold text-brand-200">{pt('portal.dash.ldr2.hero.welcome', 'Leader dashboard')}</p>
              <h1 className="mt-1 break-words text-2xl font-extrabold sm:text-3xl">{profile.full_name || user?.name || pt('portal.dash.ldr.partner', 'Partner')}</h1>
              <p className="mt-1 text-sm text-brand-100">
                {[profile.business_name, profile.city].filter(Boolean).join(' · ') || pt('portal.dash.ldr2.hero.sub', 'Your members, collections and meetings at a glance')}
              </p>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                <dt className="text-[11px] font-semibold text-brand-200">{pt('portal.dash.ldr.lid', 'Leader ID')}</dt>
                <dd className="mt-0.5 font-mono text-base font-bold tracking-wide">{profile.login_id ?? '—'}</dd>
              </div>
              <div className="rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                <dt className="text-[11px] font-semibold text-brand-200">{pt('portal.dash.ldr.rid', 'Reference ID')}</dt>
                <dd className="mt-0.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-base font-bold tracking-wide">{profile.reference_id ?? pt('portal.dash.ldr.pend', 'Pending assignment')}</span>
                  {profile.reference_id ? (
                    <button
                      type="button"
                      onClick={copyRef}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-300 px-2.5 py-1 text-[11px] font-bold text-brand-950 hover:bg-amber-200"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden />
                      {copied ? pt('portal.dash.ldr2.hero.copied', 'Copied') : pt('portal.dash.ldr2.hero.copy', 'Copy')}
                    </button>
                  ) : null}
                </dd>
              </div>
            </dl>
            <div className="flex flex-wrap gap-2 text-[11px] font-bold">
              <span className="rounded-full bg-white/15 px-3 py-1">{pt('portal.dash.ldr2.hero.status', 'Account')}: {profile.status ?? '—'}</span>
              <span className="rounded-full bg-white/15 px-3 py-1">KYC: {profile.kyc_status ?? '—'}</span>
              <span className="rounded-full bg-white/15 px-3 py-1">
                {pt('portal.dash.ldr2.hero.direct', 'First-level slots')}: {direct.filled} / {direct.slots}
              </span>
            </div>
          </div>
          <Ring
            value={num(capacity.assigned_customers)}
            max={num(capacity.capacity_limit) || 128}
            label={`${capacity.assigned_customers} / ${capacity.capacity_limit}`}
            caption={pt('portal.dash.ldr2.hero.tree', 'Tree capacity used')}
          />
        </div>
      </section>

      {dash.isError ? (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {pt('portal.dash.ldr2.err', 'Your dashboard figures could not be loaded. Refresh the page; contact the office if this continues.')}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-extrabold text-slate-900">{pt('portal.dash.ldr2.overview', 'Performance overview')}</h2>
        <RangeTabs options={rangeOptions} value={days} onChange={setDays} ariaLabel={pt('portal.dash.ldr2.range.label', 'Date range')} />
      </div>

      <KpiGrid items={tiles} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <LeaderActionCenter
            pendingApprovals={pendingApplications.length}
            overdueMembers={insights.data?.payment_due?.members_overdue ?? 0}
            overduePending={num(insights.data?.payment_due?.total_pending)}
            freeFirstLevelSlots={Math.max(num(direct.slots) - num(direct.filled), 0)}
            nextMeeting={upcoming[0] ? { title: upcoming[0].meeting_title, starts_at: upcoming[0].starts_at } : null}
            meetingHoldTitle={myComm.data?.meeting_hold?.title ?? null}
            stageTodo={(myStage.data?.checks ?? []).filter((c) => !c.ok).map((c) => c.detail)}
          />
        </div>
        <CommissionEstimator ratePercent={myComm.data?.rate_percent} tdsPercent={myComm.data?.tds_percent} engineEnabled={myComm.data?.engine_enabled} />
      </div>
      <AnnouncementsCard items={notices.data} />
      <GrowthSnapshot stage={myStage.data} comm={myComm.data} land={myLand.data} />
      <div className="grid gap-6 lg:grid-cols-2">
        <HealthCard h={insights.data?.health} />
        <PaymentDueCard due={insights.data?.payment_due} />
      </div>
      <div className="flex justify-end"><StatementButton onOpen={() => { void insightsApi.openStatement(); }} /></div>

      {/* ───────── Money + tree ───────── */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title={pt('portal.dash.ldr2.col.title', 'Payments received from my members')}
          hint={pt('portal.dash.ldr2.col.hint', 'Verified payments per day in the selected range')}
        >
          <TrendChart
            data={(charts.collections_by_day ?? []) as SeriesPoint[]}
            metric="amount"
            format={(n) => formatINR(n)}
            emptyText={pt('portal.dash.ldr2.col.empty', 'No verified member payments in this range yet.')}
          />
        </Panel>
        <Panel
          title={pt('portal.dash.ldr2.tree.title', 'Binary tree fill')}
          hint={pt('portal.dash.ldr2.tree.hint', 'Level n has 2ⁿ slots; members fill them in order')}
          action={<GitFork className="h-4 w-4 text-brand-600" aria-hidden />}
        >
          <LevelStack levels={levels} levelLabel={(n) => `${pt('portal.dash.ldr2.tree.level', 'Level')} ${n}`} />
          <p className="mt-4 text-xs text-slate-500">
            {pt('portal.dash.ldr2.tree.left', 'Left leg')}: {direct.left} · {pt('portal.dash.ldr2.tree.right', 'Right leg')}: {direct.right} · {pt('portal.dash.ldr2.tree.deep', 'Deepest level')}: {network.deepest_level}
          </p>
        </Panel>
      </div>

      {/* ───────── Registrations ───────── */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title={pt('portal.dash.ldr2.reg.title', 'New registrations')} hint={pt('portal.dash.ldr2.reg.hint', 'Members who started registering under you')}>
          <TrendChart
            data={(charts.registrations_by_day ?? []) as SeriesPoint[]}
            metric="count"
            format={(n) => String(n)}
            emptyText={pt('portal.dash.ldr2.reg.empty', 'No registrations in this range yet.')}
            colorClass="text-amber-500"
            height={170}
          />
        </Panel>
        <Panel title={pt('portal.dash.ldr2.regs.title', 'Registration status')} hint={pt('portal.dash.ldr2.regs.hint', 'Within the selected range')}>
          <StatusBars items={regItems} emptyText={pt('portal.dash.ldr2.regs.empty', 'Nothing to show for this range.')} />
        </Panel>
        <Panel title={pt('portal.dash.ldr2.pays.title', 'Payment status')} hint={pt('portal.dash.ldr2.pays.hint', 'All payments by your members')}>
          <StatusBars items={payItems} emptyText={pt('portal.dash.ldr2.pays.empty', 'No member payments recorded yet.')} />
        </Panel>
      </div>

      {/* ───────── Meetings + interest ───────── */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title={pt('portal.dash.ldr2.meet.title', 'Weekly meetings')}
          hint={pt('portal.dash.ldr2.meet.hint', 'Your attendance is marked by the office after each meeting')}
          action={
            <div className="flex gap-1.5 text-[11px] font-bold">
              <span className="rounded-full bg-brand-50 px-2.5 py-1 text-brand-800">{pt('portal.dash.ldr2.meet.present', 'Present')} {attendance.PRESENT ?? 0}</span>
              <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-700">{pt('portal.dash.ldr2.meet.absent', 'Absent')} {attendance.ABSENT ?? 0}</span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">{pt('portal.dash.ldr2.meet.excused', 'Excused')} {attendance.EXCUSED ?? 0}</span>
            </div>
          }
        >
          {upcoming.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">{pt('portal.dash.ldr2.meet.none', 'No upcoming meetings are scheduled.')}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcoming.slice(0, 5).map((m) => (
                <li key={m.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{m.meeting_title}</p>
                    <p className="text-xs text-slate-500">{m.location || pt('portal.dash.ldr2.meet.noloc', 'Venue to be announced')}</p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-brand-800">{m.starts_at ? formatDateTime(m.starts_at) : '—'}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={pt('portal.dash.ldr2.int.title', 'Customer interest')} hint={pt('portal.dash.ldr2.int.hint', 'Only enquiries and visits from contacts your members verified')}>
          <StatusBars items={interestItems} emptyText={pt('portal.dash.ldr2.int.empty', 'No enquiries or site visits in this range.')} />
        </Panel>
      </div>

      {/* ───────── Commission + land (shown only from data the API really holds) ───────── */}
      <Panel
        title={pt('portal.dash.ldr2.com.title', 'Commission and land investment')}
        hint={pt('portal.dash.ldr2.com.hint', 'Commission and land amounts are shown from the office records only')}
        action={<Landmark className="h-4 w-4 text-brand-600" aria-hidden />}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">{pt('portal.dash.ldr.bl', 'Brokerage Ledger')}</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{formatINR(payable)}</p>
            <p className="mt-1 text-xs text-slate-500">{ledger.length} {pt('portal.dash.ldr.bls', 'direct booking records')}</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">{pt('portal.dash.ldr.db', 'Direct Attributed Bookings')}</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{partnerData?.direct_bookings_count ?? 0}</p>
            <p className="mt-1 text-xs text-slate-500">{formatINR(bookings.reduce((sum, b) => sum + num(b.agreed_total_price), 0), true)} {pt('portal.dash.ldr.dvs', 'Current attributed bookings')}</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">{pt('portal.dash.ldr2.com.team', 'Team commission paid (after TDS)')}</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{myComm.data ? formatINR(num(myComm.data.totals_net.paid)) : '—'}</p>
            <p className="mt-1 text-xs text-slate-500">
              {myComm.data
                ? pt('portal.dash.ldr2.com.teams', '{a} approved, {w} waiting for approval', { a: formatINR(num(myComm.data.totals_net.approved)), w: formatINR(num(myComm.data.totals_net.calculated)) })
                : ''}
            </p>
            {myComm.data && !myComm.data.engine_enabled ? <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-[11px] text-amber-900">{pt('portal.ops.comm.off', 'Commission is not active yet. Amounts appear here once the office starts it.')}</p> : null}
            {myComm.data?.meeting_hold ? <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-[11px] text-amber-900">{pt('portal.ops.comm.hold', 'On hold after missed meeting "{t}". Attend the next one.', { t: myComm.data.meeting_hold.title })}</p> : null}
          </div>
          <div className="rounded-xl border border-slate-200 p-4 sm:col-span-3">
            <p className="text-xs font-semibold text-slate-500">{pt('portal.dash.ldr2.land', 'My land investment (verified)')}</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{myLand.data ? formatINR(num(myLand.data.verified_total)) : '—'}</p>
            <p className="mt-1 text-xs text-slate-500">
              {myLand.data
                ? pt('portal.dash.ldr2.lands', '{n} verified entries · {a} sq ft', { n: myLand.data.items.filter((i) => i.status === 'VERIFIED').length, a: myLand.data.verified_area_sqft })
                : pt('portal.dash.ldr2.landn', 'Land recorded by the office appears here.')}
            </p>
          </div>
        </div>
      </Panel>

      {/* ───────── Review queue (existing workflow) ───────── */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b px-5 py-4">
          <h2 className="font-semibold text-slate-900">{pt('portal.dash.ldr.rev', 'Assigned member review requests')}</h2>
          <p className="text-xs text-slate-500">{pt('portal.dash.ldr.revs', 'Only applicants assigned to your verified Leader account are listed.')}</p>
        </div>
        {applicationsQuery.isLoading ? (
          <p className="p-5 text-sm text-slate-500">{pt('portal.dash.ldr.load', 'Loading assigned applications\u2026')}</p>
        ) : applicationsQuery.isError ? (
          <p role="alert" className="p-5 text-sm text-amber-800">{pt('portal.dash.ldr.loaderr', 'Could not load assigned applications.')}</p>
        ) : pendingApplications.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">{pt('portal.dash.ldr.nopend', 'No pending member reviews.')}</p>
        ) : (
          <div className="divide-y">
            {pendingApplications.map((a: any) => (
              <div key={a.application_id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <div className="font-medium text-slate-900">{a.full_name} · {a.member_id}</div>
                  <div className="text-xs text-slate-500">{a.referral_reference_id} · {a.leader_review_status}</div>
                </div>
                <div className="flex gap-2">
                  <button disabled={review.isPending} onClick={() => review.mutate({ id: a.application_id, decision: 'APPROVED' })} className="rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                    {pt('portal.dash.ldr.appr', 'Approve for Admin review')}
                  </button>
                  <button disabled={review.isPending} onClick={() => review.mutate({ id: a.application_id, decision: 'REJECTED' })} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-800 disabled:opacity-50">
                    {pt('portal.dash.ldr.rej', 'Reject')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <Panel
        title={pt('portal.dash.ldr2.team.title', 'My team tree')}
        hint={pt('portal.dash.ldr2.team.hint', 'Open the full tree to see every member, their payments and receipts')}
        action={<Link to="/leader/team" className="rounded-lg bg-emerald-800 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-900">{pt('portal.dash.ldr2.team.open', 'Open My Team')}</Link>}
      >
        <p className="text-sm text-slate-600">
          {pt('portal.dash.ldr2.team.body', '{n} members are placed in your tree. Click a member there to see details, payments and overdue amounts.', { n: network.placed_members })}
        </p>
      </Panel>

      {bookings.length > 0 ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-bold text-slate-900">{pt('portal.dash.ldr.mydb', 'My Direct Bookings')}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">{pt('portal.dash.ldr.th1', 'Booking')}</th>
                  <th className="px-4 py-3">{pt('portal.dash.ldr.th2', 'Status')}</th>
                  <th className="px-4 py-3 text-right">{pt('portal.dash.ldr.th3', 'Agreed value')}</th>
                  <th className="px-4 py-3 text-right">{pt('portal.dash.ldr.th4', 'Paid')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.booking_id}>
                    <td className="px-4 py-3 font-semibold">{b.booking_number}</td>
                    <td className="px-4 py-3">{b.booking_status}</td>
                    <td className="px-4 py-3 text-right">{formatINR(num(b.agreed_total_price))}</td>
                    <td className="px-4 py-3 text-right">{formatINR(num(b.total_paid_amount))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </PageShell>
  );
};
