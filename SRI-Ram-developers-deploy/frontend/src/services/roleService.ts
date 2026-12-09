import { ModuleDefinition, RoleDefinition, SystemPermission } from '../types';
import { ROLE_PERMISSIONS } from './permissionService';
import { readStoredList, writeStoredList } from '../utils/cleanStorage';

const STORAGE_KEY = 'src_admin_roles';

export const AVAILABLE_MODULES: ModuleDefinition[] = [
  { id: 'dashboard', name: 'Dashboard Overview', slug: 'dashboard', category: 'Core', permissions: ['view_dashboard'] },
  { id: 'users', name: 'User Management', slug: 'users', category: 'Administration', permissions: ['view_users', 'manage_users'] },
  { id: 'roles', name: 'Role & Permission', slug: 'roles', category: 'Administration', permissions: ['view_users', 'manage_users'] },
  { id: 'audit', name: 'Log Report & Audit Trail', slug: 'audit', category: 'Administration', permissions: ['view_audit'] },
  { id: 'customers', name: 'Customer & Member Registry', slug: 'customers', category: 'Operations', permissions: ['view_customers', 'manage_customers'] },
  { id: 'verification', name: 'KYC & Document Verification', slug: 'verification', category: 'Compliance', permissions: ['view_customers', 'manage_customers'] },
  { id: 'investments', name: 'Share & Plot Investments', slug: 'investments', category: 'Finance', permissions: ['view_investments', 'manage_investments'] },
  { id: 'payments', name: 'Inward Payments & UTR', slug: 'payments', category: 'Finance', permissions: ['view_payments', 'manage_payments'] },
  { id: 'commission', name: 'Commission & Earnings', slug: 'commission', category: 'Finance', permissions: ['view_commission', 'manage_commission'] },
  { id: 'team', name: '1:2 Binary Referral Tree', slug: 'team', category: 'Operations', permissions: ['view_team', 'manage_team'] },
  { id: 'levels', name: 'Referral Level Plans', slug: 'levels', category: 'Operations', permissions: ['view_levels', 'manage_levels'] },
  { id: 'land', name: 'Land Bank & Plot Inventory', slug: 'land', category: 'Operations', permissions: ['view_land', 'manage_land'] },
  { id: 'reports', name: 'Executive Portrait Reports', slug: 'reports', category: 'Compliance', permissions: ['view_reports', 'export_reports'] },
  { id: 'settings', name: 'Company System Settings', slug: 'settings', category: 'Administration', permissions: ['view_settings', 'manage_settings'] },
];

const SYSTEM_ROLES: RoleDefinition[] = [
  {
    id: 'ROLE-ADMIN',
    name: 'Admin',
    description: 'Full operational & security administration across all portal modules',
    isSystemRole: true,
    portalRole: 'ADMIN',
    modules: AVAILABLE_MODULES.map((m) => m.slug),
    permissions: [...ROLE_PERMISSIONS.ADMIN],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'ROLE-DIRECTOR',
    name: 'Director',
    description: 'Executive board visibility into customers, investments, land & reports',
    isSystemRole: true,
    portalRole: 'DIRECTOR',
    modules: ['dashboard', 'customers', 'investments', 'team', 'levels', 'commission', 'land', 'reports'],
    permissions: [...ROLE_PERMISSIONS.DIRECTOR],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'ROLE-STAFF',
    name: 'Staff',
    description: 'Operations desk access for customer onboarding, KYC verification & UTR receipts',
    isSystemRole: true,
    portalRole: 'STAFF',
    modules: ['dashboard', 'customers', 'investments', 'payments', 'verification', 'team', 'land'],
    permissions: [...ROLE_PERMISSIONS.STAFF],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'ROLE-CUSTOMER',
    name: 'Customer',
    description: 'Member self-service portal for personal investments, referral tree & plot status',
    isSystemRole: true,
    portalRole: 'CUSTOMER',
    modules: ['dashboard'],
    permissions: [...ROLE_PERMISSIONS.CUSTOMER],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

const loadRoles = (): RoleDefinition[] => {
  const stored = readStoredList<RoleDefinition>(STORAGE_KEY);
  if (stored.length === 0) {
    return SYSTEM_ROLES;
  }
  // Ensure core system roles always exist cleanly alongside custom roles
  const byId = new Map<string, RoleDefinition>();
  for (const sys of SYSTEM_ROLES) byId.set(sys.id, sys);
  for (const saved of stored) byId.set(saved.id, saved);
  return Array.from(byId.values());
};

const saveRoles = (roles: RoleDefinition[]): void => writeStoredList(STORAGE_KEY, roles);

export const roleService = {
  getAllRoles: async (): Promise<RoleDefinition[]> => {
    return loadRoles();
  },

  createRole: async (input: {
    name: string;
    description: string;
    portalRole: RoleDefinition['portalRole'];
    modules?: string[];
    permissions?: SystemPermission[];
  }): Promise<RoleDefinition> => {
    const roles = loadRoles();
    const cleanName = input.name.trim();
    if (!cleanName) throw new Error('Role name is required.');
    if (roles.some((r) => r.name.toLowerCase() === cleanName.toLowerCase())) {
      throw new Error(`Role "${cleanName}" already exists.`);
    }

    const basePermissions =
      input.permissions && input.permissions.length > 0
        ? input.permissions
        : [...(ROLE_PERMISSIONS[input.portalRole] || [])];

    const newRole: RoleDefinition = {
      id: `ROLE-${Date.now().toString().slice(-6)}`,
      name: cleanName,
      description: input.description.trim() || `${cleanName} custom portal access role`,
      isSystemRole: false,
      portalRole: input.portalRole,
      modules: input.modules || ['dashboard'],
      permissions: basePermissions,
      createdAt: new Date().toISOString(),
    };
    saveRoles([...roles, newRole]);
    return newRole;
  },

  updateRole: async (
    id: string,
    updates: Partial<Pick<RoleDefinition, 'name' | 'description' | 'portalRole' | 'modules' | 'permissions'>>
  ): Promise<RoleDefinition> => {
    const roles = loadRoles();
    const index = roles.findIndex((r) => r.id === id);
    if (index === -1) throw new Error('Role not found.');

    const updated: RoleDefinition = {
      ...roles[index],
      ...updates,
    };
    roles[index] = updated;
    saveRoles(roles);
    return updated;
  },

  deleteRole: async (id: string): Promise<void> => {
    const roles = loadRoles();
    const target = roles.find((r) => r.id === id);
    if (!target) return;
    if (target.isSystemRole) {
      throw new Error('Core system roles cannot be deleted.');
    }
    saveRoles(roles.filter((r) => r.id !== id));
  },
};
