import React, { Suspense } from 'react';
import { createBrowserRouter, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { RoleGuard } from '@/routes/RoleGuard';
import { ScopeGate } from '@/routes/ScopeGate';
import { useAuth } from '@/context/AuthContext';
import { PageLoader } from '@/components/ui/Loading';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';

// Public pages
import { HomePage } from '@/pages/public/HomePage';
import { PropertiesPage } from '@/pages/public/PropertiesPage';
import { AboutPage } from '@/pages/public/AboutPage';
import { ContactPage } from '@/pages/public/ContactPage';
import { SoilInfoPage } from '@/pages/public/SoilInfoPage';
import { ConstructionGuidePage } from '@/pages/public/ConstructionGuidePage';
import { LandBuyingGuidePage } from '@/pages/public/LandBuyingGuidePage';
import { ApprovalsPage } from '@/pages/public/ApprovalsPage';
import { FuturePlansPage } from '@/pages/public/FuturePlansPage';
import { AdminMeetingsPage } from '@/pages/meetings/AdminMeetingsPage';
import { LeaderMeetingsPage } from '@/pages/meetings/LeaderMeetingsPage';
import { AdminCms } from '@/pages/admin/AdminCms';
import { GalleryPage } from '@/pages/public/GalleryPage';
import { FaqPage } from '@/pages/public/FaqPage';
import { LegalPage } from '@/pages/public/LegalPage';
import { NotFoundPage } from '@/pages/public/NotFoundPage';
import { UnauthorizedPage } from '@/pages/public/UnauthorizedPage';

// Auth pages
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ActivationPage } from '@/pages/auth/ActivationPage';
import { LeaderActivationPage } from '@/pages/auth/LeaderActivationPage';
import { AccessDeniedPage } from '@/pages/auth/AccessDeniedPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';

// Enterprise Platform Modules from SRI-Ram-developers
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { UsersPage } from '@/pages/users/UsersPage';
import { CustomersPage } from '@/pages/customers/CustomersPage';
import { InvestmentsPage } from '@/pages/investments/InvestmentsPage';
import { TeamReferralPage } from '@/pages/team/TeamReferralPage';
import { NetworkBrowserPage } from '@/pages/team/NetworkBrowserPage';
import { LevelsPage } from '@/pages/levels/LevelsPage';
import { CommissionPage } from '@/pages/commission/CommissionPage';
import { LandPage } from '@/pages/land/LandPage';
import { PaymentsPage } from '@/pages/payments/PaymentsPage';
import { AccountsDeskPage } from '@/pages/accounts/AccountsDeskPage';
import { VerificationPage } from '@/pages/verification/VerificationPage';
import { ReportsPage } from '@/pages/reports/ReportsPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { AuditLogsPage } from '@/pages/audit/AuditLogsPage';
import { AdminProfilePage } from '@/pages/profile/AdminProfilePage';
import { EmployeeManagement } from '@/pages/admin/EmployeeManagement';
import { LeadersPage } from '@/pages/admin/leaders/LeadersPage';
import { OwnerCommandCenterPage } from '@/pages/erp/OwnerCommandCenterPage';
import { PendingDuesCalculatorPage } from '@/pages/erp/PendingDuesCalculatorPage';
import { SystemAlertsPage } from '@/pages/erp/SystemAlertsPage';
import { SoilEstateManagementPage } from '@/pages/erp/SoilEstateManagementPage';
import { LeadsSiteVisitsCrmPage } from '@/pages/erp/LeadsSiteVisitsCrmPage';
import { PlotInventoryBookingPage } from '@/pages/erp/PlotInventoryBookingPage';
import { ReraPartnersVaultPage } from '@/pages/erp/ReraPartnersVaultPage';
import { StagePaymentsReceiptsPage } from '@/pages/erp/StagePaymentsReceiptsPage';
import { ConstructionHandoverPage } from '@/pages/erp/ConstructionHandoverPage';

