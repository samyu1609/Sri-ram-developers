import React, { useState } from 'react';
import {
  User,
  ShieldCheck,
  Mail,
  Phone,
  Building,
  KeyRound,
  Save,
  CheckCircle2,
} from 'lucide-react';
import {
  PageShell,
  ModuleBanner,
  FormSection,
  Field,
  FieldInput,
  Button,
  StatusBadge,
  usePt,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '@/components/enterprise';
import { useAuth } from '@/context/AuthContext';
import { ROLE_PERMISSIONS, normalizeRole } from '@/services/permissionService';
import { auditService } from '@/services/auditService';
import { formatDateTime } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';

export const AdminProfilePage: React.FC = () => {
  const { pt, tx } = usePt();
  const toast = useToast();
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || 'Pradeep R. V.');
  const [phone, setPhone] = useState(user?.phone || '+91 97916 66137');
  const [department, setDepartment] = useState(
    user?.department || 'Executive Board & Governance'
  );
  const [saved, setSaved] = useState(false);
  const [reportMode, setReportMode] = useState(false);

  const normalizedRole = normalizeRole(user?.role || 'ADMIN');
  const permissions = ROLE_PERMISSIONS[normalizedRole] || [];

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    updateUser({ name, phone, department });
    await auditService.logAction('UPDATE', 'Users', `Updated own executive profile (${name})`);
    setSaved(true);
    toast.success(tx('Profile updated cleanly'));
    setTimeout(() => setSaved(false), 3000);
  };

  const reportHeaders = [tx('Permission Key'), tx('Category'), tx('Access Level')];
  const reportRows: Array<Array<string | number>> = permissions.map((perm) => [
    perm,
    perm.startsWith('manage_') ? 'Write & Approve' : 'Read / Inspect',
    normalizedRole,
  ]);

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title={tx('Executive Role & Permission Authorization Sheet')}
        subtitle={`Account Profile: ${name} (${user?.id || 'USR-ADM-001'})`}
        reportCode={`PRF-${normalizedRole}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        filtersSummary={`Department: ${department} | Active Permissions: ${permissions.length}`}
        kpis={[
          { label: tx('Account ID'), value: user?.id || 'USR-ADM-001' },
          { label: tx('Assigned Role'), value: normalizedRole },
          { label: tx('Granted Scopes'), value: permissions.length },
        ]}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="SriRamCity_Account_Permissions"
        onBack={() => setReportMode(false)}
      />
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<User className="w-5 h-5" />}
        title={pt('portal.profile.title', 'My Account & Security Profile')}
        subtitle={pt('portal.profile.subtitle', 'Manage your portal display details, department allocation, and role-based capability scopes.')}
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() =>
          exportRowsToExcel(reportHeaders, reportRows, 'SriRamCity_Account_Permissions')
        }
        onPrintReport={() =>
          printCorporateReport({
            title: `Executive Profile & Role Authorization — ${name}`,
            subtitle: `Portal Account: ${user?.email || 'admin@sriramcity.com'} · Role: ${normalizedRole}`,
            kpis: [
              { label: tx('Assigned Role'), value: normalizedRole },
              { label: tx('Active Permissions'), value: permissions.length },
            ],
            headers: reportHeaders,
            rows: reportRows,
          })
        }
        primaryAction={{
          label: pt('portal.profile.save', 'Save Profile'),
          icon: <Save className="w-4 h-4" />,
          onClick: () => handleSave(),
        }}
      />

      {saved && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-300 px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          {tx('Profile updated cleanly in active session storage.')}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 portal-card border-t-4 border-t-brand-800 p-6 text-center space-y-4">
          <div className="w-20 h-20 mx-auto rounded-2xl bg-brand-800 border-2 border-brand-500 text-brand-500 flex items-center justify-center text-2xl font-extrabold font-serif shadow-md">
            {(name || 'PR').slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">{name}</h3>
            <div className="text-xs font-mono font-bold text-brand-800 mt-1">
              {user?.id || 'USR-ADM-001'}
            </div>
            <div className="mt-2.5 flex justify-center">
              <StatusBadge status={normalizedRole} />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 text-left space-y-2.5 text-xs">
            <div className="flex items-center gap-2.5 text-slate-700">
              <Mail className="w-4 h-4 text-brand-800 shrink-0" />
              <span className="font-medium truncate">{user?.email || 'admin@sriramcity.com'}</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-700">
              <Phone className="w-4 h-4 text-brand-800 shrink-0" />
              <span className="font-medium">{phone}</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-700">
              <Building className="w-4 h-4 text-brand-800 shrink-0" />
              <span className="font-medium">{department}</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-700">
              <KeyRound className="w-4 h-4 text-brand-800 shrink-0" />
              <span className="font-medium">
                {tx('Last Login:')} {user?.lastLogin ? formatDateTime(user.lastLogin) : tx('Active Session')}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <form onSubmit={handleSave}>
            <FormSection title={tx('Editable Corporate Details')} icon={<User />} columns={2}>
              <Field label={tx('Full Legal / Display Name')}>
                <FieldInput value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label={tx('Direct Contact Number')}>
                <FieldInput value={phone} onChange={(e) => setPhone(e.target.value)} />
              </Field>
              <Field label={tx('Department / Board Assignment')} span={2}>
                <FieldInput value={department} onChange={(e) => setDepartment(e.target.value)} />
              </Field>
              <div className="md:col-span-2 flex justify-end pt-2">
                <Button type="submit" variant="primary" leftIcon={<Save className="w-4 h-4" />}>
                  {tx('Update Profile')}
                </Button>
              </div>
            </FormSection>
          </form>

          <FormSection
            title={`Assigned Role Permission Scopes (${permissions.length})`}
            icon={<ShieldCheck />}
            columns={3}
          >
            {permissions.map((perm) => (
              <div
                key={perm}
                className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-800 flex items-center justify-between gap-2"
              >
                <span className="truncate">{perm}</span>
                <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
              </div>
            ))}
          </FormSection>
        </div>
      </div>
    </PageShell>
  );
};
