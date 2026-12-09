/**
 * Phase 19 - Leader-owned member onboarding API client.
 *
 *  - `memberRegistrationApi`  PUBLIC (no login). Uses its own axios instance so a failure on these
 *                              endpoints can never trigger the portal's session-refresh / sign-out logic.
 *                              The per-applicant registration token is passed in memory only (header
 *                              `X-Registration-Token`); it is never written to localStorage / the URL.
 *  - `leaderMembersApi`       Leader portal. Server scopes every call to the caller's own records.
 *  - `adminMemberRegistrationsApi`  Admin approve / reject; SUPER_ADMIN-only audited reveal.
 */
import axios from 'axios';
import api from './api';

export type RegistrationStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';
export type OtpChannel = 'MOBILE' | 'EMAIL';

export const REGISTRATION_STATUSES: RegistrationStatus[] = ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'WITHDRAWN'];

export const registrationTone = (s: RegistrationStatus): 'success' | 'warning' | 'danger' | 'info' | 'neutral' =>
  s === 'APPROVED' ? 'success' : s === 'PENDING_APPROVAL' ? 'warning' : s === 'REJECTED' ? 'danger' : s === 'DRAFT' ? 'info' : 'neutral';

export interface ProviderStatus {
  [key: string]: unknown;
}

export interface InvitationInfo {
  leader_name: string;
  leader_reference_id: string;
  accepting_registrations: boolean;
  sensitive_fields: { aadhaar: boolean; pan: boolean; bank: boolean };
  privacy_notice_version: string;
  terms_version: string;
}

export interface RegistrationStartInput {
  token: string;
  full_name: string;
  father_or_spouse_name?: string;
  dob: string;
  gender?: 'MALE' | 'FEMALE' | 'OTHER';
  mobile: string;
  email: string;
  address_line1: string;
  city: string;
  state: string;
  postal_code: string;
  aadhaar_number?: string;
  pan_number?: string;
  bank_account_number?: string;
  bank_ifsc?: string;
  bank_name?: string;
}

export interface RegistrationStarted {
  registration_id: string;
  registration_token: string;
  [key: string]: unknown;
}

export interface RegistrationStatusOut {
  id: string;
  status: RegistrationStatus;
  mobile_masked: string;
  email_masked: string;
  mobile_verified: boolean;
  email_verified: boolean;
  password_set: boolean;
  consent_accepted: boolean;
  status_reason: string | null;
  member_login_id: string | null;
  privacy_notice_version?: string;
  terms_version?: string;
}

export interface OtpIssued {
  channel: OtpChannel;
  expires_in_seconds: number;
  resend_after_seconds: number;
  /** REAL_CONFIGURED_UNTESTED | LOCAL_DEV | ... - never proof that a message was delivered. */
  mode: string;
}

export interface LeaderOnboardingDashboard {
  login_id: string;
  reference_id: string;
  status: string;
  assigned_customers: number;
  verified_customers: number;
  pending_registrations: number;
  rejected_registrations: number;
  capacity_limit: number;
  available_capacity: number;
  /** Present only while the Leader account is ACTIVE. */
  invitation_link?: string;
  expires_at?: string;
}

export interface LeaderMemberRow {
  id: string;
  full_name: string;
  mobile_masked: string;
  email_masked: string;
  status: RegistrationStatus;
  member_login_id: string | null;
  mobile_verified: boolean;
  email_verified: boolean;
  created_at: string | null;
  tree_level?: number;
  placement_side?: 'LEFT' | 'RIGHT' | null;
}

export interface MemberPlacementNode {
  registration_id: string;
  member_login_id: string | null;
  full_name: string;
  status: RegistrationStatus;
  stage: number;
  placement_side: 'LEFT' | 'RIGHT' | null;
  children: MemberPlacementNode[];
}

export interface LeaderMemberTree {
  scope: 'LEADER';
  leader: { login_id: string; reference_id: string; full_name: string | null };
  member_count: number;
  capacity: number;
  children: MemberPlacementNode[];
}

export interface MemberTreeView {
  scope: 'MEMBER';
  leader: { login_id: string; reference_id: string; full_name: string | null } | null;
  parent: { member_login_id: string | null; full_name: string; stage: number; placement_side: string | null } | null;
  self: { member_login_id: string | null; full_name: string; stage: number; placement_side: string | null };
  direct_children: Array<{ member_login_id: string | null; full_name: string; stage: number; placement_side: string | null }>;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface AdminRegistration {
  id: string;
  status: RegistrationStatus;
  status_reason: string | null;
  full_name: string;
  father_or_spouse_name: string | null;
  dob: string | null;
  gender: string | null;
  mobile: string;
  email: string;
  mobile_verified: boolean;
  email_verified: boolean;
  address: { line1: string; city: string; state: string; postal_code: string };
  leader: { login_id: string; reference_id: string } | null;
  aadhaar_masked: string | null;
  pan_masked: string | null;
  bank: { name: string | null; ifsc: string | null; account_masked: string | null };
  consent: { privacy: string | null; terms: string | null; at: string | null };
  submitted_at: string | null;
  member_login_id: string | null;
}

/** Turn any axios/HTTP failure into a readable Error. Never echoes request bodies. */
export function readApiError(err: unknown, fallback: string): Error & { status?: number } {
  const e = err as any;
  const data = e?.response?.data;
  let message: string | undefined;
  if (typeof data?.error?.message === 'string') message = data.error.message;
  else if (typeof data?.detail === 'string') message = data.detail;
  else if (Array.isArray(data?.detail) && data.detail[0]?.msg) message = String(data.detail[0].msg).replace(/^Value error, /, '');
  else if (typeof data?.message === 'string') message = data.message;
  const out = new Error(message || fallback) as Error & { status?: number };
  out.status = e?.response?.status;
  return out;
}

const publicHttp = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000,
  withCredentials: false,
});

