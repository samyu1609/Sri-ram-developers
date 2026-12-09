/** Phase 25 parts 4C + 5 - stage rule, commission (gated), land holdings, Admin team view. */
import api from './api';
import type { TeamMemberDetail, TeamTree } from './leaderTeamService';

export interface StageCheck { code: string; ok: boolean; detail: string }
export interface StageOverview {
  stage: number; max_stage: number; next_stage: number | null; at_top: boolean; eligible: boolean;
  checks: StageCheck[];
  levels: { level: number; filled: number; slots: number }[];
  attendance: { considered: number; present: number; absent: number; excused: number; percent: number | null };
  rule: { level_fill_percent: number; min_attendance_percent: number; attendance_window: number };
  history: { id: string; from_stage: number; to_stage: number; note: string | null; created_at: string | null }[];
}

export type CommissionStatus = 'CALCULATED' | 'APPROVED' | 'PAID' | 'REJECTED';
export interface Commission {
  id: string; leader_id: string; leader_login_id: string | null; booking_id: string; booking_number: string | null;
  member_name: string | null; base_amount: string; rate_percent: string; gross_amount: string; tds_percent: string;
  tds_amount: string; net_amount: string; status: CommissionStatus; approved_at: string | null; paid_at: string | null;
  payout_reference: string | null; reject_reason: string | null; created_at: string | null;
}
export interface Signoff { id: string; reference: string; signed_by_name: string; note: string | null; created_at: string | null; revoked_at: string | null; revoke_reason: string | null }
export interface EngineState {
  enabled: boolean; flag_on: boolean; signoff: Signoff | null; blocked_reason: string | null;
  rate_percent: string; tds_percent: string; min_paid_percent: string; history: Signoff[];
}
export interface CommissionPreview {
  booking_number: string; base_amount: string; rate_percent: string; gross_amount: string; tds_amount: string; net_amount: string;
  possible: boolean; problems: string[];
}
export interface LeaderCommissionView {
  engine_enabled: boolean; rate_percent: string; tds_percent: string;
  meeting_hold: { title: string; starts_at: string } | null;
  totals_net: { calculated: string; approved: string; paid: string }; items: Commission[];
}
export interface LandHolding {
  id: string; holder_type: 'LEADER' | 'MEMBER'; holder_name: string | null; plot_number: string | null; description: string;
  area_sqft: string | null; amount: string; reference_number: string | null; invested_on: string; status: 'RECORDED' | 'VERIFIED' | 'CANCELLED';
  cancel_reason: string | null;
}
export interface LandView { verified_total: string; verified_area_sqft: string; items: LandHolding[] }
export interface LandInput {
  member_registration_id?: string; description: string; amount: string; area_sqft?: string; reference_number?: string; invested_on: string;
}

const A = '/admin/leader-ops';
const d = <T,>(p: Promise<{ data: { data: T } }>): Promise<T> => p.then((r) => r.data.data);

export const leaderOpsApi = {
  // admin
  team: (leaderId: string) => d<TeamTree>(api.get(`${A}/leaders/${leaderId}/team/tree`)),
  teamMember: (leaderId: string, regId: string) => d<TeamMemberDetail>(api.get(`${A}/leaders/${leaderId}/team/members/${regId}`)),
  stage: (leaderId: string) => d<StageOverview>(api.get(`${A}/leaders/${leaderId}/stage`)),
  promote: (leaderId: string, note?: string) => d<StageOverview>(api.post(`${A}/leaders/${leaderId}/stage/promote`, { note: note || null })),
  land: (leaderId: string) => d<LandView>(api.get(`${A}/leaders/${leaderId}/land`)),
  landRecord: (leaderId: string, body: LandInput) => d<LandHolding>(api.post(`${A}/leaders/${leaderId}/land`, body)),
  landDecide: (id: string, decision: 'VERIFY' | 'CANCEL', reason?: string) => d<LandHolding>(api.post(`${A}/land/${id}/decision`, { decision, reason: reason || null })),
  runReminders: () => d<{ sessions: number; reminders_created: number; already_sent: number }>(api.post(`${A}/meeting-reminders/run`)),
  engine: () => d<EngineState>(api.get(`${A}/commission/engine`)),
  signoff: (reference: string, signed_by_name: string, note?: string) => d<EngineState>(api.post(`${A}/commission/signoff`, { reference, signed_by_name, note: note || null })),
  revokeSignoff: (reason: string) => d<EngineState>(api.post(`${A}/commission/signoff/revoke`, { reason })),
  commissions: async (params: { status?: string; page: number; page_size: number }) => {
    const res = (await api.get(`${A}/commissions`, { params: { ...params, status: params.status || undefined } })).data;
    return { items: res.data as Commission[], total: (res.meta?.total ?? 0) as number, by: (res.meta?.by_status ?? {}) as Record<string, number> };
  },
  preview: (bookingId: string) => d<CommissionPreview>(api.get(`${A}/commissions/preview/${bookingId}`)),
  calculate: (bookingId: string) => d<Commission>(api.post(`${A}/commissions/calculate`, { booking_id: bookingId })),
  decide: (id: string, decision: 'APPROVE' | 'PAY' | 'REJECT', extra?: { payout_reference?: string; reason?: string }) =>
    d<Commission>(api.post(`${A}/commissions/${id}/decision`, { decision, ...extra })),
  // leader
  myStage: () => d<StageOverview>(api.get('/leader/ops/stage')),
  myCommissions: () => d<LeaderCommissionView>(api.get('/leader/ops/commissions')),
  myLand: () => d<LandView>(api.get('/leader/ops/land')),
  // member
  memberLand: () => d<LandView>(api.get('/member/land')),
};
