import React from 'react';
import { LogOut, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { CrestMark, LionMark } from '@/components/common/BrandLogos';
import { useAuth } from '../../context/AuthContext';
import { RoleBadge } from '../common/Badge';
import { normalizeRole } from '../../services/permissionService';
import { usePt } from '../portal/i18n';
import { getNavSections, getRoleHome } from '@/config/modules';

interface SidebarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

/**
 * Role-specific, grouped emerald sidebar. Menu content comes from `config/modules.ts`.
 * Desktop: in-flow column (collapsible to icons). Mobile: fixed drawer with backdrop.
 */
export const Sidebar: React.FC<SidebarProps> = ({
  currentPath,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { user, role, logout } = useAuth();
  const { pt, language } = usePt();
  const currentRole = normalizeRole(role || user?.role);

  // The drawer is always full width; icon-only mode applies to the desktop column only.
  const isCollapsed = collapsed && !mobileOpen;

  const sections = getNavSections(currentRole as string);
  const homePath = getRoleHome(currentRole as string);

  const go = (path: string) => {
    onNavigate(path);
    if (mobileOpen) onCloseMobile();
  };

  const handleLogout = () => {
    logout();
    if (mobileOpen) onCloseMobile();
    onNavigate('/auth/login');
  };

  // No forced uppercase / tracking for Tamil & Hindi (breaks conjuncts).
  const groupCase = language === 'en' ? 'uppercase tracking-wider' : '';
  const signOutLabel = pt('portal.sidebar.signOut', 'Sign out of account');

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm lg:hidden animate-fade-in"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar-shell fixed inset-y-0 left-0 z-50 lg:static lg:z-auto h-full shrink-0 bg-gradient-to-b from-brand-950 to-brand-900 border-r border-brand-900/80 transition-[width,transform] duration-300 flex flex-col shadow-2xl lg:shadow-none ${
          isCollapsed ? 'w-72 lg:w-20' : 'w-72'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand header */}
        <div
          className={`flex items-center h-[76px] shrink-0 border-b border-white/[0.08] ${
            isCollapsed ? 'justify-center px-2' : 'justify-between px-5'
          }`}
        >
          <button
            type="button"
            onClick={() => go(homePath)}
            className="flex items-center gap-3 overflow-hidden group min-w-0 cursor-pointer"
            aria-label="SRI RAM CITY"
          >
            <CrestMark size="xs" className="shrink-0 group-hover:scale-105 transition-transform" />
            {!isCollapsed && (
              <span className="min-w-0 text-left">
                <span className="font-display font-extrabold text-xs tracking-widest text-white block leading-tight truncate">
                  SRI RAM CITY
                </span>
                <span className="text-[10px] uppercase font-sans font-semibold tracking-wider text-slate-400 block mt-0.5 truncate">
                  HOME DEVELOPERS
                </span>
              </span>
            )}
            {!isCollapsed && <LionMark size="xs" />}
          </button>

          {/* Desktop: collapse toggle (expanded state; collapsed state shows it under the header) */}
          {!isCollapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title={pt('portal.sidebar.collapse', 'Collapse sidebar')}
              aria-label={pt('portal.sidebar.collapse', 'Collapse sidebar')}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}

          {/* Mobile: close drawer */}
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label={pt('portal.sidebar.closeMenu', 'Close menu')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Collapsed: expand toggle */}
        {isCollapsed && (
          <div className="hidden lg:flex justify-center py-2 shrink-0 border-b border-white/[0.07]">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title={pt('portal.sidebar.expand', 'Expand sidebar')}
              aria-label={pt('portal.sidebar.expand', 'Expand sidebar')}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Role bar */}
        {!isCollapsed && (
          <div className="px-5 py-2.5 shrink-0 border-b border-white/[0.07] bg-white/[0.02] flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400 truncate">{pt('portal.sidebar.portalView', 'Portal View:')}</span>
            <RoleBadge role={currentRole} size="sm" />
          </div>
        )}

        {/* Grouped navigation (the only scrolling part of the sidebar) */}
        <nav
          aria-label={pt('portal.sidebar.navLabel', 'Main navigation')}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden py-3 custom-scrollbar"
        >
          {sections.map((section, idx) => (
            <div key={section.group.id} className={idx > 0 ? 'mt-3' : ''}>
              {isCollapsed ? (
                idx > 0 && <div className="mx-4 mb-2 border-t border-white/10" />
              ) : (
                <div className={`px-5 pb-1.5 text-[10px] font-bold text-emerald-200/50 truncate ${groupCase}`}>
                  {pt(section.group.labelKey, section.group.label)}
                </div>
              )}

              <ul className={isCollapsed ? 'px-2 space-y-1' : 'pr-3 space-y-0.5'}>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentPath === item.path || currentPath.startsWith(item.path + '/');
                  const label = pt(item.labelKey, item.label);

                  return (
                    <li key={item.id + item.path}>
                      <button
                        type="button"
                        onClick={() => go(item.path)}
                        title={isCollapsed ? label : undefined}
                        aria-label={label}
                        aria-current={isActive ? 'page' : undefined}
                        className={`w-full flex items-center gap-3 min-w-0 py-2.5 text-[13px] transition-colors duration-150 cursor-pointer border-l-[3px] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 ${
                          isCollapsed ? 'justify-center px-0 rounded-lg border-transparent' : 'pl-4 pr-3 rounded-r-lg'
                        } ${
                          isActive
                            ? `bg-white/10 text-white font-semibold ${isCollapsed ? 'border-l-brand-500' : 'border-brand-500'}`
                            : 'border-transparent text-slate-300 hover:bg-white/5 hover:text-white font-medium'
                        }`}
                      >
                        <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-brand-500' : 'text-slate-400'}`} />
                        {!isCollapsed && <span className="truncate text-left" title={String(label)}>{label}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Footer: user + sign out */}
        <div className="shrink-0 p-3 border-t border-white/[0.08] bg-white/[0.02]">
          {!isCollapsed ? (
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/[0.05] border border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-brand-500 text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {user?.name ? user.name.slice(0, 2).toUpperCase() : 'SR'}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate" title={user?.name || 'User'}>{user?.name || 'User'}</div>
                  <div className="text-[10px] text-slate-400 break-all leading-snug" title={user?.email}>{user?.email}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/20 transition-colors shrink-0 cursor-pointer"
                title={signOutLabel}
                aria-label={signOutLabel}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              className="w-full p-2.5 rounded-xl text-slate-400 hover:text-rose-300 hover:bg-rose-500/20 transition-colors flex items-center justify-center cursor-pointer"
              title={signOutLabel}
              aria-label={signOutLabel}
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>
    </>
  );
};