// Role-Specific Pages
import { DirectorDashboardPage } from '@/pages/director/DirectorDashboardPage';
import { LeaderDashboardPage } from '@/pages/leader/LeaderDashboardPage';
import { LeaderMembersPage } from '@/pages/leader/LeaderMembersPage';
import { LeaderPortfolioPage } from '@/pages/leader/LeaderPortfolioPage';
import { LeaderTeamPage } from '@/pages/leader/LeaderTeamPage';
import { LeaderGrowthPage } from '@/pages/leader/LeaderGrowthPage';
import { AdminLeaderTeamPage } from '@/pages/admin/AdminLeaderTeamPage';
import { AdminCommissionPage } from '@/pages/admin/AdminCommissionPage';
import { AdminPortfolioPage } from '@/pages/admin/portfolio/AdminPortfolioPage';
import { MyLeaderPage, MyRecordsPage } from '@/pages/member/MemberPortfolioPages';
import { PermissionGate } from '@/routes/PermissionGate';
import { MemberRegistrationsPage } from '@/pages/admin/MemberRegistrationsPage';
import { MemberRegistrationPage } from '@/pages/auth/MemberRegistrationPage';
import { StaffDashboardPage } from '@/pages/staff/StaffDashboardPage';
import { StaffDashboard } from '@/pages/staff/StaffDashboard';
import { CustomerDashboardPage } from '@/pages/customer/CustomerDashboardPage';
import { MemberDashboard } from '@/pages/member/MemberDashboard';
import { MemberDownlinePage } from '@/pages/member/MemberDownlinePage';
import { CustomerProfilePage } from '@/pages/customer/CustomerProfilePage';
import { CustomerInvestmentPage } from '@/pages/customer/CustomerInvestmentPage';
import { CustomerTeamPage } from '@/pages/customer/CustomerTeamPage';
import { CustomerLevelPage } from '@/pages/customer/CustomerLevelPage';
import { CustomerCommissionPage } from '@/pages/customer/CustomerCommissionPage';
import { CustomerLandPage } from '@/pages/customer/CustomerLandPage';
import { CustomerPaymentsPage } from '@/pages/customer/CustomerPaymentsPage';

const withSuspenseAndBoundary = (Component: React.ComponentType) => (
  <ErrorBoundary>
    <Suspense fallback={<PageLoader />}>
      <Component />
    </Suspense>
  </ErrorBoundary>
);

// Wrappers for dashboard pages that expect an onNavigate callback
// Dashboard pages that expect an onNavigate callback. Director and Accounts share the Admin and
// Staff trees, so the role picks which dashboard renders at the shared path.
const AdminDashboardWrapper: React.FC = () => {
  const navigate = useNavigate();
  const { role } = useAuth();
  if (role === 'DIRECTOR') {
    return <DirectorDashboardPage onNavigate={(mod) => navigate(`/admin/${mod}`)} />;
  }
  return <DashboardPage onNavigate={(mod) => navigate(`/admin/${mod}`)} />;
};

const StaffDashboardWrapper: React.FC = () => {
  const { role } = useAuth();
  return role === 'ACCOUNTS' ? <ReportsPage /> : <StaffDashboard />;
};

const MemberDashboardWrapper: React.FC = () => {
  return <MemberDashboard />;
};

