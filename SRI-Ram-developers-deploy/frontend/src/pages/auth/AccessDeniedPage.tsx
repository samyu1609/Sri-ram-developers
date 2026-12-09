import React from 'react';
import { ShieldAlert, ArrowRight, Lock, Home } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { RoleBadge } from '../../components/common/Badge';
import { useAuth } from '../../context/AuthContext';
import { permissionService } from '../../services/permissionService';

interface AccessDeniedPageProps {
  onNavigate?: (path: string) => void;
  requiredRoles?: string[];
  attemptedPath?: string;
}

export const AccessDeniedPage: React.FC<AccessDeniedPageProps> = ({
  onNavigate,
  requiredRoles,
  attemptedPath,
}) => {
  const { user, role, logout } = useAuth();

  const handleGoDashboard = () => {
    const dashboardRoute = permissionService.getDashboardRouteForRole(role || 'CUSTOMER');
    if (onNavigate) {
      onNavigate(dashboardRoute);
    } else {
      window.location.assign(dashboardRoute);
    }
  };

  const handleSwitchAccount = () => {
    logout();
    if (onNavigate) {
      onNavigate('/auth/login');
    } else {
      window.location.assign('/auth/login');
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <div className="max-w-lg w-full rounded-2xl bg-white border border-white/10 p-8 text-center shadow-2xl backdrop-blur-xl relative overflow-hidden">
        {/* Glow decoration */}
        <div className="absolute -top-20 -left-20 w-48 h-48 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -right-20 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Shield Icon */}
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-6 shadow-[0_0_20px_rgba(244,63,94,0.2)]">
          <Lock className="w-8 h-8" />
        </div>

        {/* Status code */}
        <span className="text-xs font-mono font-black tracking-widest text-rose-400 uppercase block mb-1">
          HTTP 403 Forbidden
        </span>

        <h1 className="text-2xl lg:text-3xl font-bold font-serif text-slate-900 mb-3">
          Access Denied
        </h1>

        <p className="text-sm text-slate-700 leading-relaxed mb-6">
          You do not possess the required security authorization to view this module. Access is restricted to privileged organizational roles.
        </p>

        {/* Attempt info card */}
        <div className="p-4 rounded-xl bg-slate-50/80 border border-white/5 text-left mb-6 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">Your Active Role:</span>
            {role ? <RoleBadge role={role} size="sm" /> : <span className="text-slate-500">Unauthenticated</span>}
          </div>

          {user && (
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Account:</span>
              <span className="font-medium text-slate-900">{user.name} ({user.email})</span>
            </div>
          )}

          {attemptedPath && (
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Attempted Route:</span>
              <span className="font-mono text-rose-400 font-semibold">{attemptedPath}</span>
            </div>
          )}

          {requiredRoles && requiredRoles.length > 0 && (
            <div className="flex items-center justify-between pt-1 border-t border-white/5">
              <span className="text-slate-600">Required Role(s):</span>
              <span className="font-mono text-emerald-400 font-bold">
                {requiredRoles.join(' / ')}
              </span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button
            variant="gold"
            size="md"
            onClick={handleGoDashboard}
            leftIcon={<Home className="w-4 h-4" />}
            className="w-full sm:w-auto"
          >
            Go to My Dashboard
          </Button>

          <Button
            variant="ghost"
            size="md"
            onClick={handleSwitchAccount}
            className="w-full sm:w-auto text-slate-600 hover:text-slate-900"
          >
            Switch Account
          </Button>
        </div>
      </div>
    </div>
  );
};