const unwrap = async <T>(p: Promise<{ data: { data: T } }>, fallback: string): Promise<T> => {
  try {
    return (await p).data.data;
  } catch (err) {
    throw readApiError(err, fallback);
  }
};

const regHeaders = (token: string) => ({ 'X-Registration-Token': token });
const BASE = '/member-registration';

export const memberRegistrationApi = {
  providerStatus: () => unwrap<ProviderStatus>(publicHttp.get(`${BASE}/provider-status`), 'Could not read verification status'),
  invitationByReference: (reference_id: string) =>
    unwrap<{ invitation_link: string; leader_reference_id: string }>(
      publicHttp.post(`${BASE}/invitation/by-reference`, { reference_id }), 'Could not find an active Leader with that reference ID'),
  inspectInvitation: (token: string) =>
    unwrap<InvitationInfo>(publicHttp.post(`${BASE}/invitation/inspect`, { token }), 'This invitation link is not valid'),
  start: (body: RegistrationStartInput) =>
    unwrap<RegistrationStarted>(publicHttp.post(`${BASE}/start`, body), 'Could not start registration'),
  status: (id: string, regToken: string) =>
    unwrap<RegistrationStatusOut>(publicHttp.get(`${BASE}/${id}/status`, { headers: regHeaders(regToken) }), 'Could not load status'),
  sendOtp: (id: string, regToken: string, channel: OtpChannel) =>
    unwrap<OtpIssued>(publicHttp.post(`${BASE}/${id}/otp/send`, { channel }, { headers: regHeaders(regToken) }), 'Could not send the verification code'),
  verifyOtp: (id: string, regToken: string, channel: OtpChannel, code: string) =>
    unwrap<RegistrationStatusOut>(publicHttp.post(`${BASE}/${id}/otp/verify`, { channel, code }, { headers: regHeaders(regToken) }), 'Verification failed'),
  setPassword: (id: string, regToken: string, password: string, confirm_password: string) =>
    unwrap<RegistrationStatusOut>(publicHttp.post(`${BASE}/${id}/password`, { password, confirm_password }, { headers: regHeaders(regToken) }), 'Could not save the password'),
  submit: (id: string, regToken: string, versions: { privacy: string; terms: string }) =>
    unwrap<RegistrationStatusOut>(
      publicHttp.post(
        `${BASE}/${id}/submit`,
        { accept_privacy_notice: true, accept_terms: true, privacy_notice_version: versions.privacy, terms_version: versions.terms },
        { headers: regHeaders(regToken) },
      ),
      'Could not submit the registration',
    ),
};

export const leaderMembersApi = {
  dashboard: async (): Promise<LeaderOnboardingDashboard> => (await api.get('/leader/members/dashboard')).data.data,
  rotateInvitation: async (): Promise<{ invitation_link: string; expires_at: string }> =>
    (await api.post('/leader/members/invitation/rotate')).data.data,
  list: async (params: { page?: number; page_size?: number; status?: RegistrationStatus | '' }): Promise<Paged<LeaderMemberRow>> => {
    const res = await api.get('/leader/members', { params: { ...params, status: params.status || undefined } });
    return { items: res.data.data ?? [], ...(res.data.meta as { total: number; page: number; page_size: number }) };
  },
  tree: async (): Promise<LeaderMemberTree> => (await api.get('/leader/members/tree')).data.data,
};

export const memberTreeApi = {
  myTree: async (): Promise<MemberTreeView> => (await api.get('/member/tree')).data.data,
};

export const adminMemberRegistrationsApi = {
  list: async (params: { page?: number; page_size?: number; status?: RegistrationStatus }): Promise<Paged<AdminRegistration>> => {
    const res = await api.get('/admin/member-registrations', { params });
    return { items: res.data.data ?? [], ...(res.data.meta as { total: number; page: number; page_size: number }) };
  },
  approve: async (id: string, note?: string): Promise<AdminRegistration> =>
    (await api.post(`/admin/member-registrations/${id}/approve`, { note: note || null })).data.data,
  reject: async (id: string, reason: string): Promise<AdminRegistration> =>
    (await api.post(`/admin/member-registrations/${id}/reject`, { reason })).data.data,
  revealSensitive: async (id: string): Promise<Record<string, unknown>> =>
    (await api.post(`/admin/member-registrations/${id}/reveal-sensitive`)).data.data,
  tree: async (leaderId: string): Promise<LeaderMemberTree> =>
    (await api.get('/admin/member-registrations/tree', { params: { leader_id: leaderId } })).data.data,
};
