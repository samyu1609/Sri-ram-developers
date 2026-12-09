/**
 * Phase 25 part 3 - Leader team drill-down API client (read only).
 * The server derives the Leader from the login token; no call here takes a Leader id.
 * Money fields are optional: the office can switch them off (`money_visible === false`) and the server then omits them.
 */
import api from './api';
import type { RegistrationStatus } from './memberOnboardingService';

export type PaymentHealth = 'NO_BOOKING' | 'OVERDUE' | 'ON_TRACK' | 'COMPLETED';
export const PAYMENT_HEALTHS: PaymentHealth[] = ['OVERDUE', 'NO_BOOKING', 'ON_TRACK', 'COMPLETED'];

export interface MoneyBrief {
  health: PaymentHealth;
  bookings: number;
  overdue_count: number;
  pending_payments: number;
  last_payment_at: string | null;
  next_due_date: string | null;
  agreed?: string;
  paid?: string;
  balance?: string;
  overdue_amount?: string;
  paid_percent?: number;
}

export interface TeamNode {
  registration_id: string;
  member_login_id: string | null;
  full_name: string;
  level: number;
  side: 'LEFT' | 'RIGHT' | null;
  status: RegistrationStatus;
  money: MoneyBrief;
  descendants: number;
  children: TeamNode[];
}

export interface TeamTree {
  scope: 'LEADER';
  money_visible: boolean;
  leader: { login_id: string; reference_id: string; full_name: string | null };
  summary: {
    members: number;
    capacity: number;
    waiting_for_approval: number;
    health: Record<PaymentHealth, number>;
    collected_total?: string;
    balance_total?: string;
    overdue_total?: string;
  };
  children: TeamNode[];
}

export interface PersonBrief {
  registration_id: string;
  member_login_id: string | null;
  full_name: string;
  level: number;
  side: 'LEFT' | 'RIGHT' | null;
}

export interface TeamBooking {
  id: string;
  booking_number: string;
  status: string;
  plot_number: string | null;
  booking_date: string | null;
  agreed?: string;
  paid?: string;
  balance?: string;
  paid_percent?: number;
}

export interface TeamMilestone {
  booking_number: string | null;
  stage: string;
  status: string;
  due_date: string | null;
  overdue: boolean;
  due?: string;
  paid?: string;
  pending?: string;
}

export interface TeamPayment {
  id: string;
  date: string | null;
  stage: string;
  method: string;
  status: string;
  booking_number: string | null;
  amount?: string;
  receipt_number?: string | null;
}

export interface TeamMemberDetail {
  money_visible: boolean;
  profile: {
    registration_id: string;
    member_login_id: string | null;
    full_name: string;
    mobile_masked: string;
    email_masked: string;
    city: string | null;
    state: string | null;
    status: RegistrationStatus;
    kyc_status: string | null;
    onboarding: { percent: number; steps: Record<string, boolean> };
    registered_at: string | null;
    approved_at: string | null;
    level: number | null;
    side: 'LEFT' | 'RIGHT' | null;
    last_login_at?: string | null;
  };
  upline: PersonBrief[];
  direct_children: PersonBrief[];
  descendants: number;
  money: MoneyBrief;
  bookings: TeamBooking[];
  milestones: TeamMilestone[];
  payments: { total: number; items: TeamPayment[]; list_limit?: number };
}

export interface TeamPaymentRow extends MoneyBrief {
  registration_id: string;
  member_login_id: string | null;
  full_name: string;
  mobile_masked: string;
  level: number;
  side: 'LEFT' | 'RIGHT' | null;
  has_account: boolean;
}

export interface TeamPaymentPage {
  items: TeamPaymentRow[];
  total: number;
  money_visible: boolean;
}

export interface ActivityPerson {
  registration_id: string;
  member_login_id: string | null;
  full_name: string;
  level: number;
  has_account: boolean;
  last_login_at: string | null;
  active: boolean;
  bookings: number;
  site_visits: number;
  pending_payments: number;
  last_payment_at: string | null;
  health: PaymentHealth;
}

export interface TeamActivity {
  window_days: number;
  members: number;
  active_members: number;
  inactive_members: number;
  never_logged_in: number;
  money_visible: boolean;
  people: ActivityPerson[];
}

