import React, { useState } from 'react';
import {
  Users,
  Plus,
  Mail,
  Phone,
  Briefcase,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { authApi, employeesApi } from '@/services/api';
import { ModuleBanner } from '@/components/enterprise';
import { ErpSessionNotice } from '@/components/erp/ErpSessionNotice';
import { useErpLang } from '@/utils/erpI18n';
import { usePt } from '@/components/portal/i18n';
import { getAccessToken } from '../../services/session';

export const EmployeeManagement: React.FC = () => {
  const { tx } = usePt();
  const { L } = useErpLang();
  const queryClient = useQueryClient();
  const hasToken = Boolean(getAccessToken());

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    user_id: '',
    employee_id_code: `SRC-EMP-${String(Date.now()).slice(-4)}`,
    department: 'Sales & Marketing',
    designation: 'Sales Executive',
    joining_date: new Date().toISOString().split('T')[0],
    assigned_territory: 'Perundurai & Erode Region',
    emergency_contact: '',
  });
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data: employeeData, isLoading } = useQuery({
    queryKey: ['employeesList'],
    queryFn: employeesApi.listEmployees,
    enabled: hasToken,
    retry: 0,
  });

  const { data: usersRes } = useQuery({
    queryKey: ['employeeEligibleUsers'],
    queryFn: () => authApi.listUsers({ limit: 100 }),
    enabled: hasToken,
    retry: 0,
  });

  const employees: any[] = employeeData?.data || [];
  const usersList: any[] = usersRes?.data || [];
  const userById = new Map(usersList.map((u) => [u.id, u]));

  const createMutation = useMutation({
    mutationFn: employeesApi.registerEmployee,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeesList'] });
      setMsg({ type: 'success', text: 'Employee successfully registered in enterprise directory.' });
      setIsModalOpen(false);
      setFormData({
        user_id: '',
        employee_id_code: `SRC-EMP-${String(Date.now()).slice(-4)}`,
        department: 'Sales & Marketing',
        designation: 'Sales Executive',
        joining_date: new Date().toISOString().split('T')[0],
        assigned_territory: 'Perundurai & Erode Region',
        emergency_contact: '',
      });
    },
    onError: (err: any) => {
      setMsg({ type: 'error', text: err?.message || 'Failed to register employee' });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.user_id) {
      setMsg({ type: 'error', text: 'Please select a portal user account to link this employee.' });
      return;
    }
    createMutation.mutate(formData);
  };

  return (
    <div className="space-y-6 page-transition">
      <ErpSessionNotice />

      <ModuleBanner
        icon={<Briefcase className="w-6 h-6" />}
        title={L('Employee & Staff Governance', 'ஊழியர் & பணியாளர் நிர்வாகம்')}
        subtitle={L(
          'Enterprise workforce directory, department role assignments, and Perundurai territory allocations.',
          'பெருந்துறை அலுவலக மற்றும் கள ஊழியர்களின் துறை, பதவி மற்றும் பகுதி ஒதுக்கீடு.'
        )}
        primaryAction={{
          label: L('Register Employee', 'ஊழியர் சேர்க்கை'),
          icon: <Plus className="w-4 h-4" />,
          onClick: () => setIsModalOpen(true),
        }}
      />

      {msg && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 text-xs font-semibold ${
            msg.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {msg.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h3 className="font-serif text-base font-bold text-slate-950 flex items-center gap-2">
            <Users className="w-4 h-4 text-[#065f46]" />
            <span>{L('Registered Staff Directory', 'பதிவு செய்யப்பட்ட பணியாளர்கள்')} ({employees.length})</span>
          </h3>
          <span className="text-xs text-slate-500 font-medium">{tx('Headquarters: Perundurai, Erode')}</span>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-xs text-slate-500">{tx('Loading employee directory...')}</div>
        ) : employees.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {tx('No employee records linked yet. Create a user account first, then click Register Employee above.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-5">{tx('Emp Code')}</th>
                  <th className="py-3.5 px-5">{tx('Employee & Account')}</th>
                  <th className="py-3.5 px-5">{tx('Department')}</th>
                  <th className="py-3.5 px-5">{tx('Designation & Territory')}</th>
                  <th className="py-3.5 px-5">{tx('Joining Date')}</th>
                  <th className="py-3.5 px-5">{tx('Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((emp: any) => {
                  const u = userById.get(emp.user_id);
                  return (
                    <tr key={emp.id} className="hover:bg-emerald-50/35">
                      <td className="py-3.5 px-5 font-mono font-bold text-[#065f46]">
                        {emp.employee_id_code || emp.employee_code}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="font-bold text-slate-950">{u?.full_name || 'Staff Member'}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2">
                          {u?.email && <span className="inline-flex items-center gap-1"><Mail className="w-3 h-3" /> {u.email}</span>}
                          {u?.phone && <span className="inline-flex items-center gap-1 font-mono"><Phone className="w-3 h-3" /> {u.phone}</span>}
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 text-[#065f46] border border-emerald-200">
                          {emp.department}
                        </span>
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-slate-900">{emp.designation}</div>
                        <div className="text-[11px] text-slate-500">{emp.assigned_territory}</div>
                      </td>
                      <td className="py-3.5 px-5 font-mono text-slate-600">{emp.joining_date}</td>
                      <td className="py-3.5 px-5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" /> {emp.is_active ? tx('Active') : tx('Inactive')}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="font-serif text-base font-bold text-slate-950 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-[#065f46]" />
                <span>{tx('Register Staff Employee')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-lg cursor-pointer"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs font-medium">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{tx('Select User Account *')}</label>
                <select
                  required
                  value={formData.user_id}
                  onChange={(e) => setFormData({ ...formData, user_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                >
                  <option value="">{tx('-- Choose Registered User --')}</option>
                  {usersList.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tx('Employee Code *')}</label>
                  <input
                    required
                    type="text"
                    value={formData.employee_id_code}
                    onChange={(e) => setFormData({ ...formData, employee_id_code: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tx('Department')}</label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  >
                    <option value="Sales & Marketing">{tx('Sales & Marketing')}</option>
                    <option value="Accounts">{tx('Accounts')}</option>
                    <option value="Civil & Soil Lab">{tx('Civil & Soil Lab')}</option>
                    <option value="Legal & Registration">{tx('Legal & Registration')}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tx('Designation')}</label>
                  <input
                    required
                    type="text"
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tx('Joining Date')}</label>
                  <input
                    required
                    type="date"
                    value={formData.joining_date}
                    onChange={(e) => setFormData({ ...formData, joining_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{tx('Assigned Territory')}</label>
                <input
                  type="text"
                  value={formData.assigned_territory}
                  onChange={(e) => setFormData({ ...formData, assigned_territory: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold cursor-pointer"
                >
                  {tx('Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2 rounded-xl bg-[#065f46] text-white font-bold cursor-pointer"
                >
                  {createMutation.isPending ? tx('Saving...') : tx('Save Employee')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
