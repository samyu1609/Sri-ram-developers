/**
 * Phase 20 - Customer Portfolio API client.
 *
 *  - `leaderPortfolioApi`  /leader/portfolio/*  Server derives the Leader from the token. No Leader id is ever sent.
 *  - `memberPortfolioApi`  /member/portfolio/*  Server derives the Member from the token. No member id is ever sent.
 *  - `adminPortfolioApi`   /admin/portfolio/*   Admin master view, reassignment and ledger.
 *
 * Authorization is enforced by the backend on every call. Nothing here is a security boundary.
 */
import api from './api';

export type RegistrationStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';
export type PortfolioKycStatus = 'PENDING' | 'UNDER_REVIEW' | 'VERIFIED' | 'REJECTED' | 'WITHDRAWN';
export type LeaderAccountStatus = 'DRAFT' | 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';
export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

export const PORTFOLIO_STATUSES: RegistrationStatus[] = ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'WITHDRAWN'];
export const PORTFOLIO_KYC_STATUSES: PortfolioKycStatus[] = ['PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'WITHDRAWN'];
export const LEADER_ACCOUNT_STATUSES: LeaderAccountStatus[] = ['DRAFT', 'PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'REJECTED'];

/** Server limits. Mirrored only to keep the UI honest; the backend enforces them. */
export const MAX_PAGE_SIZE = 100;
export const REASON_MIN = 10;
export const REASON_MAX = 1000;
export const APPROVAL_REF_MIN = 3;
export const APPROVAL_REF_MAX = 60;

export interface PageMeta {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}
export interface Paged<T> {
  items: T[];
  meta: PageMeta;
}

export interface OnboardingProgress {
  percent: number;
  steps: Record<string, boolean>;
}

export interface LeaderRef {
  id: string;
  login_id: string;
  reference_id: string;
  full_name: string | null;
  status: LeaderAccountStatus;
}

export interface CustomerRow {
  id: string;
  member_login_id: string | null;
  full_name: string;
  mobile_masked: string;
  email_masked: string;
  status: RegistrationStatus;
  kyc_status: PortfolioKycStatus | null;
  onboarding: OnboardingProgress;
  city: string | null;
  registered_at: string | null;
  /** Present on Admin lists and details only. */
  leader?: LeaderRef;
}

export interface CountBlock {
  assigned_customers: number;
  capacity_limit: number;
  available_capacity: number;
  by_status: Record<RegistrationStatus, number>;
}

export interface ActivityCounts {
  [key: string]: number;
}

export interface LeaderProfile {
  login_id: string;
  reference_id: string;
  full_name: string;
  email: string;
  mobile: string | null;
  status: LeaderAccountStatus;
  kyc_status: string;
  business_name: string | null;
  city: string | null;
  state: string | null;
  activated_at: string | null;
  counts: CountBlock;
  activity: ActivityCounts;
}

export interface Section<T> {
  total: number;
  items: T[];
}
export interface EnquiryItem { id: string; project: string | null; status: string; created_at: string | null }
export interface SiteVisitItem { id: string; project: string | null; status: string; scheduled_at: string | null }
export interface BookingItem {
  id: string;
  booking_number: string;
  status: string;
  booking_date: string | null;
  plot_number: string | null;
  /** Admin audience only. */
  agreed_total_price?: string;
  total_paid_amount?: string;
  pending_balance?: string;
}
export interface ServiceItem { id: string; kind: 'SOIL_TEST' | 'ESTATE_ADDON' | 'CONSTRUCTION'; title: string | null; status: string; created_at: string | null }

export interface CustomerDetail extends CustomerRow {
  state: string | null;
  decided_at: string | null;
  buyer_kyc_status: string | null;
  enquiries: Section<EnquiryItem>;
  site_visits: Section<SiteVisitItem>;
  bookings: Section<BookingItem>;
  service_requests: Section<ServiceItem>;
  list_limit: number;
}

export interface AdminSummary {
  total_leaders: number;
  leaders_by_status: Record<string, number>;
  assigned_customers: number;
  customers_by_status: Record<RegistrationStatus, number>;
  leaders_at_capacity: number;
  capacity_limit: number;
}

export interface AdminLeaderRow extends LeaderRef {
  kyc_status: string;
  business_name: string | null;
  counts: CountBlock;
}

export interface LedgerEntry {
  id: string;
  registration_id: string;
  from_leader: Partial<LeaderRef> & { id: string };
  to_leader: Partial<LeaderRef> & { id: string };
  reason: string;
  approval_reference: string;
  approved_by: { id: string; login_id: string | null; full_name: string | null };
  created_at: string;
}

export interface ReassignInput {
  to_leader_id: string;
  reason: string;
  approval_reference: string;
}

// ---- Member self-view -------------------------------------------------------------------------
export interface MemberProfile {
  member_login_id: string;
  full_name: string;
  email: string;
  mobile: string | null;
  status: string;
  registered_at: string | null;
  city: string | null;
  state: string | null;
  kyc_status: string | null;
  assigned_leader: { full_name: string; reference_id: string; mobile_masked: string | null } | null;
}
export interface MemberBooking {
  id: string;
  booking_number: string;
  status: string;
  booking_date: string | null;
  plot_number: string | null;
  agreed_total_price: string;
  total_paid_amount: string;
  pending_balance: string;
}
export interface MemberTransaction {
  id: string;
  reference_number: string | null;
  type: string;
  amount: string;
  status: string;
  receipt_number: string | null;
  booking_id: string;
  created_at: string | null;
}
export interface MemberReceipt {
  id: string;
  receipt_number: string | null;
  amount: string;
  stage: string | null;
  method: string | null;
  booking_id: string;
  payment_date: string | null;
}
export interface MemberDocument {
  id: string;
  title: string;
  document_type: string;
  verification_status: string;
  document_date: string | null;
  created_at: string | null;
}
export interface MemberServiceRequests {
  limit: number;
  soil_tests: Section<{ id: string; category: string | null; status: string; created_at: string | null }>;
  estate_addons: Section<{ id: string; type: string | null; status: string; created_at: string | null }>;
  construction: Section<{ id: string; project_code: string | null; status: string; created_at: string | null }>;
}

// ---- helpers ----------------------------------------------------------------------------------
export interface CustomerQuery {
  q?: string;
  status?: RegistrationStatus | '';
  kyc_status?: PortfolioKycStatus | '';
  registered_from?: string;
  registered_to?: string;
  page?: number;
  page_size?: number;
}

/** Drops empty values so the server never sees `status=` (which would fail its pattern check). */
const clean = <T extends object>(params: T): Record<string, string | number> => {
  const out: Record<string, string | number> = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null) return;
    const s = typeof v === 'string' ? v.trim() : v;
    if (s === '') return;
    out[k] = s as string | number;
  });
  if (typeof out.page_size === 'number') out.page_size = Math.min(out.page_size, MAX_PAGE_SIZE);
  return out;
};

