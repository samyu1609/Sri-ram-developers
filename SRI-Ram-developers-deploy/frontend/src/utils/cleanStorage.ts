import { User, UserRole } from '../types';
import { getAccessToken } from '../services/session';

const CLEAN_MODE_FLAG = 'src_zero_mock_v2';

const LEGACY_MOCK_KEYS = [
  'src_admin_users',
  'src_admin_customers',
  'src_admin_investments',
  'src_admin_commissions',
  'src_admin_land',
  'src_admin_payments',
  'src_admin_audit_logs',
  'src_admin_verification_cases',
  'src_admin_kyc_cases',
  'src_admin_settings',
  'src_company_settings',
];

/**
 * One-time cleanup on boot so previously seeded mock records stored in browser localStorage
 * do not persist after mock data removal.
 */
export const purgeLegacyMockStorage = (): void => {
  try {
    if (localStorage.getItem(CLEAN_MODE_FLAG) === 'done') return;

    for (const key of LEGACY_MOCK_KEYS) {
      localStorage.removeItem(key);
    }

    // Clear unauthenticated demo user session if no real backend JWT exists
    if (!getAccessToken()) {
      localStorage.removeItem('src_auth_user');
      sessionStorage.removeItem('src_auth_user');
    }

    localStorage.setItem(CLEAN_MODE_FLAG, 'done');
  } catch {
    // ignore storage errors
  }
};

export const readStoredList = <T>(key: string): T[] => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
};

export const writeStoredList = <T>(key: string, list: T[]): void => {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
};

export const getActiveActor = (): {
  id: string;
  name: string;
  username?: string;
  role: UserRole;
} => {
  try {
    const raw = localStorage.getItem('src_auth_user') || sessionStorage.getItem('src_auth_user');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<User>;
      return {
        id: parsed.id || 'SYSTEM',
        name: parsed.name || 'System User',
        username: parsed.username,
        role: (parsed.role as UserRole) || 'ADMIN',
      };
    }
  } catch {
    // ignore
  }
  return { id: 'SYSTEM', name: 'System User', role: 'ADMIN' };
};
