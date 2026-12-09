import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building,
  Check,
  CheckCircle2,
  Edit2,
  KeyRound,
  Lock,
  Mail,
  Phone,
  RotateCcw,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { ROLE_PERMISSIONS, normalizeRole } from '../../services/permissionService';
import { MembershipLevel, SystemPermission, User, UserRole } from '../../types';
import { Badge, getStatusBadgeVariant, RoleBadge } from '../../components/common/Badge';
import { formatDateTime } from '../../utils/formatters';
import { usePt } from '@/components/portal/i18n';

export type UserFormMode = 'create' | 'edit' | 'view';

interface UserFormViewProps {
  mode: UserFormMode;
  editingUser?: User | null;
  nextUserIdPreview?: string;
  onCancel: () => void;
  onSubmit: (user: Partial<User>) => Promise<void>;
  onSwitchToEdit?: () => void;
  onResetPassword?: (user: User) => void;
}

const ROLE_OPTIONS: Array<{
  value: 'ADMIN' | 'DIRECTOR' | 'STAFF' | 'CUSTOMER';
  label: string;
  tagline: string;
  accent: string;
}> = [
  {
    value: 'ADMIN',
    label: 'ADMIN',
    tagline: 'Unrestricted system & board control',
    accent: 'border-rose-500 bg-rose-50/70 text-rose-900',
  },
  {
    value: 'DIRECTOR',
    label: 'DIRECTOR',
    tagline: 'Operations, land & reports monitoring',
    accent: 'border-amber-500 bg-amber-50/70 text-amber-900',
  },
  {
    value: 'STAFF',
    label: 'STAFF',
    tagline: 'Front desk, KYC & payments handling',
    accent: 'border-emerald-500 bg-emerald-50/70 text-emerald-900',
  },
  {
    value: 'CUSTOMER',
    label: 'CUSTOMER',
    tagline: 'Member investment & plot access',
    accent: 'border-emerald-500 bg-emerald-50/70 text-emerald-900',
  },
];

const PERMISSION_GROUPS: Array<{ title: string; items: SystemPermission[] }> = [
  { title: 'Core Dashboard & Analytics', items: ['view_dashboard', 'view_reports', 'export_reports'] },
  { title: 'Users & Governance', items: ['view_users', 'manage_users', 'view_settings', 'manage_settings', 'view_audit'] },
  { title: 'Members, Teams & Commissions', items: ['view_customers', 'manage_customers', 'view_team', 'manage_team', 'view_levels', 'manage_levels', 'view_commission', 'manage_commission'] },
  { title: 'Land, Investments & Payments', items: ['view_investments', 'manage_investments', 'view_land', 'manage_land', 'view_payments', 'manage_payments'] },
  { title: 'Customer Self-Service Scope', items: ['view_own_profile', 'view_own_investment', 'view_own_team', 'view_own_level', 'view_own_commission', 'view_own_land', 'view_own_payments'] },
];

const DEPARTMENTS = [
  'Executive Board & Governance',
  'Operations & Land Acquisition',
  'Investment Strategy',
  'Accounts & Verification',
  'Customer Relations',
  'KYC & Compliance Desk',
  'Engineering & Field Visits',
];