const paged = <T>(res: { data: { data: T[]; meta?: Partial<PageMeta> } }): Paged<T> => {
  const m = res.data.meta ?? {};
  const items = res.data.data ?? [];
  return {
    items,
    meta: {
      page: m.page ?? 1,
      page_size: m.page_size ?? items.length,
      total: m.total ?? items.length,
      total_pages: m.total_pages ?? 1,
    },
  };
};

const EXPORT_EXT: Record<ExportFormat, string> = { csv: 'csv', xlsx: 'xlsx', pdf: 'pdf' };

/** Saves a blob returned by an export endpoint. Server sets the real filename; this is the fallback. */
const saveBlob = (blob: Blob, disposition: string | undefined, fallback: string) => {
  const m = /filename="?([^";]+)"?/i.exec(disposition ?? '');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = m?.[1] ?? fallback;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

const download = async (path: string, params: Record<string, string | number>, format: ExportFormat) => {
  const res = await api.get(path, { params: { ...params, format }, responseType: 'blob', timeout: 120000 });
  saveBlob(res.data as Blob, res.headers?.['content-disposition'] as string | undefined, `portfolio.${EXPORT_EXT[format]}`);
};

// ---- Leader -----------------------------------------------------------------------------------
export const leaderPortfolioApi = {
  async me(): Promise<LeaderProfile> {
    return (await api.get('/leader/portfolio/me')).data.data;
  },
  async customers(q: CustomerQuery): Promise<Paged<CustomerRow>> {
    return paged<CustomerRow>(await api.get('/leader/portfolio/customers', { params: clean(q) }));
  },
  async customer(id: string): Promise<CustomerDetail> {
    return (await api.get(`/leader/portfolio/customers/${encodeURIComponent(id)}`)).data.data;
  },
  /** Exports the Leader's own filtered customers (masked). Needs portfolio:export_own. */
  async export(format: ExportFormat, q: CustomerQuery): Promise<void> {
    const { page: _p, page_size: _s, ...filters } = q;
    await download('/leader/portfolio/export', clean(filters), format);
  },
};

