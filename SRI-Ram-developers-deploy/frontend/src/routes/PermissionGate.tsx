import React from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AccessDeniedPage } from '../pages/auth/AccessDeniedPage';

interface PermissionGateProps {
  /** Permission code the server put in the session, e.g. "portfolio:read_all". "*" (Super Admin) passes. */
  permission: string;
  children: React.ReactNode;
}

/**
 * Route-level UX guard on top of RoleGuard. It only stops the page from rendering for a session that lacks
 * the permission; the API independently refuses every call, so this is never the security boundary.
 */
export const PermissionGate: React.FC<PermissionGateProps> = ({ permission, children }) => {
  const { permissions, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return null;
  if (permissions.includes('*') || permissions.includes(permission)) return <>{children}</>;
  return <AccessDeniedPage attemptedPath={pathname} />;
};