/** Old role-named trees (/director, /accounts, /customer) now forward into the four portals. */
const LegacyPrefixRedirect: React.FC<{ from: string; to: string; rename?: Record<string, string> }> = ({ from, to, rename }) => {
  const { pathname, search, hash } = useLocation();
  const rest = pathname.slice(from.length).replace(/^\//, '');
  const [first, ...tail] = rest.split('/');
  const mapped = [rename?.[first] ?? first, ...tail].filter(Boolean).join('/');
  return <Navigate to={`${to}/${mapped || 'dashboard'}${search}${hash}`} replace />;
};

export const router = createBrowserRouter([
  // Public Routes (MainLayout with 3D Solar Tour, Turnkey Home, Bilingual Tamil/English)
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true, element: withSuspenseAndBoundary(HomePage) },
      { path: 'properties', element: withSuspenseAndBoundary(PropertiesPage) },
      { path: 'about', element: withSuspenseAndBoundary(AboutPage) },
      { path: 'contact', element: withSuspenseAndBoundary(ContactPage) },
      { path: 'soil-info', element: withSuspenseAndBoundary(SoilInfoPage) },
      { path: 'construction-guide', element: withSuspenseAndBoundary(ConstructionGuidePage) },
      { path: 'land-buying-guide', element: withSuspenseAndBoundary(LandBuyingGuidePage) },
      { path: 'approvals', element: withSuspenseAndBoundary(ApprovalsPage) },
      { path: 'future-plans', element: withSuspenseAndBoundary(FuturePlansPage) },
      { path: 'gallery', element: withSuspenseAndBoundary(GalleryPage) },
      { path: 'faq', element: withSuspenseAndBoundary(FaqPage) },
      { path: 'privacy', element: <ErrorBoundary><LegalPage kind="privacy" /></ErrorBoundary> },
      { path: 'terms', element: <ErrorBoundary><LegalPage kind="terms" /></ErrorBoundary> },
      // Legacy joining-fee and referral tiers are not approved for public use.
      { path: 'schemes', element: <Navigate to="/properties" replace /> },
      { path: 'unauthorized', element: withSuspenseAndBoundary(UnauthorizedPage) },
      { path: '404', element: withSuspenseAndBoundary(NotFoundPage) },
    ],
  },

  // Auth Routes
  {
    path: '/auth',
    children: [
      { path: 'login', element: withSuspenseAndBoundary(LoginPage) },
      { path: 'register', element: withSuspenseAndBoundary(RegisterPage) },
      { path: 'activate', element: withSuspenseAndBoundary(ActivationPage) },
      { path: 'leader-activate', element: withSuspenseAndBoundary(LeaderActivationPage) },
      { path: 'forgot-password', element: withSuspenseAndBoundary(ForgotPasswordPage) },
      { path: 'reset-password', element: withSuspenseAndBoundary(ResetPasswordPage) },
      { path: 'access-denied', element: withSuspenseAndBoundary(AccessDeniedPage) },
    ],
  },
  {
    path: '/login',
    element: <Navigate to="/auth/login" replace />,
  },
  // Leader invitation link / QR target (public). The invitation token is validated by the server.
  {
    path: '/register/member',
    element: withSuspenseAndBoundary(MemberRegistrationPage),
  },
  {
    path: '/register',
    element: <Navigate to="/auth/register" replace />,
  },

  // Admin Portal Routes (AdminPortalLayout with Emerald Green & Crisp White Theme)
  {
    path: '/admin',
    element: (
      <RoleGuard portals={['ADMIN']} allowedRoles={['ADMIN', 'SUPER_ADMIN', 'DIRECTOR']}>
        <ScopeGate base="/admin" role="DIRECTOR" segments={['dashboard', 'customers', 'land', 'reports', 'profile']}>
          <PortalLayout />
        </ScopeGate>
      </RoleGuard>
    ),
    children: [
      { index: true, element: <Navigate to="/admin/dashboard" replace /> },
      { path: 'dashboard', element: withSuspenseAndBoundary(AdminDashboardWrapper) },
      { path: 'users', element: withSuspenseAndBoundary(UsersPage) },
      { path: 'leaders', element: withSuspenseAndBoundary(LeadersPage) },
      { path: 'portfolio', element: <PermissionGate permission="portfolio:read_all">{withSuspenseAndBoundary(AdminPortfolioPage)}</PermissionGate> },
      { path: 'member-registrations', element: withSuspenseAndBoundary(MemberRegistrationsPage) },
      { path: 'customers', element: withSuspenseAndBoundary(CustomersPage) },
      { path: 'employees', element: withSuspenseAndBoundary(EmployeeManagement) },
      { path: 'investments', element: <Navigate to="/admin/payments" replace /> },
      { path: 'team', element: withSuspenseAndBoundary(AdminLeaderTeamPage) },
      { path: 'levels', element: <Navigate to="/admin/team" replace /> },
      { path: 'commission', element: withSuspenseAndBoundary(AdminCommissionPage) },
      { path: 'land', element: withSuspenseAndBoundary(LandPage) },
      { path: 'payments', element: withSuspenseAndBoundary(PaymentsPage) },
      { path: 'accounts-desk', element: withSuspenseAndBoundary(AccountsDeskPage) },
      { path: 'verification', element: withSuspenseAndBoundary(VerificationPage) },
      { path: 'reports', element: withSuspenseAndBoundary(ReportsPage) },
      { path: 'settings', element: withSuspenseAndBoundary(SettingsPage) },
      { path: 'audit', element: withSuspenseAndBoundary(AuditLogsPage) },
      { path: 'meetings', element: <PermissionGate permission="meetings:manage">{withSuspenseAndBoundary(AdminMeetingsPage)}</PermissionGate> },
      { path: 'cms', element: withSuspenseAndBoundary(AdminCms) },
      { path: 'profile', element: withSuspenseAndBoundary(AdminProfilePage) },
      { path: 'erp/command-center', element: withSuspenseAndBoundary(OwnerCommandCenterPage) },
      { path: 'erp/pending-dues', element: withSuspenseAndBoundary(PendingDuesCalculatorPage) },
      { path: 'erp/alerts', element: withSuspenseAndBoundary(SystemAlertsPage) },
      { path: 'erp/soil-estate', element: withSuspenseAndBoundary(SoilEstateManagementPage) },
      { path: 'erp/leads-crm', element: withSuspenseAndBoundary(LeadsSiteVisitsCrmPage) },
      { path: 'erp/plot-booking', element: withSuspenseAndBoundary(PlotInventoryBookingPage) },
      { path: 'erp/rera-vault', element: withSuspenseAndBoundary(ReraPartnersVaultPage) },
      { path: 'erp/stage-payments', element: withSuspenseAndBoundary(StagePaymentsReceiptsPage) },
      { path: 'erp/construction', element: withSuspenseAndBoundary(ConstructionHandoverPage) },
    ],
  },

  {
    path: '/leader',
    element: (
      <RoleGuard portals={['LEADER']} allowedRoles={['LEADER', 'RERA_AGENT']}>
        <PortalLayout />
      </RoleGuard>
    ),
    children: [
      { index: true, element: <Navigate to="/leader/dashboard" replace /> },
      { path: 'dashboard', element: withSuspenseAndBoundary(LeaderDashboardPage) },
      { path: 'members', element: withSuspenseAndBoundary(LeaderMembersPage) },
      { path: 'portfolio', element: <PermissionGate permission="portfolio:read_own">{withSuspenseAndBoundary(LeaderPortfolioPage)}</PermissionGate> },
      { path: 'team', element: <PermissionGate permission="portfolio:read_own">{withSuspenseAndBoundary(LeaderTeamPage)}</PermissionGate> },
      { path: 'commission', element: <PermissionGate permission="portfolio:read_own">{withSuspenseAndBoundary(LeaderGrowthPage)}</PermissionGate> },
      // Phase 25: the old buyer/partner network browser is replaced by the unified Phase 19 team tree.
      { path: 'network', element: <Navigate to="/leader/team" replace /> },
      { path: 'meetings', element: <PermissionGate permission="meetings:read_own">{withSuspenseAndBoundary(LeaderMeetingsPage)}</PermissionGate> },
      { path: 'land', element: withSuspenseAndBoundary(LandPage) },
    ],
  },
  // Staff Operations Portal Routes
  {
    path: '/staff',
    element: (
      <RoleGuard portals={['STAFF']} allowedRoles={['STAFF', 'SALES_EXEC', 'ACCOUNTS']}>
        <ScopeGate base="/staff" role="ACCOUNTS" segments={['dashboard', 'payments', 'accounts-desk', 'reports', 'profile']}>
          <PortalLayout />
        </ScopeGate>
      </RoleGuard>
    ),
    children: [
      { index: true, element: <Navigate to="/staff/dashboard" replace /> },
      { path: 'dashboard', element: withSuspenseAndBoundary(StaffDashboardWrapper) },
      { path: 'enquiries', element: withSuspenseAndBoundary(LeadsSiteVisitsCrmPage) },
      { path: 'customers', element: withSuspenseAndBoundary(CustomersPage) },
      { path: 'payments', element: withSuspenseAndBoundary(PaymentsPage) },
      { path: 'accounts-desk', element: <RoleGuard portals={['STAFF']} allowedRoles={['ACCOUNTS']}>{withSuspenseAndBoundary(AccountsDeskPage)}</RoleGuard> },
      { path: 'reports', element: <RoleGuard portals={['STAFF']} allowedRoles={['ACCOUNTS']}>{withSuspenseAndBoundary(ReportsPage)}</RoleGuard> },
      { path: 'verification', element: withSuspenseAndBoundary(VerificationPage) },
      { path: 'land', element: withSuspenseAndBoundary(LandPage) },
    ],
  },

  // Member portal: buyer profile, land records, and payment history only.
  {
    path: '/member',
    element: <RoleGuard portals={['MEMBER']} allowedRoles={['MEMBER', 'CUSTOMER']}><PortalLayout /></RoleGuard>,
    children: [
      { index: true, element: <Navigate to="/member/dashboard" replace /> },
      { path: 'dashboard', element: withSuspenseAndBoundary(MemberDashboardWrapper) },
      { path: 'profile', element: withSuspenseAndBoundary(CustomerProfilePage) },
      { path: 'my-leader', element: <PermissionGate permission="portfolio:read_self">{withSuspenseAndBoundary(MyLeaderPage)}</PermissionGate> },
      { path: 'downline', element: withSuspenseAndBoundary(MemberDownlinePage) },
      { path: 'my-records', element: <PermissionGate permission="portfolio:read_self">{withSuspenseAndBoundary(MyRecordsPage)}</PermissionGate> },
      { path: 'land', element: withSuspenseAndBoundary(CustomerLandPage) },
      { path: 'payments', element: withSuspenseAndBoundary(CustomerPaymentsPage) },
      { path: 'network', element: withSuspenseAndBoundary(NetworkBrowserPage) },
      { path: '*', element: <Navigate to="/member/dashboard" replace /> },
    ],
  },

  // Legacy role-named trees forward into the four portals (bookmarks, old emails, old links).
  { path: '/director/*', element: <LegacyPrefixRedirect from="/director" to="/admin" /> },
  { path: '/accounts/*', element: <LegacyPrefixRedirect from="/accounts" to="/staff" /> },
  { path: '/customer/*', element: <LegacyPrefixRedirect from="/customer" to="/member" rename={{ team: 'network' }} /> },

  // Catch-all 404 Route
  {
    path: '*',
    element: <NotFoundPage />,
  },
]);

export default router;