// ---- Member -----------------------------------------------------------------------------------
export const memberPortfolioApi = {
  async profile(): Promise<MemberProfile> {
    return (await api.get('/member/portfolio/profile')).data.data;
  },
  async bookings(page = 1, pageSize = 20): Promise<Paged<MemberBooking>> {
    return paged<MemberBooking>(await api.get('/member/portfolio/bookings', { params: clean({ page, page_size: pageSize }) }));
  },
  async transactions(page = 1, pageSize = 20): Promise<Paged<MemberTransaction>> {
    return paged<MemberTransaction>(await api.get('/member/portfolio/transactions', { params: clean({ page, page_size: pageSize }) }));
  },
  async receipts(page = 1, pageSize = 20): Promise<Paged<MemberReceipt>> {
    return paged<MemberReceipt>(await api.get('/member/portfolio/receipts', { params: clean({ page, page_size: pageSize }) }));
  },
  async documents(page = 1, pageSize = 20): Promise<Paged<MemberDocument>> {
    return paged<MemberDocument>(await api.get('/member/portfolio/documents', { params: clean({ page, page_size: pageSize }) }));
  },
  async serviceRequests(): Promise<MemberServiceRequests> {
    return (await api.get('/member/portfolio/service-requests')).data.data;
  },
};

// ---- Admin ------------------------------------------------------------------------------------
export interface AdminLeaderQuery {
  q?: string;
  status?: LeaderAccountStatus | '';
  page?: number;
  page_size?: number;
}
export interface AdminCustomerQuery extends CustomerQuery {
  leader_id?: string;
}

export const adminPortfolioApi = {
  async summary(): Promise<AdminSummary> {
    return (await api.get('/admin/portfolio/summary')).data.data;
  },
  async leaders(q: AdminLeaderQuery): Promise<Paged<AdminLeaderRow>> {
    return paged<AdminLeaderRow>(await api.get('/admin/portfolio/leaders', { params: clean(q) }));
  },
  async leaderCustomers(leaderId: string, q: CustomerQuery): Promise<Paged<CustomerRow>> {
    return paged<CustomerRow>(await api.get(`/admin/portfolio/leaders/${encodeURIComponent(leaderId)}/customers`, { params: clean(q) }));
  },
  async customers(q: AdminCustomerQuery): Promise<Paged<CustomerRow>> {
    return paged<CustomerRow>(await api.get('/admin/portfolio/customers', { params: clean(q) }));
  },
  async customer(id: string): Promise<CustomerDetail> {
    return (await api.get(`/admin/portfolio/customers/${encodeURIComponent(id)}`)).data.data;
  },
  async reassign(id: string, body: ReassignInput): Promise<{ customer: CustomerRow; ledger_id: string }> {
    return (await api.post(`/admin/portfolio/customers/${encodeURIComponent(id)}/reassign`, body)).data.data;
  },
  async customerHistory(id: string, page = 1, pageSize = 20): Promise<Paged<LedgerEntry>> {
    return paged<LedgerEntry>(await api.get(`/admin/portfolio/customers/${encodeURIComponent(id)}/reassignments`, { params: clean({ page, page_size: pageSize }) }));
  },
  async ledger(page = 1, pageSize = 20, leaderId?: string): Promise<Paged<LedgerEntry>> {
    return paged<LedgerEntry>(await api.get('/admin/portfolio/reassignments', { params: clean({ page, page_size: pageSize, leader_id: leaderId }) }));
  },
  /** Needs portfolio:export. Server masks, caps rows (10,000; PDF 2,000) and writes an audit entry. */
  async export(format: ExportFormat, q: AdminCustomerQuery): Promise<void> {
    const { page: _p, page_size: _s, ...filters } = q;
    await download('/admin/portfolio/export', clean(filters), format);
  },
};
