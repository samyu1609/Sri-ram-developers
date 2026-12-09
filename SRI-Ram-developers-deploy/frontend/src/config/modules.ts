import type { ComponentType } from 'react';
import {
  LayoutDashboard,
  UserCheck,
  UserPlus,
  Users,
  Crown,
  TrendingUp,
  GitFork,
  Award,
  IndianRupee,
  Map,
  CreditCard,
  FileBarChart,
  Settings,
  ShieldAlert,
  ShieldCheck,
  User,
  Briefcase,
  UserRound,
  FileText,
  Banknote,
  CalendarDays,
  Newspaper,
} from 'lucide-react';
import type { KpiAccent } from '@/components/portal/KpiGrid';

/**
 * Single source of truth for every portal module.
 * Sidebar, header title/breadcrumb, banners, dashboard shortcuts and global search
 * must read from here so a module can never look different in two places.
 *
 * Label keys live in `src/i18n/portalMessages.ts` (namespace `portal.module.*` / `portal.title.*`).
 * The English `label` / `title` are the safe fallbacks.
 */

export type PortalRole = 'ADMIN' | 'DIRECTOR' | 'ACCOUNTS' | 'LEADER' | 'STAFF' | 'CUSTOMER' | 'MEMBER';
export type PortalIcon = ComponentType<{ className?: string }>;

export type ModuleGroupId = 'overview' | 'people' | 'landSales' | 'finance' | 'compliance' | 'system';

export interface ModuleGroup {
  id: ModuleGroupId;
  labelKey: string;
  label: string;
}

/** Display order of sidebar sections. */
export const MODULE_GROUPS: ModuleGroup[] = [
  { id: 'overview', labelKey: 'portal.sidebar.group.overview', label: 'Overview' },
  { id: 'people', labelKey: 'portal.sidebar.group.people', label: 'People & Network' },
  { id: 'landSales', labelKey: 'portal.sidebar.group.landSales', label: 'Land & Sales' },
  { id: 'finance', labelKey: 'portal.sidebar.group.finance', label: 'Finance' },
  { id: 'compliance', labelKey: 'portal.sidebar.group.compliance', label: 'Compliance' },
  { id: 'system', labelKey: 'portal.sidebar.group.system', label: 'System' },
];

export type ModuleId =
  | 'dashboard'
  | 'users'
  | 'leaders'
  | 'memberOnboarding'
  | 'portfolio'
  | 'myLeader'
  | 'myDownline'
  | 'myRecords'
  | 'customers'
  | 'investments'
  | 'team'
  | 'levels'
  | 'commission'
  | 'land'
  | 'payments'
  | 'accountsDesk'
  | 'verification'
  | 'reports'
  | 'settings'
  | 'audit'
  | 'meetings'
  | 'cms'
  | 'profile';

/** Per-role route. Label/title override the module default (e.g. "My Investment"). */
export interface ModuleRoute {
  path: string;
  labelKey?: string;
  label?: string;
  titleKey?: string;
  title?: string;
}

export interface PortalModule {
  id: ModuleId;
  labelKey: string;
  label: string;
  titleKey: string;
  title: string;
  icon: PortalIcon;
  /** Used only for KPI left borders / icon tint of this module. */
  accent: KpiAccent;
  group: ModuleGroupId;
  routes: Partial<Record<PortalRole, ModuleRoute>>;
}

const m = (id: ModuleId, rest: Omit<PortalModule, 'id' | 'labelKey' | 'titleKey'>): PortalModule => ({
  id,
  labelKey: `portal.module.${id}`,
  titleKey: `portal.title.${id}`,
  ...rest,
});

const mine = (key: string, label: string, path: string): ModuleRoute => ({
  path,
  labelKey: `portal.module.${key}`,
  label,
});

