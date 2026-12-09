import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { AccessDeniedPage } from '../pages/auth/AccessDeniedPage';
import { normalizeRole } from '../services/permissionService';
import { PortalId } from '../services/api';

interface RoleGuardProps {
  children: React.ReactNode;
  allowedRoles: UserRole[];
  /** Portals whose sessions may enter. The session portal is set by the server at sign-in. */
  portals?: PortalId[];
  currentPath?: string;
  onNavigate?: (path: string) => void;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({
  children,
  allowedRoles,
  portals,
  currentPath,
  onNavigate,
}) => {
  const { user, role, portal, isAuthenticated, loading } = useAuth();
  const location = useLocation();
  const path = currentPath || location.pathname;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-page p-16 text-center text-slate-500">
        <div>
          <div className="w-10 h-10 border-3 border-brand-500/30 border-t-brand-500 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold">Authenticating role permissions...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/auth/login" state={{ from: location }} replace />;
  }

  const userRole = normalizeRole(role || user.role);
  // Both must hold: the role is allowed AND the session was opened on an allowed portal.
  // An Admin account signed in on the Member portal has no admin session, so /admin stays closed.
  const portalAllowed = !portals || (portal !== null && portals.includes(portal));
  const isAllowed = portalAllowed && allowedRoles.includes(userRole);

  if (!isAllowed) {
    return (
      <AccessDeniedPage
        onNavigate={onNavigate}
        requiredRoles={allowedRoles}
        attemptedPath={path}
      />
    );
  }

  return <>{children}</>;
};