export const UserFormModal: React.FC<UserFormViewProps> = ({
  mode,
  editingUser,
  nextUserIdPreview = 'USR-STF-007',
  onCancel,
  onSubmit,
  onSwitchToEdit,
  onResetPassword,
}) => {
  const { tx } = usePt();
  const isReadOnly = mode === 'view';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+91 ');
  const [role, setRole] = useState<'ADMIN' | 'DIRECTOR' | 'STAFF' | 'CUSTOMER'>('STAFF');
  const [department, setDepartment] = useState('Operations & Land Acquisition');
  const [status, setStatus] = useState<'Active' | 'Inactive' | 'Suspended'>('Active');
  const [membershipLevel, setMembershipLevel] = useState<string>('');
  const [requireFirstLoginReset, setRequireFirstLoginReset] = useState(true);
  const [loading, setLoading] = useState(false);

  const hydrate = () => {
    if (editingUser) {
      setName(editingUser.name);
      setEmail(editingUser.email);
      setPhone(editingUser.phone);
      const normalized = normalizeRole(editingUser.role);
      const mappedRole: 'ADMIN' | 'DIRECTOR' | 'STAFF' | 'CUSTOMER' =
        normalized === 'SUPER_ADMIN' || normalized === 'ADMIN'
          ? 'ADMIN'
          : normalized === 'DIRECTOR'
          ? 'DIRECTOR'
          : normalized === 'CUSTOMER'
          ? 'CUSTOMER'
          : 'STAFF';
      setRole(mappedRole);
      setDepartment(editingUser.department || 'Operations & Land Acquisition');
      setStatus(editingUser.status);
      setMembershipLevel(editingUser.membershipLevel || '');
    } else {
      setName('');
      setEmail('');
      setPhone('+91 ');
      setRole('STAFF');
      setDepartment('Operations & Land Acquisition');
      setStatus('Active');
      setMembershipLevel('');
      setRequireFirstLoginReset(true);
    }
  };

  useEffect(() => {
    hydrate();
  }, [editingUser, mode]);

  const activePermissions = ROLE_PERMISSIONS[role] || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;
    setLoading(true);
    try {
      await onSubmit({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role: role as UserRole,
        department,
        status,
        membershipLevel:
          role === 'CUSTOMER' && membershipLevel
            ? (membershipLevel as MembershipLevel)
            : undefined,
      });
    } finally {
      setLoading(false);
    }
  };

  const titleText =
    mode === 'create'
      ? 'Create New System User & Role Assignment'
      : mode === 'edit'
        ? `Update User Account: ${editingUser?.name || ''}`
        : `User Account Profile: ${editingUser?.name || ''}`;

  const subtitleText =
    mode === 'create'
      ? 'Configure profile identity, assign system RBAC role, and audit permissions across Sri Ram City Portal.'
      : `User ID: ${editingUser?.id || ''} • Last Login: ${editingUser?.lastLogin === 'Never' ? 'Never' : editingUser?.lastLogin ? formatDateTime(editingUser.lastLogin) : '-'}`;

  return (
    <form onSubmit={handleSubmit} className="space-y-6 page-transition">
      {/* Full-Width Top Module Header Banner (Matches Master Screen UX) */}
      <div className="rounded-2xl bg-gradient-to-r from-brand-950 via-brand-900 to-brand-700 border-b-[3px] border-brand-500 p-5 sm:p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <button
            type="button"
            onClick={onCancel}
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
            title={tx('Back to Users & Roles Master')}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-amber-300 shrink-0 hidden sm:flex">
            {mode === 'create' ? <UserPlus className="w-5 h-5" /> : <UserCheck className="w-5 h-5" />}
          </div>

          <div>
            <h1 className="text-lg sm:text-2xl font-bold tracking-tight">{titleText}</h1>
            <p className="text-xs sm:text-sm text-emerald-100/85 mt-0.5">{subtitleText}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold cursor-pointer transition-all"
          >
            {tx('Back to List')}
          </button>

          {isReadOnly ? (
            <>
              {editingUser && onResetPassword && (
                <button
                  type="button"
                  onClick={() => onResetPassword(editingUser)}
                  className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold shadow-sm inline-flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                  <span>{tx('Reset Password')}</span>
                </button>
              )}
              {onSwitchToEdit && (
                <button
                  type="button"
                  onClick={onSwitchToEdit}
                  className="px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-brand-800 text-xs font-extrabold shadow-md inline-flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>{tx('Edit Account')}</span>
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={hydrate}
                className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold shadow-sm inline-flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-600" />
                <span>{tx('Reset')}</span>
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-brand-800 text-xs font-extrabold shadow-md inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-all"
              >
                <Save className="w-4 h-4 text-emerald-700" />
                <span>{loading ? tx('Saving...') : mode === 'edit' ? tx('Save Changes') : tx('Create System User')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Full-Screen Structured Multi-Card Form Body */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 Columns: Account Identity & Role Config */}
        <div className="xl:col-span-7 space-y-6">
          {/* Card 1: Personal & Organization Details */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-brand-800/10 text-brand-800 flex items-center justify-center">
                  <UserCheck className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">{tx('1. Account Identity & Contact Information')}</h2>
                  <p className="text-[11px] text-slate-500">{tx('Primary login identity, telephone contact & organizational unit')}</p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-lg bg-slate-100 border border-slate-200 font-mono text-xs font-bold text-slate-700">
                {editingUser?.id || `ID Preview: ${nextUserIdPreview}`}
              </span>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {tx('Full Legal Name')} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    disabled={isReadOnly}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. M. N. Samyuktha"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:border-brand-800 focus:ring-2 focus:ring-emerald-500/20 outline-none disabled:bg-slate-50 disabled:text-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {tx('Corporate Email Address')} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    disabled={isReadOnly}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="user@sriramcity.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:border-brand-800 focus:ring-2 focus:ring-emerald-500/20 outline-none disabled:bg-slate-50 disabled:text-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {tx('Mobile Phone Number')} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    disabled={isReadOnly}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 99420 00000"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 font-mono focus:border-brand-800 focus:ring-2 focus:ring-emerald-500/20 outline-none disabled:bg-slate-50 disabled:text-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {tx('Department / Functional Wing')}
                </label>
                <div className="relative">
                  <Building className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <select
                    disabled={isReadOnly}
                    value={DEPARTMENTS.includes(department) ? department : 'custom'}
                    onChange={(e) => {
                      if (e.target.value !== 'custom') setDepartment(e.target.value);
                    }}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:border-brand-800 focus:ring-2 focus:ring-emerald-500/20 outline-none disabled:bg-slate-50 disabled:text-slate-700"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {tx(d)}
                      </option>
                    ))}
                    {!DEPARTMENTS.includes(department) && <option value="custom">{department}</option>}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {tx('Membership Tier (Customer Role Only)')}
                </label>
                <select
                  disabled={isReadOnly || role !== 'CUSTOMER'}
                  value={role === 'CUSTOMER' ? membershipLevel : ''}
                  onChange={(e) => setMembershipLevel(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:border-brand-800 focus:ring-2 focus:ring-emerald-500/20 outline-none disabled:bg-slate-100 disabled:text-slate-500"
                >
                  <option value="">{role === 'CUSTOMER' ? tx('Select Member Tier') : tx('N/A (Corporate / Staff Account)')}</option>
                  <option value="Primary">{tx('Primary (₹10,000 Plan)')}</option>
                  <option value="Silver">{tx('Silver Tier')}</option>
                  <option value="Gold">{tx('Gold Club')}</option>
                  <option value="Diamond">{tx('Diamond Tier')}</option>
                  <option value="V">{tx('Stage V')}</option>
                  <option value="VI">{tx('Stage VI')}</option>
                </select>
              </div>
            </div>
          </div>

          {/* Card 2: Role Assignment & Security Controls */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-brand-800/10 text-brand-800 flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">{tx('2. System Role Assignment & Account Status')}</h2>
                  <p className="text-[11px] text-slate-500">{tx('Select access tier to configure permission capabilities in real time')}</p>
                </div>
              </div>
              <RoleBadge role={role} size="md" />
            </div>

            <div className="p-6 space-y-6">
              {/* Role Cards Grid */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2.5">
                  {tx('Select System Role')} <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {ROLE_OPTIONS.map((opt) => {
                    const selected = role === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => setRole(opt.value)}
                        className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer disabled:cursor-default ${
                          selected
                            ? `${opt.accent} shadow-sm`
                            : 'border-slate-200 bg-white hover:border-slate-300 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-xs tracking-wide">{opt.label}</span>
                          {selected && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                        </div>
                        <p className="text-[11px] opacity-85 mt-1 leading-snug">{tx(opt.tagline)}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Status + Password Option */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">{tx('Account Status')}</label>
                  <div className="flex flex-wrap gap-2">
                    {(['Active', 'Inactive', 'Suspended'] as const).map((st) => {
                      const active = status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          disabled={isReadOnly}
                          onClick={() => setStatus(st)}
                          className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer disabled:cursor-default ${
                            active
                              ? 'bg-brand-800 text-white border-brand-800 shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {st}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    {tx('Security & Audit Policy')}
                  </label>
                  {isReadOnly && editingUser ? (
                    <div className="flex items-center gap-2">
                      <Badge variant={getStatusBadgeVariant(editingUser.status)} size="md">
                        {editingUser.status}
                      </Badge>
                      <span className="text-xs text-slate-500">
                        {tx('Created')} {editingUser.createdDate.slice(0, 10)}
                      </span>
                    </div>
                  ) : (
                    <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={requireFirstLoginReset}
                        onChange={(e) => setRequireFirstLoginReset(e.target.checked)}
                        className="rounded text-brand-800 focus:ring-brand-800"
                      />
                      <span>{tx('Send activation invite & require password reset on first login')}</span>
                    </label>
                  )}
                </div>
              </div>

              {/* High-Contrast Policy Banner */}
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  {role === 'ADMIN'
                    ? tx('Superadmin Notice: ADMIN grants full governance over financials, user RBAC accounts, audit logs & scheme payouts.')
                    : `Assigned Role (${role}): Capability boundaries shown on the right panel are strictly enforced by Portal RoleGuard.`}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right 5 Columns: Live RBAC Capabilities & Permissions Inspector */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="px-6 py-4 bg-gradient-to-r from-brand-950 to-brand-700 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-amber-300" />
              <div>
                <h2 className="text-sm font-bold">{tx('Live Role Permissions Matrix')}</h2>
                <p className="text-[11px] text-emerald-100/80">
                  {tx('{n} active capability grants for {role}', { n: activePermissions.length, role })}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-white/15 border border-white/25 font-mono text-[11px] font-bold">
              {role}
            </span>
          </div>

          <div className="p-5 space-y-4">
            {PERMISSION_GROUPS.map((group) => (
              <div key={group.title} className="space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-1">
                  {tx(group.title)}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {group.items.map((perm) => {
                    const granted = activePermissions.includes(perm);
                    return (
                      <div
                        key={perm}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-2 ${
                          granted
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                            : 'bg-slate-50 border-slate-200/60 text-slate-400'
                        }`}
                      >
                        {granted ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <Lock className="w-3 h-3 text-slate-300 shrink-0" />
                        )}
                        <span className="truncate font-mono text-[10px]">{perm}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Sticky Action Footer Bar */}
      {!isReadOnly && (
        <div className="bg-white rounded-2xl border border-slate-200/90 px-6 py-4 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-600">
            {tx('All account creation & role updates are automatically recorded in Audit / Activity Logs.')}
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
            >
              {tx('Cancel')}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-brand-500 to-brand-500 hover:brightness-105 text-white text-xs font-extrabold shadow-md inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-all"
            >
              <Save className="w-4 h-4 text-white" />
              <span>{loading ? tx('Saving...') : mode === 'edit' ? tx('Save Account Changes') : tx('Create & Activate User')}</span>
            </button>
          </div>
        </div>
      )}
    </form>
  );
};
