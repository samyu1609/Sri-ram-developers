import { User, UserRole } from '../types';
import { authApi, refreshAccessToken, SessionPayload } from './api';
import { PortalId, PORTALS, roleWithinPortal } from '../utils/portalRoles';
import { auditService } from './auditService';
import { clearSession, getAccessToken, hasSessionHint, setAccessToken, scheduleRefresh } from './session';

const AUTH_USER_KEY = 'src_auth_user';

type BackendUser = {
  id: string;
  email: string;
  login_id?: string | null;
  full_name?: string;
  phone?: string | null;
  is_active?: boolean;
  created_at?: string;
  roles?: Array<{ name: string } | string>;
};

export interface AuthSession {
  user: User;
  portal: PortalId;
  dashboardPath: string;
  permissions: string[];
}

const toSession = (payload: SessionPayload): AuthSession => {
  const portal = (payload.portal || '').toUpperCase() as PortalId;
  if (!PORTALS.includes(portal)) throw new Error('The server did not assign a portal to this session.');
  const b = payload.user as BackendUser;
  const sessionRole = roleWithinPortal(b.roles, portal);
  if (!sessionRole) throw new Error('This account has no role on the portal the server opened.');
  const user: User = {
    id: String(b.id),
    name: b.full_name || b.email,
    email: b.email,
    loginId: b.login_id || undefined,
    phone: b.phone || '',
    portal,
    role: sessionRole,
    status: b.is_active === false ? 'Inactive' : 'Active',
    createdDate: b.created_at || new Date().toISOString(),
    lastLogin: new Date().toISOString(),
  };
  return { user, portal, dashboardPath: payload.dashboard_path || '/', permissions: payload.permissions || [] };
};

// Non-secret display profile only (no tokens). Tab-scoped; rebuilt from the server on every reload.
const persistProfile = (user: User): void => {
  try { sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(user)); } catch { /* ignore */ }
};

// Legacy call sites remain source-compatible, but passwords are never stored in browser storage.
export const saveLocalCredential = (_email: string, _password: string, _userId: string, _username?: string): void => {};
export const removeLocalCredential = (_userId: string): void => {};
export const hasLocalCredential = (_userId: string): boolean => false;

export const authService = {
  /** Resume a session from the HttpOnly refresh cookie. Returns null when there is none. */
  restoreSession: async (): Promise<AuthSession | null> => {
    if (!hasSessionHint()) return null;
    const payload = await refreshAccessToken();
    if (!payload) return null;
    try {
      const session = toSession(payload);
      persistProfile(session.user);
      return session;
    } catch {
      clearSession();
      return null;
    }
  },

  login: async (identifier: string, password: string, portal?: PortalId): Promise<AuthSession> => {
    if (!identifier.trim() || !password) throw new Error('Enter your Login ID or email and your password.');
    clearSession();
    const response = await authApi.login({ identifier: identifier.trim(), password, ...(portal ? { portal } : {}) });
    const payload = response?.data;
    if (!payload?.access_token || !payload?.user) throw new Error('The server returned an invalid login response.');
    setAccessToken(payload.access_token, payload.expires_in);
    scheduleRefresh(() => { void refreshAccessToken(); });
    const session = toSession(payload);
    persistProfile(session.user);
    auditService.logAction('LOGIN', 'Auth', `Signed in to ${session.portal} portal`, 'Success', 'Login').catch(() => {});
    return session;
  },

  /**
   * Local state is cleared FIRST (so the UI is signed out immediately and nothing can race back
   * in), then the server is told to revoke the access token and refresh-token family.
   */
  logout: async (): Promise<void> => {
    const token = getAccessToken();
    clearSession();
    try { await authApi.logout(token); } catch { /* idempotent on the server */ }
  },
};
