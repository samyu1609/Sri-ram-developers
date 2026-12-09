/** Phase 26 - announcements, Leader insights (health score, payment-due) and the commission statement. */
import api from './api';

export interface Announcement {
  id: string; title: string; body: string; audience: 'LEADERS' | 'MEMBERS' | 'ALL'; is_active: boolean;
  expires_at: string | null; created_at: string | null; withdrawn_at: string | null;
}
export interface DueItem {
  member_name: string; member_login_id: string | null; mobile: string | null; booking_number: string; milestone: string;
  due_date: string; days_overdue: number; pending_amount: string;
}
export interface PaymentDue {
  as_of: string; count: number; members_overdue: number; members_with_booking: number; total_pending: string; items: DueItem[];
}
export interface HealthPart { percent: number; detail: string }
export interface Health {
  score: number; label: 'GOOD' | 'WATCH' | 'ACTION_NEEDED'; weights: Record<string, number>;
  parts: { team: HealthPart; payments: HealthPart; attendance: HealthPart };
}
export interface LeaderInsights { health: Health; payment_due: PaymentDue }

const d = <T,>(p: Promise<{ data: { data: T } }>): Promise<T> => p.then((r) => r.data.data);

export const insightsApi = {
  myInsights: () => d<LeaderInsights>(api.get('/leader/insights')),
  leaderAnnouncements: () => d<Announcement[]>(api.get('/leader/announcements')),
  memberAnnouncements: () => d<Announcement[]>(api.get('/member/announcements')),
  adminAnnouncements: () => d<Announcement[]>(api.get('/admin/announcements')),
  publish: (body: { title: string; body: string; audience: string; expires_at?: string | null }) =>
    d<Announcement>(api.post('/admin/announcements', body)),
  withdraw: (id: string) => d<Announcement>(api.post(`/admin/announcements/${id}/withdraw`)),
  /** Opens the statement PDF (needs the signed-in token, so it is fetched as a blob). */
  openStatement: async (year?: number) => {
    const res = await api.get('/leader/statement.pdf', { params: { year: year || undefined }, responseType: 'blob' });
    const url = URL.createObjectURL(res.data as Blob);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },
};