export const MODULES: Record<ModuleId, PortalModule> = {
  dashboard: m('dashboard', {
    label: 'Dashboard',
    title: 'Executive Dashboard',
    icon: LayoutDashboard,
    accent: 'brand',
    group: 'overview',
    routes: {
      ADMIN: { path: '/admin/dashboard', titleKey: 'portal.title.dashboard.admin', title: 'Executive Dashboard' },
      DIRECTOR: { path: '/admin/dashboard', titleKey: 'portal.title.dashboard.director', title: 'Director Dashboard' },
      ACCOUNTS: { path: '/staff/dashboard', titleKey: 'portal.title.dashboard.accounts', title: 'Accounts Dashboard' },
      LEADER: { path: '/leader/dashboard', titleKey: 'portal.title.dashboard.leader', title: 'Leader Dashboard' },
      STAFF: { path: '/staff/dashboard', titleKey: 'portal.title.dashboard.staff', title: 'Staff Operations' },
      CUSTOMER: { path: '/member/dashboard', titleKey: 'portal.title.dashboard.customer', title: 'Member Dashboard' },
      MEMBER: { path: '/member/dashboard', titleKey: 'portal.title.dashboard.customer', title: 'Member Dashboard' },
    },
  }),
  users: m('users', {
    label: 'Users & Roles',
    title: 'User Access & Roles',
    icon: UserCheck,
    accent: 'slate',
    group: 'system',
    routes: { ADMIN: { path: '/admin/users' } },
  }),
  leaders: m('leaders', {
    label: 'Leader Management',
    title: 'Leader Management',
    icon: Crown,
    accent: 'brand',
    group: 'people',
    routes: { ADMIN: { path: '/admin/leaders' } },
  }),
  memberOnboarding: m('memberOnboarding', {
    label: 'Member Onboarding',
    title: 'Member Onboarding',
    icon: UserPlus,
    accent: 'teal',
    group: 'people',
    routes: {
      ADMIN: { path: '/admin/member-registrations', labelKey: 'portal.module.memberApprovals', label: 'Member Approvals', titleKey: 'portal.title.memberApprovals', title: 'Member Registration Approvals' },
      LEADER: { path: '/leader/members', labelKey: 'portal.module.myCustomers', label: 'My Customers', titleKey: 'portal.title.myCustomers', title: 'My Customers' },
    },
  }),
  portfolio: m('portfolio', {
    label: 'Customer Portfolio',
    title: 'Customer Portfolio',
    icon: Briefcase,
    accent: 'teal',
    group: 'people',
    routes: {
      ADMIN: { path: '/admin/portfolio', labelKey: 'portal.module.portfolioAdmin', label: 'Portfolio Master View', titleKey: 'portal.title.portfolioAdmin', title: 'Customer Portfolio Master View' },
      LEADER: { path: '/leader/portfolio' },
    },
  }),
  myLeader: m('myLeader', {
    label: 'My Leader',
    title: 'My Leader',
    icon: UserRound,
    accent: 'brand',
    group: 'people',
    routes: { MEMBER: { path: '/member/my-leader' }, CUSTOMER: { path: '/member/my-leader' } },
  }),
  myDownline: m('myDownline', {
    label: 'My Downline',
    title: 'My Downline',
    icon: Users,
    accent: 'teal',
    group: 'people',
    routes: { MEMBER: { path: '/member/downline' }, CUSTOMER: { path: '/member/downline' } },
  }),
  myRecords: m('myRecords', {
    label: 'My Records',
    title: 'My Records',
    icon: FileText,
    accent: 'blue',
    group: 'finance',
    routes: { MEMBER: { path: '/member/my-records' }, CUSTOMER: { path: '/member/my-records' } },
  }),
  customers: m('customers', {
    label: 'Customers / Members',
    title: 'Customers & Members',
    icon: Users,
    accent: 'brand',
    group: 'people',
    routes: {
      ADMIN: { path: '/admin/customers' },
      DIRECTOR: { path: '/admin/customers' },
      STAFF: { path: '/staff/customers' },
    },
  }),
  investments: m('investments', {
    label: 'Investments',
    title: 'Investments & Schemes',
    icon: TrendingUp,
    accent: 'blue',
    group: 'landSales',
    routes: {},
  }),
  team: m('team', {
    label: 'Network',
    title: 'Leader & Member Network',
    icon: GitFork,
    accent: 'violet',
    group: 'people',
    routes: {
      ADMIN: { path: '/admin/team' },
      LEADER: { path: '/leader/team' },
      MEMBER: mine('myNetwork', 'My Network', '/member/network'),
      CUSTOMER: mine('myNetwork', 'My Network', '/member/network'),
    },
  }),
  levels: m('levels', {
    label: 'Referral Levels',
    title: 'Referral Stage Levels',
    icon: Award,
    accent: 'amber',
    group: 'people',
    routes: {},
  }),
  commission: m('commission', {
    label: 'Commission & Earnings',
    title: 'Commission & Earnings',
    icon: IndianRupee,
    accent: 'amber',
    group: 'finance',
    routes: {
      ADMIN: { path: '/admin/commission' },
      LEADER: { path: '/leader/commission' },
    },
  }),
  land: m('land', {
    label: 'Land Management',
    title: 'Land Bank & Plot Inventory',
    icon: Map,
    accent: 'teal',
    group: 'landSales',
    routes: {
      ADMIN: { path: '/admin/land' },
      DIRECTOR: { path: '/admin/land' },
      STAFF: { path: '/staff/land' },
      CUSTOMER: mine('myLand', 'My Land', '/member/land'),
      MEMBER: mine('myLand', 'My Land', '/member/land'),
      LEADER: { path: '/leader/land' },
    },
  }),
  payments: m('payments', {
    label: 'Payments',
    title: 'Payments & Receipts',
    icon: CreditCard,
    accent: 'brand',
    group: 'finance',
    routes: {
      ADMIN: { path: '/admin/payments' },
      STAFF: { path: '/staff/payments' },
      ACCOUNTS: { path: '/staff/payments' },
      CUSTOMER: mine('myPayments', 'My Payments', '/member/payments'),
      MEMBER: mine('myPayments', 'My Payments', '/member/payments'),
    },
  }),
  accountsDesk: m('accountsDesk', {
    label: 'Accounts Desk',
    title: 'Accounts Desk',
    icon: Banknote,
    accent: 'teal',
    group: 'finance',
    routes: {
      ADMIN: { path: '/admin/accounts-desk' },
      ACCOUNTS: { path: '/staff/accounts-desk' },
    },
  }),
  verification: m('verification', {
    label: 'KYC & Documents',
    title: 'KYC & Document Verification',
    icon: ShieldCheck,
    accent: 'violet',
    group: 'compliance',
    routes: { ADMIN: { path: '/admin/verification' }, STAFF: { path: '/staff/verification' } },
  }),
  reports: m('reports', {
    label: 'Reports',
    title: 'Reports & Analytics',
    icon: FileBarChart,
    accent: 'blue',
    group: 'finance',
    routes: { ADMIN: { path: '/admin/reports' }, DIRECTOR: { path: '/admin/reports' }, ACCOUNTS: { path: '/staff/reports' } },
  }),
  settings: m('settings', {
    label: 'Settings',
    title: 'System Settings',
    icon: Settings,
    accent: 'slate',
    group: 'system',
    routes: { ADMIN: { path: '/admin/settings' } },
  }),
  audit: m('audit', {
    label: 'Audit / Activity Logs',
    title: 'Audit & Activity Logs',
    icon: ShieldAlert,
    accent: 'rose',
    group: 'compliance',
    routes: { ADMIN: { path: '/admin/audit' } },
  }),
  meetings: m('meetings', {
    label: 'Leader Meetings',
    title: 'Leader Meetings',
    icon: CalendarDays,
    accent: 'violet',
    group: 'people',
    routes: {
      ADMIN: { path: '/admin/meetings' },
      LEADER: { path: '/leader/meetings', labelKey: 'portal.module.myMeetings', label: 'My Meetings' },
    },
  }),
  cms: m('cms', {
    label: 'Content & Guides',
    title: 'Content & Guides',
    icon: Newspaper,
    accent: 'teal',
    group: 'system',
    routes: { ADMIN: { path: '/admin/cms' } },
  }),
  profile: m('profile', {
    label: 'My Profile',
    title: 'My Profile',
    icon: User,
    accent: 'brand',
    group: 'overview',
    routes: {
      ADMIN: { path: '/admin/profile' },
      CUSTOMER: { path: '/member/profile' },
      MEMBER: { path: '/member/profile' },
    },
  }),
};

