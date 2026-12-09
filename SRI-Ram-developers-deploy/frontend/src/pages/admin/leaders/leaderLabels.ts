import type { KycStatus, LeaderStatus } from '@/services/leaderService';

export const STATUS_LABEL: Record<LeaderStatus, string> = {
  DRAFT: 'Draft',
  PENDING_VERIFICATION: 'Pending Verification',
  ACTIVE: 'Active',
  SUSPENDED: 'Suspended',
  REJECTED: 'Rejected',
};

export const KYC_LABEL: Record<KycStatus, string> = {
  PENDING: 'Pending',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
};

export const BUSINESS_LABEL: Record<string, string> = {
  INDIVIDUAL: 'Individual',
  PROPRIETORSHIP: 'Proprietorship',
  PARTNERSHIP: 'Partnership',
  COMPANY: 'Company',
};

export const ACTION_LABEL: Record<string, string> = {
  LEADER_CREATED: 'Leader created',
  LEADER_SLOTS_GRANTED: 'Direct slots opened',
  LEADER_SLOTS_REVOKED: 'Direct slot grant revoked',
  LEADER_FEE_RECORDED: 'Joining fee recorded',
  LEADER_FEE_VERIFIED: 'Joining fee verified',
  LEADER_FEE_REJECTED: 'Joining fee rejected',
  LEADER_FEE_REFUND_REQUESTED: 'Fee refund requested',
  LEADER_FEE_REFUND_APPROVED: 'Fee refund approved',
  LEADER_FEE_REFUND_REJECTED: 'Fee refund rejected',
  LEADER_UPDATED: 'Profile edited',
  LEADER_KYC_REVIEWED: 'KYC reviewed',
  LEADER_STATUS_CHANGED: 'Status changed',
  LEADER_ACTIVATION_SENT: 'Activation link sent',
  LEADER_ACTIVATION_RESENT: 'Activation link re-sent',
  LEADER_ACTIVATED: 'Activated by Leader',
  LEADER_SUSPENDED: 'Suspended',
  LEADER_REACTIVATED: 'Reactivated',
  LEADER_REGISTER_EXPORTED: 'Register exported',
};

export const humanizeAction = (a: string) =>
  ACTION_LABEL[a] ?? a.replace(/^LEADER_/, '').toLowerCase().replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** Status tone for the shared StatusBadge (it keys on lower-case words). */
export const badgeKey = (s: string) => (s === 'PENDING_VERIFICATION' ? 'pending' : s.toLowerCase());
