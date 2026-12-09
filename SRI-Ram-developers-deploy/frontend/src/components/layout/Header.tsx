import React, { useState, useRef, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Bell,
  User as UserIcon,
  Settings,
  LogOut,
  Menu,
  ArrowLeft,
  CheckCircle2,
  Building,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { RoleBadge } from '../common/Badge';
import { LanguageSwitcher } from '../common/LanguageSwitcher';
import { Language, SUPPORTED_LANGUAGES, useLanguage } from '@/context/LanguageContext';
import { normalizeRole } from '../../services/permissionService';
import { usePt } from '../portal/i18n';
import { MODULE_GROUPS, getModuleByPath } from '@/config/modules';
import { navThemeFor } from '@/config/moduleNavTheme';
import { authApi } from '@/services/api';

interface HeaderProps {
  currentPath: string;
  onOpenSearch: () => void;
  onToggleSidebar: () => void;
  onNavigate: (path: string) => void;
  onBack: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentPath,
  onOpenSearch,
  onToggleSidebar,
  onNavigate,
  onBack,
}) => {
  const { user, role, logout } = useAuth();
  const { pt } = usePt();
  const { language, setLanguage } = useLanguage();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [inlineSearchText, setInlineSearchText] = useState('');
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const notificationQuery = useQuery({
    queryKey: ['portal-notifications'],
    queryFn: authApi.getNotifications,
    retry: 0,
    // The API stores payment, registration and meeting events in the user's own inbox.
    // Refresh the badge/menu periodically so a signed-in user sees new events promptly.
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const markRead = useMutation({ mutationFn: authApi.markNotificationRead, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['portal-notifications'] }) });

  const currentRole = normalizeRole(role || user?.role);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setShowNotifications(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setShowProfileMenu(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowNotifications(false);
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  // Close open menus when the route changes.
  useEffect(() => {
    setShowNotifications(false);
    setShowProfileMenu(false);
  }, [currentPath]);

  const notifications = Array.isArray(notificationQuery.data?.data) ? notificationQuery.data.data : [];
  const unreadCount = notifications.filter((n: any) => !n.is_read).length;

  // Page title + breadcrumb come from config/modules.ts (same source as the sidebar).
  const match = getModuleByPath(currentPath);
  const pageTitle = match
    ? pt(match.titleKey, match.title)
    : pt('portal.title.default', 'Sri Ram City Platform');
  const navTheme = navThemeFor(match?.module.id);
  const groupDef = match ? MODULE_GROUPS.find((g) => g.id === match.module.group) : undefined;
  const crumbGroup = groupDef ? pt(groupDef.labelKey, groupDef.label) : null;
  const crumbModule = match ? pt(match.route.labelKey ?? match.module.labelKey, match.route.label ?? match.module.label) : null;

  const handleProfileClick = () => {
    setShowProfileMenu(false);
    onNavigate(currentRole === 'CUSTOMER' || currentRole === 'MEMBER' ? '/member/profile' : '/admin/profile');
  };
  const handleSettingsClick = () => {
    setShowProfileMenu(false);
    onNavigate('/admin/settings');
  };
  const handleSignOut = () => {
    setShowProfileMenu(false);
    logout();
    onNavigate('/auth/login');
  };

  const handleSearchIconClick = () => {
    if (!searchExpanded) {
      setSearchExpanded(true);
      setTimeout(() => searchInputRef.current?.focus(), 50);
    } else if (inlineSearchText.trim()) {
      onOpenSearch();
    } else {
      setSearchExpanded(false);
    }
  };
  const handleInlineSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') onOpenSearch();
    else if (e.key === 'Escape') setSearchExpanded(false);
  };

  const iconBtn =
    'relative p-2.5 rounded-full bg-slate-50 border border-slate-200 text-slate-600 hover:text-brand-800 hover:border-brand-500/60 hover:bg-brand-50 transition-colors shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50';

  return (
    <header
      data-module={match?.module.id ?? 'none'}
      style={{
        backgroundColor: navTheme.tint,
        borderBottomColor: navTheme.border,
        borderTop: `4px solid ${navTheme.solid}`,
        transition: 'background-color 200ms ease, border-color 200ms ease',
      }}
      className="relative shrink-0 z-30 h-[76px] border-b px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2"
    >
      {/* Module accent line under the header: colour changes with the open module */}
      <div
        className="absolute bottom-0 left-0 right-0 h-[3px]"
        style={{ backgroundImage: `linear-gradient(to right, ${navTheme.deep}, ${navTheme.solid}, ${navTheme.deep})` }}
      />

      {/* Left: back, mobile menu, title + breadcrumb */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onBack}
          className="hidden sm:block p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-brand-800 hover:border-brand-500/60 hover:bg-brand-50 transition-colors shrink-0 shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
          aria-label={pt('portal.header.back', 'Go back')}
          title={pt('portal.header.back', 'Go back')}
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
          aria-label={pt('portal.header.openMenu', 'Open menu')}
          title={pt('portal.header.openMenu', 'Open menu')}
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="line-clamp-2 break-words text-sm leading-tight sm:text-base lg:text-xl font-bold font-sans" style={{ color: navTheme.deep }} title={pageTitle}>
              {pageTitle}
            </h1>
            <span className="hidden md:inline-block shrink-0">
              <RoleBadge role={currentRole} size="sm" />
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500 font-medium min-w-0">
            <span className="shrink-0">{pt('portal.header.corporatePortal', 'Corporate Portal')}</span>
            {crumbGroup && (
              <>
                <span aria-hidden="true">›</span>
                <span className="truncate">{crumbGroup}</span>
              </>
            )}
            {crumbModule && (
              <>
                <span aria-hidden="true">›</span>
                <span className="font-semibold truncate" style={{ color: navTheme.deep }}>{crumbModule}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right: language, search, notifications, profile */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        <LanguageSwitcher variant="light" className="hidden md:inline-flex" />
        <select
          aria-label="Select language"
          value={language}
          onChange={(e) => setLanguage(e.target.value as Language)}
          className="md:hidden h-9 w-[4.5rem] shrink-0 rounded-full border border-emerald-300 bg-emerald-50 px-2 text-[11px] font-bold text-emerald-950"
        >
          {SUPPORTED_LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>

        {(currentRole === 'ADMIN' || currentRole === 'DIRECTOR') && (
          <div className="relative flex items-center">
            {searchExpanded ? (
              <div className="flex items-center bg-white border-2 border-brand-500 rounded-full shadow-md px-3 py-1.5 animate-fade-in w-36 sm:w-72">
                <Search className="w-4 h-4 text-brand-700 shrink-0 mr-2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder={pt('portal.header.searchPlaceholder', 'Type to search records...')}
                  value={inlineSearchText}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInlineSearchText(e.target.value)}
                  onKeyDown={handleInlineSearchKeyDown}
                  className="w-full min-w-0 text-xs text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setInlineSearchText('');
                    setSearchExpanded(false);
                  }}
                  className="text-slate-400 hover:text-slate-600 ml-1 p-0.5 rounded-full cursor-pointer"
                  title={pt('portal.header.closeSearch', 'Close search')}
                  aria-label={pt('portal.header.closeSearch', 'Close search')}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSearchIconClick}
                className={iconBtn}
                title={pt('portal.header.search', 'Search')}
                aria-label={pt('portal.header.search', 'Search')}
              >
                <Search className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setShowNotifications((v) => !v)}
            className={iconBtn}
            title={pt('portal.header.notifications', 'Notifications')}
            aria-label={pt('portal.header.notifications', 'Notifications')}
            aria-expanded={showNotifications}
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-brand-500 animate-pulse" />}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-[min(24rem,calc(100vw-1.5rem))] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-slide-down z-50">
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-brand-800 truncate">
                    {pt('portal.header.notifications', 'Notifications')}
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    {pt('portal.header.unread', '{n} unread system notifications', { n: unreadCount })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => Promise.all(notifications.filter((n: any) => !n.is_read).map((n: any) => markRead.mutateAsync(n.id)))}
                  disabled={markRead.isPending || unreadCount === 0}
                  className="text-[11px] text-brand-700 hover:underline font-semibold cursor-pointer shrink-0"
                >
                  {pt('portal.header.markAllRead', 'Mark all read')}
                </button>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {notificationQuery.isLoading ? <p className="p-4 text-xs text-slate-500">Loading notifications…</p> : notificationQuery.isError ? <p role="alert" className="p-4 text-xs text-amber-800">Notifications could not be loaded.</p> : notifications.length === 0 ? <p className="p-4 text-xs text-slate-500">No notifications yet.</p> : notifications.map((item: any) => (
                  <div
                    key={item.id}
                    onClick={() => !item.is_read && markRead.mutate(item.id)}
                    role="button"
                    tabIndex={0}
                    className={`p-3.5 flex items-start gap-3 hover:bg-slate-50 transition-colors cursor-pointer ${!item.is_read ? 'bg-brand-50/60' : ''}`}
                  >
                    <div className="mt-0.5 shrink-0"><CheckCircle2 className="w-4 h-4 text-brand-700" /></div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-slate-800">{item.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 break-words">{item.message}</div>
                      <div className="text-[10px] text-slate-500 mt-1">{item.created_at ? new Date(item.created_at).toLocaleString() : ''}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Profile menu */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setShowProfileMenu((v) => !v)}
            className="relative p-1 rounded-full bg-slate-50 border border-slate-200 hover:border-brand-500/60 hover:shadow-md transition-all shadow-xs flex items-center justify-center cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
            title={`${user?.name || 'Admin'} (${currentRole})`}
            aria-label={pt('portal.header.profileMenu', 'Profile menu')}
            aria-expanded={showProfileMenu}
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-700 to-brand-900 text-white font-extrabold text-xs flex items-center justify-center group-hover:scale-105 transition-transform">
              {user?.name ? user.name.slice(0, 2).toUpperCase() : 'AD'}
            </div>
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-brand-500 border-2 border-white" />
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-slide-down z-50 p-1.5">
              <div className="p-3.5 border-b border-slate-100 bg-gradient-to-br from-brand-50 to-slate-50 rounded-xl mb-1.5">
                <div className="flex items-center gap-2.5 mb-1.5">
                  <div className="w-8 h-8 rounded-full bg-brand-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {user?.name ? user.name.slice(0, 2).toUpperCase() : 'AD'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 truncate">{user?.name || 'Administrator'}</div>
                    <div className="text-[10px] text-slate-500 truncate">{user?.email || 'admin@sriramcity.com'}</div>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <RoleBadge role={currentRole} size="sm" />
                  <span className="text-[10px] font-semibold text-brand-800 bg-brand-100 px-2 py-0.5 rounded-md truncate">
                    {pt('portal.header.twoFa', '2FA Verified')}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleProfileClick}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-700 hover:bg-brand-50 hover:text-brand-800 transition-colors cursor-pointer"
              >
                <UserIcon className="w-4 h-4 text-slate-500" />
                <span className="truncate">{pt('portal.header.myProfile', 'My Profile')}</span>
              </button>

              {currentRole === 'ADMIN' && (
                <button
                  type="button"
                  onClick={handleSettingsClick}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-700 hover:bg-brand-50 hover:text-brand-800 transition-colors cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-slate-500" />
                  <span className="truncate">{pt('portal.header.platformSettings', 'Platform Settings')}</span>
                </button>
              )}

              <div className="border-t border-slate-100 my-1" />

              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-rose-600 hover:bg-rose-50 transition-colors font-medium cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-500" />
                <span className="truncate">{pt('portal.header.signOut', 'Sign Out')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
