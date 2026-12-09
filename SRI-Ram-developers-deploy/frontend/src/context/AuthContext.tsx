import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { User, UserRole, SystemPermission } from '../types';
import { authService, AuthSession } from '../services/authService';
import { PortalId } from '../services/api';
import { clearSession, onSessionExpired, SESSION_HINT_KEY } from '../services/session';
import { permissionService, normalizeRole } from '../services/permissionService';

interface AuthContextType {
  user: User | null;
  role: UserRole | null;
  /** Portal the server opened for this session. Guards use this, never the role alone. */
  portal: PortalId | null;
  dashboardPath: string | null;
  permissions: string[];
  isAuthenticated: boolean;
  loading: boolean;
  login: (identifier: string, password: string, portal?: PortalId) => Promise<AuthSession>;
  logout: () => Promise<void>;
  updateUser: (updates: Partial<User>) => void;
  hasRole: (allowedRoles: UserRole | UserRole[]) => boolean;
  hasPermission: (permission: SystemPermission) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const user = session?.user ?? null;

  useEffect(() => {
    let mounted = true;
    authService.restoreSession().then((restored) => {
      if (mounted) {
        setSession(restored);
        setLoading(false);
      }
    });
    return () => { mounted = false; };
  }, []);

  // Refresh failed / token revoked anywhere in the app: drop to signed-out state.
  useEffect(() => onSessionExpired(() => setSession(null)), []);

  // Signed out in another tab: the hint flag disappears, so follow it.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_HINT_KEY && event.newValue === null) {
        clearSession();
        setSession(null);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const login = useCallback(async (identifier: string, password: string, portal?: PortalId) => {
    const next = await authService.login(identifier, password, portal);
    setSession(next);
    return next;
  }, []);

  const logout = useCallback(async () => {
    setSession(null);
    await authService.logout();
  }, []);

  const updateUser = (updates: Partial<User>) => {
    setSession((current) => (current ? { ...current, user: { ...current.user, ...updates } } : current));
  };

  const role: UserRole | null = user ? normalizeRole(user.role) : null;

  const hasRole = (allowedRoles: UserRole | UserRole[]): boolean => {
    if (!user) return false;
    return permissionService.hasRole(user.role, allowedRoles);
  };

  const hasPermission = (permission: SystemPermission): boolean => {
    if (!user) return false;
    return permissionService.hasPermission(user.role, permission);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        portal: session?.portal ?? null,
        dashboardPath: session?.dashboardPath ?? null,
        permissions: session?.permissions ?? [],
        isAuthenticated: !!user,
        loading,
        login,
        logout,
        updateUser,
        hasRole,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
