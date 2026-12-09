import React, { useEffect, useState } from 'react';
import { CalendarCheck, ClipboardList, Download, FileSpreadsheet, FileText, Home, MessageSquare } from 'lucide-react';
import { Button, FilterDate, FilterSelect, FilterBar, StatusBadge, usePt, type StatusTone } from '@/components/portal';
import { useToast } from '@/context/ToastContext';
import { formatDate, formatINR } from '@/utils/formatters';
import {
  PORTFOLIO_KYC_STATUSES, PORTFOLIO_STATUSES,
  type CustomerDetail, type CustomerQuery, type ExportFormat, type OnboardingProgress,
  type PortfolioKycStatus, type RegistrationStatus,
} from '@/services/portfolioService';

/** Message of an API error. The api client already turns server errors into readable `Error`s. */
export const errMsg = (e: unknown, fallback: string): string =>
  (e instanceof Error && e.message) ? e.message : fallback;

/** UI hint only: the server is the authority. `*` is the Super Admin wildcard. */
export const hasPerm = (permissions: string[], needed: string): boolean =>
  permissions.includes('*') || permissions.includes(needed);

const asNum = (v: string | undefined): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
export const money = (v: string | undefined): string => formatINR(asNum(v));
export const dateOrDash = (v: string | null | undefined): string => (v ? formatDate(v) : '-');

/** Delays a fast-changing value (search box) so the API is not called on every keystroke. */
export const useDebounced = <T,>(value: T, ms = 350): T => {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
};

// ---- badges -----------------------------------------------------------------------------------
const REG_TONE: Record<RegistrationStatus, StatusTone> = {
  APPROVED: 'success', PENDING_APPROVAL: 'warning', REJECTED: 'danger', DRAFT: 'info', WITHDRAWN: 'neutral',
};
const KYC_TONE: Record<PortfolioKycStatus, StatusTone> = {
  VERIFIED: 'success', UNDER_REVIEW: 'warning', PENDING: 'info', REJECTED: 'danger', WITHDRAWN: 'neutral',
};

export const RegistrationBadge: React.FC<{ status: RegistrationStatus }> = ({ status }) => {
  const { pt } = usePt();
  return <StatusBadge status={status} tone={REG_TONE[status] ?? 'neutral'} label={pt(`portal.onb.status.${status.toLowerCase()}`, status)} />;
};

export const KycBadge: React.FC<{ status: PortfolioKycStatus | null }> = ({ status }) => {
  const { pt } = usePt();
  if (!status) return <span className="text-xs text-slate-400">-</span>;
  return <StatusBadge status={status} tone={KYC_TONE[status] ?? 'neutral'} label={pt(`portal.pf.kyc.${status.toLowerCase()}`, status)} />;
};

// ---- progress / capacity ----------------------------------------------------------------------
const STEP_LABELS: Array<[string, string, string]> = [
  ['details_submitted', 'portal.pf.step.details', 'Details submitted'],
  ['mobile_verified', 'portal.pf.step.mobile', 'Mobile verified'],
  ['email_verified', 'portal.pf.step.email', 'Email verified'],
  ['password_set', 'portal.pf.step.password', 'Password set'],
  ['consent_accepted', 'portal.pf.step.consent', 'Consent accepted'],
  ['admin_approved', 'portal.pf.step.approved', 'Admin approved'],
];