/** Phase 27 part 2 - the All-members directory (one row per member, full details, masked contact data). */
export interface DirectoryRow extends MoneyBrief {
  registration_id: string;
  member_login_id: string | null;
  full_name: string;
  mobile_masked: string;
  email_masked: string;
  joined_at: string | null;
  level: number;
  side: 'LEFT' | 'RIGHT' | null;
  parent_member_login_id: string | null;
  parent_name: string | null;
  parent_is_leader: boolean;
  has_account: boolean;
  plots: string[];
}

export interface TeamDirectory {
  leader: { login_id: string; reference_id: string };
  money_visible: boolean;
  capacity: number;
  team_size: number;
  shown: number;
  items: DirectoryRow[];
}

export interface DirectoryFilters {
  q?: string;
  health?: string;
  level?: number | '';
  side?: string;
  sort?: 'level' | 'name' | 'joined' | 'health';
}

/** One payment of one of the Leader's members (newest first). `receipt_available` is true only after verification. */
export interface TeamPaymentItem {
  id: string;
  member_login_id: string | null;
  member_name: string;
  date: string | null;
  stage: string;
  method: string;
  status: string;
  amount: string;
  receipt_number: string | null;
  receipt_available: boolean;
}

const cleanParams = (f: DirectoryFilters) => ({
  q: f.q || undefined, health: f.health || undefined, level: f.level || undefined, side: f.side || undefined, sort: f.sort || undefined,
});

/** Save a Blob under a safe file name (letters, digits, dot, dash, underscore only). */
export const saveBlob = (blob: Blob, fileName: string): void => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.replace(/[^A-Za-z0-9._-]/g, '') || 'download';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

export const leaderTeamApi = {
  tree: async (): Promise<TeamTree> => (await api.get('/leader/team/tree')).data.data,
  member: async (id: string): Promise<TeamMemberDetail> => (await api.get(`/leader/team/members/${id}`)).data.data,
  payments: async (params: { health?: string; q?: string; page: number; page_size: number }): Promise<TeamPaymentPage> => {
    const res = (await api.get('/leader/team/payments', { params: { ...params, health: params.health || undefined, q: params.q || undefined } })).data;
    return { items: res.data, total: res.meta?.total ?? 0, money_visible: res.meta?.money_visible ?? true };
  },
  activity: async (): Promise<TeamActivity> => (await api.get('/leader/team/activity')).data.data,
  directory: async (f: DirectoryFilters = {}): Promise<TeamDirectory> =>
    (await api.get('/leader/team/directory', { params: cleanParams(f) })).data.data,
  /** The same filtered list as a CSV file. The server neutralises spreadsheet formulas in every cell. */
  downloadDirectoryCsv: async (f: DirectoryFilters = {}): Promise<void> => {
    const res = await api.get<Blob>('/leader/team/directory.csv', { params: cleanParams(f), responseType: 'blob' });
    saveBlob(new Blob([res.data], { type: 'text/csv;charset=utf-8' }), 'my-team-directory.csv');
  },
  memberPayments: async (): Promise<{ items: TeamPaymentItem[]; money_visible: boolean }> => {
    const res = (await api.get('/leader/team/payment-list')).data;
    return { items: res.data ?? [], money_visible: res.meta?.money_visible ?? true };
  },
  /** Receipt PDF of ONE payment of the Leader's own member (404 for anyone else's, 409 until verified). */
  openReceipt: async (paymentId: string, receiptNumber?: string | null, mode: 'download' | 'view' = 'view'): Promise<void> => {
    try {
      const res = await api.get<Blob>(`/leader/team/payments/${paymentId}/receipt.pdf`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      if (mode === 'view') {
        const url = URL.createObjectURL(blob);
        if (window.open(url, '_blank')) {
          window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
          return;
        }
        URL.revokeObjectURL(url);
      }
      saveBlob(blob, `${receiptNumber || 'receipt'}.pdf`);
    } catch (err: any) {
      // The error body of a blob request is a Blob, so decide the message from the HTTP status only.
      if (err?.status === 409) throw new Error('A receipt is issued only after the payment is verified.');
      if (err?.status === 403) throw new Error('Payment details are not available to you at the moment.');
      if (err?.status === 404) throw new Error('This receipt was not found.');
      throw err;
    }
  },
};
