import type { UserRole } from '../types';

export type PortalId = 'ADMIN' | 'LEADER' | 'MEMBER' | 'STAFF';
export const PORTALS: PortalId[] = ['ADMIN', 'LEADER', 'MEMBER', 'STAFF'];

// Mirrors backend/app/core/portals.py (PORTAL_ROLE_FAMILIES, PORTAL_PRECEDENCE).
// Display/navigation only: the server decides access.
export const PORTAL_ROLE_FAMILIES: Record<PortalId, UserRole[]> = {
  ADMIN: ['SUPER_ADMIN', 'ADMIN', 'DIRECTOR'],
  STAFF: ['ACCOUNTS', 'SALES_EXEC', 'STAFF'],
  LEADER: ['LEADER'],
  MEMBER: ['MEMBER', 'CUSTOMER'],
};
export const PORTAL_PRECEDENCE: PortalId[] = ['ADMIN', 'STAFF', 'LEADER', 'MEMBER'];

const ALIASES: Record<string, string> = { RERA_AGENT: 'LEADER', EMPLOYEE: 'STAFF', MANAGER: 'DIRECTOR' };

const namesOf = (roles?: Array<{ name: string } | string> | null): string[] =>
  (roles || []).map((r) => (typeof r === 'string' ? r : r?.name || '').toUpperCase()).filter(Boolean).map((n) => ALIASES[n] || n);

/** Role to show for an account on a given portal, or null if it has none there. */
export const roleWithinPortal = (roles: Array<{ name: string } | string> | null | undefined, portal: PortalId): UserRole | null => {
  const names = namesOf(roles);
  return PORTAL_ROLE_FAMILIES[portal].find((r) => names.includes(r)) || null;
};

/** Highest-precedence role of an account (user lists). null when no recognised role: never defaults to Member. */
export const primaryRoleOf = (roles?: Array<{ name: string } | string> | null): UserRole | null => {
  for (const portal of PORTAL_PRECEDENCE) {
    const hit = roleWithinPortal(roles, portal);
    if (hit) return hit;
  }
  return null;
};