/** Which modules each role sees in the sidebar, in order within their group. */
export const ROLE_MENU: Record<PortalRole, ModuleId[]> = {
  ADMIN: [
    'dashboard', 'users', 'leaders', 'memberOnboarding', 'portfolio', 'customers', 'team',
    'meetings', 'land', 'payments', 'accountsDesk', 'verification', 'reports', 'cms', 'settings', 'audit',
  ],
  DIRECTOR: ['dashboard', 'customers', 'land', 'reports'],
  ACCOUNTS: ['dashboard', 'payments', 'accountsDesk', 'reports'],
  LEADER: ['dashboard', 'memberOnboarding', 'portfolio', 'team', 'meetings', 'land'],
  STAFF: ['dashboard', 'customers', 'payments', 'verification', 'land'],
  CUSTOMER: ['dashboard', 'profile', 'myLeader', 'myDownline', 'myRecords', 'team', 'land', 'payments'],
  MEMBER: ['dashboard', 'profile', 'myLeader', 'myDownline', 'myRecords', 'team', 'land', 'payments'],
};

export interface NavItem {
  id: ModuleId;
  path: string;
  label: string;
  labelKey: string;
  icon: PortalIcon;
  accent: KpiAccent;
}

export interface NavSection {
  group: ModuleGroup;
  items: NavItem[];
}

