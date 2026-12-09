import { CrestMark, LionMark, BrandLockup } from '@/components/common/BrandLogos';
import React, { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  LayoutDashboard,
  Users,
  MapPin,
  FileSpreadsheet,
  MessageSquare,
  LogOut,
  Bell,
  CheckCircle2,
  AlertCircle,
  Menu,
  X,
  CreditCard,
  Layers,
  Briefcase,
  History,
  GitFork,
  FileText,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { healthApi } from '@/services/api';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';

interface DashboardLayoutProps {
  portalRole: 'admin' | 'member' | 'staff';
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ portalRole }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { language } = useLanguage();
  const { user, logout } = useAuth();

  // Query live database health
  const { data: health, isSuccess, isError } = useQuery({
    queryKey: ['systemHealth'],
    queryFn: healthApi.getHealth,
    refetchInterval: 30000,
  });

  const menusByRole = {
    admin: [
      { label: language === 'ta' ? 'கண்ணோட்டம்' : (language === 'hi' ? 'अवलोकन' : 'Overview'), path: '/admin', icon: <LayoutDashboard className="w-5 h-5" /> },
      { label: language === 'ta' ? 'உறுப்பினர் கட்டமைப்பு மரம்' : (language === 'hi' ? 'सदस्य ट्री' : 'Member Tree'), path: '/admin/member-tree', icon: <GitFork className="w-5 h-5" /> },
      { label: language === 'ta' ? 'முதலீட்டுத் திட்டங்கள்' : (language === 'hi' ? 'योजना और चरण' : 'Scheme & Stages'), path: '/admin/schemes', icon: <Layers className="w-5 h-5" /> },
      { label: language === 'ta' ? 'நில பதிவுகள்' : (language === 'hi' ? 'भूमि रिकॉर्ड' : 'Land Records'), path: '/admin/lands', icon: <MapPin className="w-5 h-5" /> },
      { label: language === 'ta' ? 'விசாரணைகள்' : (language === 'hi' ? 'पूछताछ और लीड' : 'Inquiries & Leads'), path: '/admin/enquiries', icon: <MessageSquare className="w-5 h-5" /> },
      { label: language === 'ta' ? 'பயனர் பட்டியல்' : (language === 'hi' ? 'उपयोगकर्ता सूची' : 'User Directory'), path: '/admin/users', icon: <Users className="w-5 h-5" /> },
      { label: language === 'ta' ? 'பணியாளர் பட்டியல்' : (language === 'hi' ? 'कर्मचारी सूची' : 'Staff Directory'), path: '/admin/employees', icon: <Briefcase className="w-5 h-5" /> },
      { label: language === 'ta' ? 'உள்ளடக்க CMS' : (language === 'hi' ? 'CMS और गाइड' : 'CMS & Guides'), path: '/admin/cms', icon: <FileText className="w-5 h-5" /> },
      { label: language === 'ta' ? 'தணிக்கை பதிவு' : (language === 'hi' ? 'ऑडिट ट्रेल' : 'Audit Trail'), path: '/admin/audit-logs', icon: <History className="w-5 h-5" /> },
    ],
    member: [
      { label: language === 'ta' ? 'உறுப்பினர் தளம்' : (language === 'hi' ? 'सदस्य पोर्टल' : 'Member Portal'), path: '/member', icon: <LayoutDashboard className="w-5 h-5" /> },
      { label: language === 'ta' ? 'என் மனைகள்' : (language === 'hi' ? 'मेरे प्लॉट' : 'My Plots'), path: '/member/plots', icon: <MapPin className="w-5 h-5" /> },
      { label: language === 'ta' ? 'நிதி பதிவேடு' : (language === 'hi' ? 'वित्तीय खाता-बही' : 'Financial Ledger'), path: '/member/financials', icon: <CreditCard className="w-5 h-5" /> },
    ],
    staff: [
      { label: language === 'ta' ? 'பணியாளர் தளம்' : (language === 'hi' ? 'कर्मचारी कंसोल' : 'Staff Console'), path: '/staff', icon: <LayoutDashboard className="w-5 h-5" /> },
      { label: language === 'ta' ? 'விசாரணைகள் & வருகைகள்' : (language === 'hi' ? 'पूछताछ और विज़िट' : 'Enquiries & Visits'), path: '/staff/enquiries', icon: <MessageSquare className="w-5 h-5" /> },
      { label: language === 'ta' ? 'மனை இருப்பு' : (language === 'hi' ? 'प्लॉट इन्वेंटरी' : 'Plot Inventory'), path: '/properties', icon: <Layers className="w-5 h-5" /> },
    ],
  };

  const navItems = menusByRole[portalRole] || [];

  const handleLogout = () => {
    void logout();
    navigate('/auth/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-950 w-full overflow-x-hidden">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-brand-900 text-white flex flex-col border-r border-emerald-700/40 transform transition-transform duration-200 ease-in-out md:translate-x-0 md:static shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="h-20 px-6 flex items-center justify-between border-b border-emerald-700/60">
          <Link to="/" className="flex items-center gap-3">
            <CrestMark size="xs" />
            <div>
              <span className="font-serif text-lg font-black text-white block leading-tight">SRI RAM CITY</span>
              <span className="block text-[10px] uppercase tracking-wider text-emerald-300 font-bold">
                {portalRole.toUpperCase()} CONSOLE
              </span>
            </div>
            <LionMark size="xs" />
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="md:hidden text-emerald-200 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <div className="flex-1 py-6 px-4 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                  isActive
                    ? 'bg-emerald-600/90 text-white font-black shadow-md border border-emerald-400/60'
                    : 'text-emerald-100 hover:bg-emerald-700/70 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Live DB connection pill in sidebar */}
        <div className="p-4 mx-3 mb-4 rounded-xl bg-emerald-950/70 border border-emerald-700/50 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-emerald-200 font-bold">PostgreSQL:</span>
            {isSuccess && health?.database?.connected ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" /> Connected
              </span>
            ) : isError || (isSuccess && !health?.database?.connected) ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-black text-red-300">
                <AlertCircle className="w-3.5 h-3.5" /> Disconnected
              </span>
            ) : (
              <span className="text-emerald-300 font-bold">Checking...</span>
            )}
          </div>
          {health?.database?.database && (
            <div className="text-[10px] text-emerald-300 font-mono truncate">
              db: {health.database.database}
            </div>
          )}
        </div>

        {/* Footer logout */}
        <div className="p-4 border-t border-emerald-700/60">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-200 hover:bg-emerald-700/60 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content wrapper */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Topbar */}
        <header className="h-16 bg-white border-b border-emerald-100 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-2 rounded-lg text-slate-800 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="hidden sm:inline-block text-xs font-black px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300">
              Sri Ram City Workspace
            </span>
          </div>

          <div className="flex items-center gap-4">
            {/* Language Switcher */}
            <LanguageSwitcher variant="light" />

            <button className="p-2 text-slate-700 hover:text-slate-950 hover:bg-slate-100 rounded-lg relative">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500" />
            </button>
            <div className="h-6 w-px bg-slate-200" />
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-emerald-700 text-white flex items-center justify-center font-serif text-xs font-black shadow-sm">
                {(user?.name || 'SR').slice(0, 2).toUpperCase()}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-black text-slate-950">{user?.name || 'Account Holder'}</div>
                <div className="text-[10px] text-emerald-700 font-bold capitalize">{portalRole}</div>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Page Body */}
        <main className="flex-1 p-4 sm:p-8 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

