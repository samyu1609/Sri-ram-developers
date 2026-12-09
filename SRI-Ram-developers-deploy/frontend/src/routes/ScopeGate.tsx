import React from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { AccessDeniedPage } from '../pages/auth/AccessDeniedPage';

interface ScopeGateProps {
  /** Route prefix this gate sits under, e.g. "/admin". */
  base: string;
  /** Session role that is restricted (e.g. DIRECTOR inside the shared /admin tree). */
  role: UserRole;
  /** First path segments (after `base`) that this role may open. */
  segments: string[];
  children: React.ReactNode;
}

/**
 * Narrows ONE role inside a tree that several roles share. Director and Accounts live in the Admin
 * and Staff portals; this keeps them to their own screens. It is a UX guard only: the API still
 * enforces what each role may read or change.
 */
export const ScopeGate: React.FC<ScopeGateProps> = ({ base, role, segments, children }) => {
  const { role: sessionRole } = useAuth();
  const { pathname } = useLocation();
  if (sessionRole !== role) return <>{children}</>;
  const segment = pathname.slice(base.length).split('/')[1] || '';
  if (segment === '' || segments.includes(segment)) return <>{children}</>;
  return <AccessDeniedPage requiredRoles={['ADMIN', 'SUPER_ADMIN']} attemptedPath={pathname} />;
};
