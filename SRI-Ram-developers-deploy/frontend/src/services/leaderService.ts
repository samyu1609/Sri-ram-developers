/** Phase 18 - Admin Leader Management + public Leader activation API client. */
import api from './api';

export type LeaderStatus = 'DRAFT' | 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';
export type KycStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';
export type BusinessType = 'INDIVIDUAL' | 'PROPRIETORSHIP' | 'PARTNERSHIP' | 'COMPANY';

export const LEADER_STATUSES: LeaderStatus[] = ['DRAFT', 'PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'REJECTED'];
export const KYC_STATUSES: KycStatus[] = ['PENDING', 'VERIFIED', 'REJECTED'];
export const BUSINESS_TYPES: BusinessType[] = ['INDIVIDUAL', 'PROPRIETORSHIP', 'PARTNERSHIP', 'COMPANY'];

export interface Leader {
  id: string;
  login_id: string;
  reference_id: string;
  order_no?: number | null;
  status: LeaderStatus;
  status_reason: string | null;
  kyc_status: KycStatus;
  kyc_note: string | null;
  kyc_verified_at: string | null;
  full_name: string;
  email: string;
  mobile: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string;
  business_name: string | null;
  business_type: BusinessType | null;
  pan_masked: string | null;
  gst_number: string | null;
  email_verified_at: string | null;
  activated_at: string | null;
  activation_sent_at: string | null;
  activation_send_count: number;
  activation_delivery: 'SENT' | 'NOT_CONFIGURED' | 'FAILED' | null;
  is_synthetic: boolean;
  version: number;
  created_at: string;
  updated_at: string;
  allowed_transitions: LeaderStatus[];
  missing_required: string[];
}

/** Fields the Admin may send. Generated IDs, status and KYC decision are NOT accepted by the server. */
export interface LeaderInput {
  full_name: string;
  email: string;
  mobile: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  postal_code: string;
  business_name: string;
  business_type: BusinessType;
  pan_number: string;
  gst_number?: string;
}

export interface LeaderQuery {
  search?: string;
  status?: LeaderStatus | '';
  kyc_status?: KycStatus | '';
  is_synthetic?: boolean | '';
  period?: string;
  created_from?: string;
  created_to?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  page?: number;
  page_size?: number;
}

export interface LeaderPage {
  rows: Leader[];
  total: number;
  pages: number;
}

export interface LeaderSummary {
  total: number;
  by_status: Partial<Record<LeaderStatus, number>>;
  by_kyc_status: Partial<Record<KycStatus, number>>;
  synthetic: number;
  demo_seed_available: boolean;
}

export interface LeaderAuditEntry {
  id: string;
  action: string;
  actor_user_id: string | null;
  actor_name: string | null;
  ip_address: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  created_at: string;
}

export interface SlotGrant {
  id: string;
  extra_slots: number;
  reason: string;
  granted_at: string | null;
  revoked: boolean;
  revoked_at: string | null;
  revoke_reason: string | null;
}

export interface SlotSummary {
  base_slots: number;
  extra_slots: number;
  allowed_slots: number;
  used_slots: number;
  free_slots: number;
  max_extra_slots: number;
  grants: SlotGrant[];
}

export type FeeMethod = 'BANK_TRANSFER' | 'UPI' | 'CASH' | 'CHEQUE';
export interface FeePayment {
  id: string; amount: string; method: FeeMethod; reference_number: string; received_on: string; note: string | null;
  status: 'RECORDED' | 'VERIFIED' | 'REJECTED' | 'REFUNDED'; receipt_number: string | null; reject_reason: string | null;
  refund_state: 'NONE' | 'REQUESTED' | 'REJECTED' | 'APPROVED'; refund_reason: string | null; refund_decision_note: string | null;
  verified_at: string | null; created_at: string | null;
}
export interface FeeSummary {
  required: boolean; fee_amount: string; maker_checker: boolean;
  fee_status: 'NOT_RECORDED' | 'RECORDED' | 'VERIFIED' | 'REFUNDED'; payments: FeePayment[];
}

const clean = (q: LeaderQuery) =>
  Object.fromEntries(Object.entries(q).filter(([, v]) => v !== '' && v !== undefined && v !== null));

const BASE = '/admin/leaders';

export const leaderService = {
  async list(q: LeaderQuery): Promise<LeaderPage> {
    const res = await api.get(BASE, { params: clean(q) });
    const meta = res.data.meta || {};
    return { rows: res.data.data as Leader[], total: meta.total ?? 0, pages: meta.pages ?? 1 };
  },
  async summary(): Promise<LeaderSummary> {
    return (await api.get(`${BASE}/summary`)).data.data;
  },
  async get(id: string): Promise<Leader> {
    return (await api.get(`${BASE}/${id}`)).data.data;
  },
  async create(body: LeaderInput): Promise<Leader> {
    return (await api.post(BASE, body)).data.data;
  },
  async importCsv(file: File): Promise<Leader[]> {
    const form = new FormData();
    form.append('file', file);
    return (await api.post(`${BASE}/import-csv`, form, { timeout: 60000 })).data.data as Leader[];
  },
  async update(id: string, body: Partial<LeaderInput> & { expected_version?: number }): Promise<Leader> {
    return (await api.patch(`${BASE}/${id}`, body)).data.data;
  },
  async reviewKyc(id: string, decision: KycStatus, note?: string): Promise<Leader> {
    return (await api.post(`${BASE}/${id}/kyc`, { decision, note: note || null })).data.data;
  },
  async setStatus(id: string, status: LeaderStatus, reason?: string): Promise<Leader> {
    return (await api.post(`${BASE}/${id}/status`, { status, reason: reason || null })).data.data;
  },
  async sendActivation(id: string, resend: boolean): Promise<{ leader: Leader; message: string }> {
    const res = await api.post(`${BASE}/${id}/${resend ? 'resend-activation' : 'send-activation'}`);
    return { leader: res.data.data, message: res.data.message };
  },
  async suspend(id: string, reason: string): Promise<Leader> {
    return (await api.post(`${BASE}/${id}/suspend`, { reason })).data.data;
  },
  async reactivate(id: string, reason?: string): Promise<Leader> {
    return (await api.post(`${BASE}/${id}/reactivate`, { reason: reason || null })).data.data;
  },
  async audit(id: string, page = 1, pageSize = 25) {
    const res = await api.get(`${BASE}/${id}/audit`, { params: { page, page_size: pageSize } });
    return { rows: res.data.data as LeaderAuditEntry[], total: (res.data.meta?.total ?? 0) as number };
  },
  async slots(id: string): Promise<SlotSummary> {
    return (await api.get(`${BASE}/${id}/slots`)).data.data;
  },
  async grantSlots(id: string, extra_slots: number, reason: string): Promise<SlotSummary> {
    return (await api.post(`${BASE}/${id}/slots/grant`, { extra_slots, reason })).data.data;
  },
  async revokeSlots(id: string, grantId: string, reason: string): Promise<SlotSummary> {
    return (await api.post(`${BASE}/${id}/slots/${grantId}/revoke`, { reason })).data.data;
  },
  async fee(id: string): Promise<FeeSummary> {
    return (await api.get(`${BASE}/${id}/fee`)).data.data;
  },
  async recordFee(id: string, body: { amount: string; method: FeeMethod; reference_number: string; received_on: string; note?: string }) {
    return (await api.post(`${BASE}/${id}/fee`, body)).data.data as FeePayment;
  },
  async decideFee(id: string, feeId: string, decision: 'VERIFY' | 'REJECT', reason?: string) {
    return (await api.post(`${BASE}/${id}/fee/${feeId}/decision`, { decision, reason })).data.data as FeePayment;
  },
  async requestFeeRefund(id: string, feeId: string, reason: string) {
    return (await api.post(`${BASE}/${id}/fee/${feeId}/refund-request`, { reason })).data.data as FeePayment;
  },
  async decideFeeRefund(id: string, feeId: string, decision: 'APPROVE' | 'REJECT', note: string, approval_reference?: string) {
    return (await api.post(`${BASE}/${id}/fee/${feeId}/refund-decision`, { decision, note, approval_reference })).data.data as FeePayment;
  },
  async feeReceiptBlobUrl(id: string, feeId: string): Promise<string> {
    const res = await api.get(`${BASE}/${id}/fee/${feeId}/receipt.pdf`, { responseType: 'blob' });
    return URL.createObjectURL(res.data);
  },
  async seedDemo(count = 32): Promise<{ count: number; first: string; last: string }> {
    return (await api.post(`${BASE}/demo-seed`, { count })).data.data;
  },
  /** Downloads the CSV for the current filters (server applies the same filters and formula-injection guard). */
  async exportCsv(q: LeaderQuery): Promise<void> {
    const { page: _p, page_size: _s, ...filters } = q;
    const res = await api.get(`${BASE}/export`, { params: clean(filters), responseType: 'blob', timeout: 60000 });
    const url = URL.createObjectURL(res.data as Blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'leader-register.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

export interface ActivationDetails {
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string;
  business_name: string | null;
  business_type: string | null;
  pan_masked: string | null;
  gst_number: string | null;
}

export interface ActivationInfo {
  full_name: string;
  login_id: string;
  email_masked: string;
  mobile_masked: string;
  mobile_verified: boolean;
  email_verified: boolean;
  details_confirmed: boolean;
  requires: { email_code: boolean; details_confirm: boolean };
  details: ActivationDetails;
  expires_at: string;
}

export type ActivationAddress = Partial<Pick<ActivationDetails, 'address_line1' | 'address_line2' | 'city' | 'state' | 'postal_code'>>;

export const leaderActivationService = {
  async inspect(token: string): Promise<ActivationInfo> {
    return (await api.post('/leader-activation/inspect', { token })).data.data;
  },
  async sendMobileOtp(token: string): Promise<{ mobile_masked: string; expires_in_seconds: number }> {
    return (await api.post('/leader-activation/otp/send', { token })).data.data;
  },
  async verifyMobileOtp(token: string, code: string): Promise<{ verified: boolean }> {
    return (await api.post('/leader-activation/otp/verify', { token, code })).data.data;
  },
  async sendEmailCode(token: string): Promise<{ email_masked: string; expires_in_seconds: number }> {
    return (await api.post('/leader-activation/email-code/send', { token })).data.data;
  },
  async verifyEmailCode(token: string, code: string): Promise<{ verified: boolean }> {
    return (await api.post('/leader-activation/email-code/verify', { token, code })).data.data;
  },
  async confirmDetails(token: string, address: ActivationAddress): Promise<{ details_confirmed: boolean; changed_fields: string[] }> {
    return (await api.post('/leader-activation/details/confirm', { token, confirmed: true, ...address })).data.data;
  },
  async complete(token: string, password: string, confirm_password: string): Promise<{ login_id: string }> {
    return (await api.post('/leader-activation/complete', { token, password, confirm_password })).data.data;
  },
};