export const toPortalRole = (role?: string | null): PortalRole | null => {
  const r = (role ?? '').toString().toUpperCase();
  if (r === 'RERA_AGENT') return 'LEADER';
  if (r === 'SUPER_ADMIN') return 'ADMIN';
  if (r === 'MEMBER') return 'MEMBER';
  if (r === 'SALES_EXEC') return 'STAFF';
  return r === 'ADMIN' || r === 'DIRECTOR' || r === 'ACCOUNTS' || r === 'LEADER' || r === 'STAFF' || r === 'CUSTOMER' || r === 'MEMBER' ? r : null;
};

/** Sidebar content for a role: non-empty groups only, in MODULE_GROUPS order. */
export const getNavSections = (role?: string | null): NavSection[] => {
  const r = toPortalRole(role);
  if (!r) return [];
  const items: NavItem[] = [];
  ROLE_MENU[r].forEach((id) => {
    const mod = MODULES[id];
    const route = mod.routes[r];
    if (!route) return;
    items.push({
      id,
      path: route.path,
      label: route.label ?? mod.label,
      labelKey: route.labelKey ?? mod.labelKey,
      icon: mod.icon,
      accent: mod.accent,
    });
  });
  return MODULE_GROUPS.map((group) => ({
    group,
    items: items.filter((i) => MODULES[i.id].group === group.id),
  })).filter((s) => s.items.length > 0);
};

export const getRoleHome = (role?: string | null): string => {
  const r = toPortalRole(role);
  return r ? (MODULES.dashboard.routes[r]?.path ?? '/auth/login') : '/auth/login';
};

export interface ModuleMatch {
  module: PortalModule;
  route: ModuleRoute;
  role: PortalRole;
  /** Resolved page title + its i18n key (route override wins over module default). */
  title: string;
  titleKey: string;
}

/** Find the module for a URL (longest route match wins). Used by header title/breadcrumb. */
export const getModuleByPath = (pathname: string): ModuleMatch | null => {
  let best: ModuleMatch | null = null;
  let bestLen = -1;
  (Object.values(MODULES) as PortalModule[]).forEach((module) => {
    (Object.keys(module.routes) as PortalRole[]).forEach((role) => {
      const route = module.routes[role];
      if (!route) return;
      const hit = pathname === route.path || pathname.startsWith(route.path + '/');
      if (hit && route.path.length > bestLen) {
        bestLen = route.path.length;
        best = {
          module,
          route,
          role,
          title: route.title ?? module.title,
          titleKey: route.titleKey ?? module.titleKey,
        };
      }
    });
  });
  return best;
};

/** Path of a module for a role (e.g. for dashboard shortcuts), or undefined when not available. */
export const modulePath = (role: string | null | undefined, id: ModuleId): string | undefined => {
  const r = toPortalRole(role);
  return r ? MODULES[id].routes[r]?.path : undefined;
};