export const OnboardingBar: React.FC<{ progress: OnboardingProgress; compact?: boolean }> = ({ progress, compact }) => {
  const { pt } = usePt();
  const pct = Math.max(0, Math.min(100, progress.percent));
  return (
    <div className="min-w-[96px]">
      <div className="flex items-center gap-2">
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-label={pt('portal.pf.onboarding', 'Onboarding progress')}
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200"
        >
          <div className={`h-full rounded-full ${pct === 100 ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${pct}%` }} />
        </div>
        <span className="w-9 text-right text-[11px] font-bold tabular-nums text-slate-700">{pct}%</span>
      </div>
      {!compact && (
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">
          {STEP_LABELS.map(([key, msgKey, en]) => (
            <li key={key} className={`flex items-center gap-1.5 text-xs ${progress.steps[key] ? 'text-emerald-700' : 'text-slate-500'}`}>
              <span aria-hidden className={`h-2 w-2 rounded-full ${progress.steps[key] ? 'bg-emerald-500' : 'bg-slate-300'}`} />
              {pt(msgKey, en)}
              <span className="sr-only">{progress.steps[key] ? pt('portal.pf.done', 'done') : pt('portal.pf.notDone', 'not done')}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** used / limit bar. Turns amber at 90% and red when full, so a Leader can see capacity at a glance. */
export const CapacityBar: React.FC<{ used: number; limit: number; label?: string }> = ({ used, limit, label }) => {
  const { pt } = usePt();
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const tone = used >= limit ? 'bg-rose-500' : pct >= 90 ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-semibold text-slate-700">{label ?? pt('portal.pf.capacity', 'Capacity')}</span>
        <span className="font-bold tabular-nums text-slate-900">{used} / {limit}</span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={used}
        aria-label={pt('portal.pf.capacityAria', 'Customers assigned out of the maximum allowed')}
        className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-200"
      >
        <div className={`h-full rounded-full transition-[width] ${tone}`} style={{ width: `${pct}%` }} />
      </div>
      {used >= limit && <p className="mt-1 text-[11px] font-semibold text-rose-700">{pt('portal.pf.full', 'Full: no more customers can be assigned.')}</p>}
    </div>
  );
};

// ---- export -----------------------------------------------------------------------------------
export const ExportButtons: React.FC<{ onExport: (f: ExportFormat) => Promise<void>; hint?: string }> = ({ onExport, hint }) => {
  const { pt } = usePt();
  const toast = useToast();
  const [busy, setBusy] = useState<ExportFormat | null>(null);

  const run = async (f: ExportFormat) => {
    if (busy) return;
    setBusy(f);
    try {
      await onExport(f);
      toast.success(pt('portal.pf.exported', 'Export downloaded'), pt('portal.pf.exportedHint', 'Contact details are masked. The export is recorded in the audit log.'));
    } catch (e) {
      toast.error(pt('portal.pf.exportFail', 'Export failed'), errMsg(e, pt('portal.pf.exportFailHint', 'You may not have permission, or too many rows match.')));
    } finally {
      setBusy(null);
    }
  };

  const items: Array<[ExportFormat, string, React.ReactNode]> = [
    ['csv', 'CSV', <FileText key="c" className="h-3.5 w-3.5" />],
    ['xlsx', 'Excel', <FileSpreadsheet key="x" className="h-3.5 w-3.5" />],
    ['pdf', 'PDF', <Download key="p" className="h-3.5 w-3.5" />],
  ];
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={pt('portal.pf.exportGroup', 'Export the filtered customers')}>
      {items.map(([f, label, icon]) => (
        <Button key={f} variant="secondary" size="sm" leftIcon={icon} isLoading={busy === f} disabled={busy !== null && busy !== f} onClick={() => run(f)}>
          {label}
        </Button>
      ))}
      {hint && <span className="text-[11px] text-slate-500">{hint}</span>}
    </div>
  );
};

// ---- filters ----------------------------------------------------------------------------------
export interface FilterState {
  q: string;
  status: RegistrationStatus | '';
  kyc_status: PortfolioKycStatus | '';
  registered_from: string;
  registered_to: string;
}
export const EMPTY_FILTERS: FilterState = { q: '', status: '', kyc_status: '', registered_from: '', registered_to: '' };

export const filtersToQuery = (f: FilterState): CustomerQuery => ({
  q: f.q, status: f.status, kyc_status: f.kyc_status, registered_from: f.registered_from, registered_to: f.registered_to,
});

export const CustomerFilters: React.FC<{
  value: FilterState;
  onChange: (next: FilterState) => void;
  placeholder?: string;
}> = ({ value, onChange, placeholder }) => {
  const { pt } = usePt();
  const set = (patch: Partial<FilterState>) => onChange({ ...value, ...patch });
  const dateBad = !!value.registered_from && !!value.registered_to && value.registered_from > value.registered_to;
  const active = JSON.stringify(value) !== JSON.stringify(EMPTY_FILTERS);
  return (
    <div className="space-y-2">
      <FilterBar
        search={value.q}
        onSearchChange={(q) => set({ q })}
        searchPlaceholder={placeholder ?? pt('portal.pf.searchPh', 'Member ID, name or mobile digits')}
        onClear={() => onChange(EMPTY_FILTERS)}
        hasActiveFilters={active}
      >
        <FilterSelect
          label={pt('portal.pf.status', 'Status')}
          value={value.status}
          onChange={(v) => set({ status: v as RegistrationStatus | '' })}
          allLabel={pt('portal.onb.filter.all', 'All')}
          options={PORTFOLIO_STATUSES.map((s) => ({ value: s, label: pt(`portal.onb.status.${s.toLowerCase()}`, s) }))}
        />
        <FilterSelect
          label={pt('portal.pf.kyc', 'KYC status')}
          value={value.kyc_status}
          onChange={(v) => set({ kyc_status: v as PortfolioKycStatus | '' })}
          allLabel={pt('portal.onb.filter.all', 'All')}
          options={PORTFOLIO_KYC_STATUSES.map((s) => ({ value: s, label: pt(`portal.pf.kyc.${s.toLowerCase()}`, s) }))}
        />
        <FilterDate label={pt('portal.pf.regFrom', 'Registered from')} value={value.registered_from} onChange={(v) => set({ registered_from: v })} />
        <FilterDate label={pt('portal.pf.regTo', 'Registered to')} value={value.registered_to} onChange={(v) => set({ registered_to: v })} />
      </FilterBar>
      {dateBad && (
        <p role="alert" className="text-xs font-semibold text-rose-700">
          {pt('portal.pf.badRange', 'The start date must not be after the end date.')}
        </p>
      )}
    </div>
  );
};

/** True while the date range is self-contradictory; callers skip the request instead of showing a 422. */
export const rangeInvalid = (f: FilterState): boolean => !!f.registered_from && !!f.registered_to && f.registered_from > f.registered_to;

// ---- customer detail --------------------------------------------------------------------------
const Block: React.FC<{ icon: React.ReactNode; title: string; total: number; shown: number; limit: number; children: React.ReactNode }> = ({
  icon, title, total, shown, limit, children,
}) => {
  const { pt } = usePt();
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <span aria-hidden className="text-brand-700">{icon}</span>
        {title}
        <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold tabular-nums text-slate-700">{total}</span>
      </h3>
      {total === 0 ? (
        <p className="mt-2 text-xs text-slate-500">{pt('portal.pf.none', 'Nothing recorded yet.')}</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100">{children}</ul>
      )}
      {total > shown && (
        <p className="mt-2 text-[11px] text-slate-500">{pt('portal.pf.showingLatest', 'Showing the latest {n} of {total}.', { n: Math.min(shown, limit), total })}</p>
      )}
    </section>
  );
};

const Row: React.FC<{ primary: React.ReactNode; secondary?: React.ReactNode; status: string }> = ({ primary, secondary, status }) => (
  <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
    <div className="min-w-0">
      <div className="font-semibold text-slate-900">{primary}</div>
      {secondary && <div className="text-slate-500">{secondary}</div>}
    </div>
    <StatusBadge status={status} />
  </li>
);

const Fact: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="min-w-0">
    <dt className="text-[11px] font-bold text-slate-500">{label}</dt>
    <dd className="mt-0.5 break-words text-sm text-slate-900">{children}</dd>
  </div>
);

/** Customer detail body. ADMIN additionally gets the Leader and the booking amounts; the server decides that, not this prop. */
export const CustomerDetailPanel: React.FC<{ detail: CustomerDetail; footer?: React.ReactNode }> = ({ detail, footer }) => {
  const { pt } = usePt();
  const lim = detail.list_limit;
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <Fact label={pt('portal.pf.memberId', 'Member ID')}><span className="font-mono">{detail.member_login_id ?? '-'}</span></Fact>
        <Fact label={pt('portal.pf.status', 'Status')}><RegistrationBadge status={detail.status} /></Fact>
        <Fact label={pt('portal.pf.mobile', 'Mobile')}><span className="font-mono">{detail.mobile_masked}</span></Fact>
        <Fact label={pt('portal.pf.email', 'Email')}><span className="font-mono">{detail.email_masked}</span></Fact>
        <Fact label={pt('portal.pf.kyc', 'KYC status')}><KycBadge status={detail.kyc_status} /></Fact>
        <Fact label={pt('portal.pf.city', 'City / State')}>{[detail.city, detail.state].filter(Boolean).join(', ') || '-'}</Fact>
        <Fact label={pt('portal.pf.registered', 'Registered')}>{dateOrDash(detail.registered_at)}</Fact>
        <Fact label={pt('portal.pf.decided', 'Decision date')}>{dateOrDash(detail.decided_at)}</Fact>
        {detail.leader && (
          <Fact label={pt('portal.pf.leader', 'Assigned Leader')}>
            <span className="font-semibold">{detail.leader.full_name ?? '-'}</span>{' '}
            <span className="font-mono text-xs text-slate-600">{detail.leader.reference_id}</span>
          </Fact>
        )}
      </dl>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-2 text-sm font-bold text-slate-900">{pt('portal.pf.onboarding', 'Onboarding progress')}</h3>
        <OnboardingBar progress={detail.onboarding} />
      </section>

      <Block icon={<MessageSquare className="h-4 w-4" />} title={pt('portal.pf.enquiries', 'Property enquiries')} total={detail.enquiries.total} shown={detail.enquiries.items.length} limit={lim}>
        {detail.enquiries.items.map((e) => <Row key={e.id} primary={e.project ?? '-'} secondary={dateOrDash(e.created_at)} status={e.status} />)}
      </Block>
      <Block icon={<CalendarCheck className="h-4 w-4" />} title={pt('portal.pf.visits', 'Site visits')} total={detail.site_visits.total} shown={detail.site_visits.items.length} limit={lim}>
        {detail.site_visits.items.map((v) => <Row key={v.id} primary={v.project ?? '-'} secondary={dateOrDash(v.scheduled_at)} status={v.status} />)}
      </Block>
      <Block icon={<Home className="h-4 w-4" />} title={pt('portal.pf.bookings', 'Property bookings')} total={detail.bookings.total} shown={detail.bookings.items.length} limit={lim}>
        {detail.bookings.items.map((b) => (
          <Row
            key={b.id}
            primary={<>{b.booking_number}{b.plot_number ? ` / ${pt('portal.pf.plot', 'Plot')} ${b.plot_number}` : ''}</>}
            secondary={b.agreed_total_price !== undefined
              ? `${dateOrDash(b.booking_date)} - ${pt('portal.pf.paid', 'Paid')} ${money(b.total_paid_amount)} / ${money(b.agreed_total_price)}`
              : dateOrDash(b.booking_date)}
            status={b.status}
          />
        ))}
      </Block>
      <Block icon={<ClipboardList className="h-4 w-4" />} title={pt('portal.pf.services', 'Service requests')} total={detail.service_requests.total} shown={detail.service_requests.items.length} limit={lim}>
        {detail.service_requests.items.map((s) => (
          <Row key={`${s.kind}-${s.id}`} primary={s.title ?? s.kind} secondary={`${pt(`portal.pf.kind.${s.kind.toLowerCase()}`, s.kind)} - ${dateOrDash(s.created_at)}`} status={s.status} />
        ))}
      </Block>

      <p className="text-[11px] text-slate-500">
        {pt('portal.pf.privacyNote', 'KYC documents, Aadhaar, PAN and bank details are never shown here. Contact details are masked.')}
      </p>
      {footer}
    </div>
  );
};
