import { UserRole, SystemPermission } from '../types';

export type CanonicalRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'DIRECTOR'
  | 'LEADER'
  | 'ACCOUNTS'
  | 'SALES_EXEC'
  | 'STAFF'
  | 'RERA_AGENT'
  | 'MEMBER'
  | 'CUSTOMER'
  | 'UNASSIGNED';

export const normalizeRole = (role?: string | null): CanonicalRole => {
  if (!role) return 'UNASSIGNED';
  const upper = role.toUpperCase();
  if (upper === 'SUPER_ADMIN') return 'SUPER_ADMIN';
  if (upper === 'ADMIN') return 'ADMIN';
  if (upper === 'DIRECTOR' || upper === 'MANAGER') return 'DIRECTOR';
  if (upper === 'LEADER') return 'LEADER';
  if (upper === 'ACCOUNTS') return 'ACCOUNTS';
  if (upper === 'SALES_EXEC') return 'SALES_EXEC';
  if (upper === 'RERA_AGENT') return 'RERA_AGENT';
  if (upper === 'MEMBER') return 'MEMBER';
  if (upper === 'STAFF' || upper === 'EMPLOYEE') return 'STAFF';
  if (upper === 'CUSTOMER') return 'CUSTOMER';
  return 'UNASSIGNED'; // unknown strings get no access; they are never guessed into a real role
};

export const isAdminRole = (role?: string | null): boolean => {
  const norm = normalizeRole(role);
  return norm === 'SUPER_ADMIN' || norm === 'ADMIN';
};

export const isFinanceRole = (role?: string | null): boolean => {
  const norm = normalizeRole(role);
  return norm === 'SUPER_ADMIN' || norm === 'ADMIN' || norm === 'ACCOUNTS';
};

export const isBackofficeRole = (role?: string | null): boolean => {
  const norm = normalizeRole(role);
  return (
    norm === 'SUPER_ADMIN' ||
    norm === 'ADMIN' ||
    norm === 'DIRECTOR' ||
    norm === 'ACCOUNTS' ||
    norm === 'SALES_EXEC' ||
    norm === 'STAFF'
  );
};

/**
 * Centralized Role Permissions Matrix
 * Configures exact permissions permitted per role.
 */
export const ROLE_PERMISSIONS: Record<string, SystemPermission[]> = {
  SUPER_ADMIN: [
    'view_dashboard',
    'view_users',
    'manage_users',
    'view_customers',
    'manage_customers',
    'view_investments',
    'manage_investments',
    'view_team',
    'manage_team',
    'view_levels',
    'manage_levels',
    'view_commission',
    'manage_commission',
    'view_land',
    'manage_land',
    'view_payments',
    'manage_payments',
    'view_reports',
    'export_reports',
    'view_settings',
    'manage_settings',
    'view_audit',
  ],
  ADMIN: [
    'view_dashboard',
    'view_users',
    'manage_users',
    'view_customers',
    'manage_customers',
    'view_investments',
    'manage_investments',
    'view_team',
    'manage_team',
    'view_levels',
    'manage_levels',
    'view_commission',
    'manage_commission',
    'view_land',
    'manage_land',
    'view_payments',
    'manage_payments',
    'view_reports',
    'export_reports',
    'view_settings',
    'manage_settings',
    'view_audit',
  ],
  DIRECTOR: [
    'view_dashboard',
    'view_customers',
    'view_investments',
    'view_team',
    'view_levels',
    'view_commission',
    'view_land',
    'view_payments',
    'view_reports',
    'export_reports',
  ],
  LEADER: ['view_dashboard', 'view_land', 'view_own_commission'],
  ACCOUNTS: [
    'view_dashboard',
    'view_customers',
    'view_land',
    'manage_land',
    'view_payments',
    'manage_payments',
    'view_commission',
    'manage_commission',
    'view_reports',
    'export_reports',
    'view_audit',
  ],
  SALES_EXEC: [
    'view_dashboard',
    'view_customers',
    'manage_customers',
    'view_land',
    'manage_land',
    'view_payments',
  ],
  STAFF: [
    'view_dashboard',
    'view_customers',
    'manage_customers',
    'view_investments',
    'view_payments',
    'view_land',
  ],
  RERA_AGENT: [
    'view_dashboard',
    'view_land',
    'view_own_commission',
    'view_own_team',
  ],
  MEMBER: ['view_dashboard', 'view_own_profile', 'view_own_land', 'view_own_payments'],
  CUSTOMER: [
    'view_dashboard',
    'view_own_profile',
    'view_own_investment',
    'view_own_land',
    'view_own_payments',
  ],
  // Case-tolerant aliases
  Admin: [
    'view_dashboard', 'view_users', 'manage_users', 'view_customers', 'manage_customers',
    'view_investments', 'manage_investments', 'view_team', 'manage_team', 'view_levels',
    'manage_levels', 'view_commission', 'manage_commission', 'view_land', 'manage_land',
    'view_payments', 'manage_payments', 'view_reports', 'export_reports', 'view_settings',
    'manage_settings', 'view_audit',
  ],
  Director: [
    'view_dashboard', 'view_customers', 'view_investments', 'view_team', 'view_levels',
    'view_commission', 'view_land', 'view_reports', 'export_reports',
  ],
  Staff: [
    'view_dashboard', 'view_customers', 'manage_customers', 'view_investments',
    'view_payments', 'view_land',
  ],
  Customer: [
    'view_dashboard', 'view_own_profile', 'view_own_investment', 'view_own_land', 'view_own_payments',
  ],
};

export const permissionService = {
  /**
   * Check if a role has a specific system permission
   */
  hasPermission: (role: UserRole | string, permission: SystemPermission): boolean => {
    const norm = normalizeRole(role);
    const perms = ROLE_PERMISSIONS[norm] || [];
    return perms.includes(permission);
  },

  /**
   * Check if a role matches one of allowed roles
   */
  hasRole: (userRole: UserRole | string, allowedRoles: UserRole | UserRole[]): boolean => {
    const norm = normalizeRole(userRole);
    if (Array.isArray(allowedRoles)) {
      return allowedRoles.map((r) => r.toUpperCase()).includes(norm);
    }
    return norm === allowedRoles.toUpperCase();
  },

  /**
   * Determine primary dashboard URL based on role
   */
  getDashboardRouteForRole: (role: UserRole | string): string => {
    const norm = normalizeRole(role);
    switch (norm) {
      case 'SUPER_ADMIN':
      case 'ADMIN':
      case 'DIRECTOR': // read-only ADMIN-portal profile; same tree as Admin, scoped by AdminScopeGate
        return '/admin/dashboard';
      case 'LEADER':
      case 'RERA_AGENT':
        return '/leader/dashboard';
      case 'ACCOUNTS':
      case 'SALES_EXEC':
      case 'STAFF':
        return '/staff/dashboard';
      case 'MEMBER':
      case 'CUSTOMER':
        return '/member/dashboard';
      default:
        return '/auth/login';
    }
  },
};
