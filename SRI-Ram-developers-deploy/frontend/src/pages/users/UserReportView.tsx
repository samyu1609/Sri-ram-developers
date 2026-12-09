import React from 'react';
import {
  ArrowLeft,
  Building2,
  FileSpreadsheet,
  Printer,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { normalizeRole } from '../../services/permissionService';
import { User } from '../../types';
import { formatDateTime } from '../../utils/formatters';
import { Badge, getStatusBadgeVariant, RoleBadge, MembershipBadge } from '../../components/common/Badge';
import { exportUsersExcel, printCorporateUserReport } from './userReportUtils';
import { usePt } from '@/components/portal/i18n';

interface UserReportViewProps {
  users: User[];
  filters: { role: string; status: string; search: string };
  onBack: () => void;
}

export const UserReportView: React.FC<UserReportViewProps> = ({ users, filters, onBack }) => {
  const { tx } = usePt();
  const counts = {
    total: users.length,
    admin: users.filter((u) => normalizeRole(u.role) === 'ADMIN').length,
    director: users.filter((u) => normalizeRole(u.role) === 'DIRECTOR').length,
    staff: users.filter((u) => normalizeRole(u.role) === 'STAFF').length,
    customer: users.filter((u) => normalizeRole(u.role) === 'CUSTOMER').length,
    active: users.filter((u) => u.status === 'Active').length,
  };

  return (
    <div className="space-y-6 page-transition">
      {/* Top Action Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-brand-950 via-brand-900 to-brand-700 border-b-[3px] border-brand-500 p-5 sm:p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <button
            onClick={onBack}
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
            title={tx('Back to Users & Roles Master')}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                {tx('Users & Roles PDF / Print Report Preview')}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-emerald-400/40 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                {tx('A4 Landscape Sheet')}
              </span>
            </div>
            <p className="text-xs text-emerald-100/90 mt-0.5">
              {tx('Audited summary of {n} matching account(s) • Filters: Role ({role}) • Status ({status})', { n: counts.total, role: filters.role, status: filters.status })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportUsersExcel(users, 'users_roles_report')}
            className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold shadow-sm inline-flex items-center gap-2 cursor-pointer transition-all"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>{tx('Excel Sheet')}</span>
          </button>

          <button
            onClick={() => printCorporateUserReport(users, filters)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-brand-500 to-[#059669] hover:brightness-105 text-white text-xs font-extrabold shadow-md inline-flex items-center gap-2 cursor-pointer transition-all"
          >
            <Printer className="w-4 h-4" />
            <span>{tx('Print / Save as PDF')}</span>
          </button>
        </div>
      </div>

      {/* Formal Full-Width Corporate Letterhead Document */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 lg:p-10 space-y-6">
        {/* Letterhead */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-2 border-brand-800 pb-5">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-serif text-lg sm:text-xl font-extrabold text-brand-800">
                SRI RAM CITY HOME DEVELOPERS
              </h2>
              <p className="text-xs text-slate-600">
                Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052 • +91 97916 66137
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-600 md:text-right space-y-0.5">
            <div>
              <strong className="text-slate-900">{tx('Report ID:')}</strong> RPT-USR-{new Date().toISOString().slice(0, 10).replace(/-/g, '')}
            </div>
            <div>
              <strong className="text-slate-900">{tx('Generated:')}</strong> {new Date().toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Total Records', val: counts.total, accent: 'border-l-brand-800' },
            { label: 'Admin', val: counts.admin, accent: 'border-l-rose-500' },
            { label: 'Director', val: counts.director, accent: 'border-l-amber-500' },
            { label: 'Staff', val: counts.staff, accent: 'border-l-emerald-500' },
            { label: 'Customer', val: counts.customer, accent: 'border-l-emerald-500' },
            { label: 'Active Status', val: counts.active, accent: 'border-l-emerald-500' },
          ].map((item) => (
            <div
              key={item.label}
              className={`rounded-xl border border-slate-200 border-l-4 ${item.accent} bg-slate-50/70 p-3`}
            >
              <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500">
                {item.label}
              </div>
              <div className="text-xl font-extrabold text-slate-900 mt-0.5">{item.val}</div>
            </div>
          ))}
        </div>

        {/* Printable Table Preview */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gradient-to-r from-brand-50 via-page to-brand-50 border-y-2 border-brand-800/25 text-brand-800 uppercase text-[10.5px] font-extrabold tracking-wider">
                <th className="p-3 text-center w-10 text-brand-800">#</th>
                <th className="p-3 whitespace-nowrap text-brand-800">{tx('User ID')}</th>
                <th className="p-3 text-brand-800">{tx('Full Name & Dept')}</th>
                <th className="p-3 text-brand-800">{tx('Contact')}</th>
                <th className="p-3 whitespace-nowrap text-brand-800">{tx('Role')}</th>
                <th className="p-3 whitespace-nowrap text-brand-800">{tx('Tier')}</th>
                <th className="p-3 whitespace-nowrap text-brand-800">{tx('Status')}</th>
                <th className="p-3 whitespace-nowrap text-brand-800">{tx('Created Date')}</th>
                <th className="p-3 whitespace-nowrap text-brand-800">{tx('Last Login')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.map((u, idx) => (
                <tr key={u.id} className={idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}>
                  <td className="p-3 text-center font-mono text-slate-500">{idx + 1}</td>
                  <td className="p-3 font-mono font-bold text-slate-800 whitespace-nowrap">{u.id}</td>
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{u.name}</div>
                    <div className="text-[11px] text-slate-600">{u.department || 'Operations'}</div>
                  </td>
                  <td className="p-3">
                    <div className="text-slate-800">{u.email}</div>
                    <div className="text-[11px] text-slate-600 font-mono">{u.phone}</div>
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <RoleBadge role={u.role} size="sm" />
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    {u.membershipLevel ? (
                      <MembershipBadge level={u.membershipLevel} size="sm" />
                    ) : (
                      <span className="text-slate-500 font-mono text-[11px]">{tx('Staff / Board')}</span>
                    )}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <Badge variant={getStatusBadgeVariant(u.status)} size="sm">
                      {u.status}
                    </Badge>
                  </td>
                  <td className="p-3 font-mono text-slate-600 whitespace-nowrap">
                    {u.createdDate?.slice(0, 10) || '-'}
                  </td>
                  <td className="p-3 font-mono text-slate-600 whitespace-nowrap">
                    {u.lastLogin === 'Never' ? tx('Never') : formatDateTime(u.lastLogin)}
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-500">
                    <Users className="w-6 h-6 mx-auto mb-2 text-slate-400" />
                    {tx('No records match the active filter criteria.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Governance Footer */}
        <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-brand-800" />
            <span>{tx('Certified System Role Access Directory • Manual Compliance Verification Enabled')}</span>
          </div>
          <div className="font-mono text-[11px] text-slate-500">
            {tx('Authorized Officer Signatory: _______________________')}
          </div>
        </div>
      </div>
    </div>
  );
};
