/** Phase 27 part 3 - the Member's OWN downline (GET /member/downline). No id is sent; the server uses the login. */
import api from './api';

export type DownlineStatus = 'PAYING' | 'OVERDUE' | 'NOT_STARTED';

export interface DownlineNode {
  member_login_id: string | null;
  full_name: string;
  level: number;
  side: 'LEFT' | 'RIGHT' | null;
  payment_status: DownlineStatus;
  descendants: number;
  children: DownlineNode[];
}

export interface DownlineLevel {
  level: number;
  members: number;
  capacity: number;
  paying: number;
  overdue: number;
  not_started: number;
}

export interface MemberDownline {
  scope: 'MEMBER_DOWNLINE';
  me: { member_login_id: string | null; full_name: string; level: number; side: 'LEFT' | 'RIGHT' | null };
  total: number;
  max_depth: number;
  deepest_filled: number;
  capacity: number;
  counts: { paying: number; overdue: number; not_started: number };
  by_level: DownlineLevel[];
  children: DownlineNode[];
}

export const memberDownlineApi = {
  get: async (): Promise<MemberDownline> => (await api.get('/member/downline')).data.data,
};

export const STATUS_DOT: Record<DownlineStatus, string> = {
  PAYING: 'bg-emerald-500', OVERDUE: 'bg-rose-500', NOT_STARTED: 'bg-slate-400',
};
