/**
 * In-memory session state (Phase 17).
 *
 * The access token lives ONLY in this module's memory: never in localStorage/sessionStorage,
 * so an XSS payload cannot read a long-lived credential from storage. The refresh token is an
 * HttpOnly cookie that JavaScript cannot see at all.
 *
 * `HINT_KEY` is a non-secret flag ("this browser has probably signed in") used only to decide
 * whether it is worth calling /auth/refresh on page load. It carries no credential.
 */
const HINT_KEY = 'sr_session_hint';

let accessToken: string | null = null;
let expiresAtMs = 0;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;

type ExpiredListener = () => void;
const expiredListeners = new Set<ExpiredListener>();

export const getAccessToken = (): string | null => accessToken;
export const hasAccessToken = (): boolean => Boolean(accessToken);
export const getAccessTokenExpiry = (): number => expiresAtMs;

export const hasSessionHint = (): boolean => {
  try { return localStorage.getItem(HINT_KEY) === '1'; } catch { return false; }
};
export const SESSION_HINT_KEY = HINT_KEY;

export const setAccessToken = (token: string, expiresInSeconds?: number): void => {
  accessToken = token;
  expiresAtMs = Date.now() + (expiresInSeconds ?? 1800) * 1000;
  try { localStorage.setItem(HINT_KEY, '1'); } catch { /* storage unavailable: refresh-on-load just won't auto-run */ }
};

export const clearSession = (): void => {
  accessToken = null;
  expiresAtMs = 0;
  if (refreshTimer) { clearTimeout(refreshTimer); refreshTimer = null; }
  try {
    localStorage.removeItem(HINT_KEY);
    // Legacy keys from before Phase 17: remove so stale tokens never linger.
    localStorage.removeItem('sriram_token');
    sessionStorage.removeItem('sriram_token');
    localStorage.removeItem('sriram_user');
    localStorage.removeItem('src_auth_user');
    sessionStorage.removeItem('src_auth_user');
    localStorage.removeItem('src_auth_remember');
  } catch { /* ignore */ }
};

/** Schedule a silent refresh shortly before the access token expires. */
export const scheduleRefresh = (run: () => void, leadSeconds = 60): void => {
  if (refreshTimer) clearTimeout(refreshTimer);
  const delay = Math.max(5_000, expiresAtMs - Date.now() - leadSeconds * 1000);
  refreshTimer = setTimeout(run, delay);
};

export const onSessionExpired = (listener: ExpiredListener): (() => void) => {
  expiredListeners.add(listener);
  return () => { expiredListeners.delete(listener); };
};
export const emitSessionExpired = (): void => { expiredListeners.forEach((fn) => fn()); };
