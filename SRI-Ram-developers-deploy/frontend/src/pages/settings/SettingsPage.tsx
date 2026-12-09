import React, { useState, useEffect } from 'react';
import {
  Settings,
  Building2,
  Coins,
  Network,
  CreditCard,
  ShieldCheck,
  Bell,
  Save,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import {
  PageShell,
  ModuleBanner,
  FormSection,
  Field,
  FieldInput,
  FieldTextarea,
  Button,
  LoadingState,
  usePt,
} from '@/components/portal';
import {
  exportRowsToExcel,
  printCorporateReport,
} from '@/components/enterprise';
import { settingsService } from '@/services/settingsService';
import { auditService } from '@/services/auditService';
import { CompanySettings } from '@/types';
import { useToast } from '@/context/ToastContext';

type SettingsTab = 'company' | 'financial' | 'commission' | 'payments' | 'security' | 'notifications';

const TABS: Array<{
  id: SettingsTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'company', label: 'Company & Registration', icon: Building2 },
  { id: 'financial', label: 'Financial & TDS Rules', icon: Coins },
  { id: 'commission', label: 'Referral Split Policy', icon: Network },
  { id: 'payments', label: 'Settlement & UTR Desk', icon: CreditCard },
  { id: 'security', label: 'Access & 2FA Controls', icon: ShieldCheck },
  { id: 'notifications', label: 'System Alerts & Notices', icon: Bell },
];

export const SettingsPage: React.FC = () => {
  const { pt, tx } = usePt();
  const toast = useToast();
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [activeTab, setActiveTab] = useState<SettingsTab>('company');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    settingsService.getSettings().then(setSettings);
  }, []);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!settings) return;
    setSaving(true);
    await settingsService.updateSettings(settings);
    await auditService.logAction('UPDATE', 'Settings', `Updated system settings (${activeTab} module)`);
    setSaving(false);
    setSavedNotice(true);
    toast.success(tx('System configuration saved'));
    setTimeout(() => setSavedNotice(false), 3000);
  };

  if (!settings) {
    return (
      <PageShell>
        <LoadingState />
      </PageShell>
    );
  }

  const settingRows: Array<Array<string | number>> = [
    ['Company Legal Name', settings.companyName],
    ['Registration / Incorporation No.', settings.registrationNumber],
    ['GSTIN', settings.gstin],
    ['Registered Office', settings.registeredOffice],
    ['Support Helpline Email', settings.contactEmail],
    ['Support Helpline Phone', settings.contactPhone],
    ['Support Hours', settings.supportHours],
    ['Company Share Base Price (INR)', settings.companyShareBasePrice],
    ['Customer Joining Allocation (INR)', settings.customerJoiningFee],
    ['Binary Referral Ratio', settings.binaryReferralRatio],
    ['TDS Deduction Rate (%)', settings.tdsRatePercent],
    ['2FA Enforcement', settings.twoFactorAuthRequired ? 'Enabled' : 'Optional'],
    ['Auto-Approve Payouts Cap (INR)', settings.autoApprovePayoutsUnder],
  ];

  const handlePrint = () => {
    printCorporateReport({
      title: tx('System & Corporate Policy Configuration Sheet'),
      subtitle: tx('Sri Ram City Home Developers — Active Governance Parameters'),
      kpis: [
        { label: tx('Share Unit Price'), value: `₹${settings.companyShareBasePrice.toLocaleString('en-IN')}` },
        { label: tx('Joining Fee'), value: `₹${settings.customerJoiningFee.toLocaleString('en-IN')}` },
        { label: tx('TDS Rate'), value: `${settings.tdsRatePercent}%` },
      ],
      headers: ['Configuration Key', 'Configured Value'],
      rows: settingRows,
    });
  };

  return (
    <PageShell>
      <ModuleBanner
        icon={<Settings className="w-5 h-5" />}
        title={pt('portal.settings.title', 'Corporate System Settings')}
        subtitle={pt('portal.settings.subtitle', 'Manage statutory registration, share pricing, TDS parameters, referral policy notices, and 2FA enforcement.')}
        onExcelExport={() =>
          exportRowsToExcel(['Configuration Key', 'Configured Value'], settingRows, 'SriRamCity_Settings')
        }
        onPrintReport={handlePrint}
        primaryAction={{
          label: saving ? tx('Saving...') : pt('portal.settings.save', 'Save Configuration'),
          icon: <Save className="w-4 h-4" />,
          onClick: () => handleSave(),
        }}
      />

      {savedNotice && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-300 px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          {tx('System settings updated and recorded in the audit trail.')}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-3 space-y-1.5">
          <div className="portal-card p-2 space-y-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                    isActive
                      ? 'bg-brand-800 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-brand-50 hover:text-brand-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tx(tab.label)}</span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSave} className="lg:col-span-9 space-y-6">
          {activeTab === 'company' && (
            <FormSection
              title={tx('Company & Statutory Registration')}
              description={tx('Corporate identity printed across allotment vouchers and executive reports.')}
              icon={<Building2 />}
              columns={2}
            >
              <Field label={tx('Registered Entity Name')}>
                <FieldInput
                  value={settings.companyName}
                  onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                />
              </Field>
              <Field label={tx('Government Registration No.')}>
                <FieldInput
                  value={settings.registrationNumber}
                  onChange={(e) => setSettings({ ...settings, registrationNumber: e.target.value })}
                />
              </Field>
              <Field label={tx('GSTIN Number')}>
                <FieldInput
                  value={settings.gstin}
                  onChange={(e) => setSettings({ ...settings, gstin: e.target.value })}
                />
              </Field>
              <Field label={tx('Support Office Hours')}>
                <FieldInput
                  value={settings.supportHours}
                  onChange={(e) => setSettings({ ...settings, supportHours: e.target.value })}
                />
              </Field>
              <Field label={tx('Official Contact Email')}>
                <FieldInput
                  type="email"
                  value={settings.contactEmail}
                  onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                />
              </Field>
              <Field label={tx('Direct Helpline Phone')}>
                <FieldInput
                  value={settings.contactPhone}
                  onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })}
                />
              </Field>
              <Field label={tx('Headquarters Registered Address')} span={2}>
                <FieldTextarea
                  rows={2}
                  value={settings.registeredOffice}
                  onChange={(e) => setSettings({ ...settings, registeredOffice: e.target.value })}
                />
              </Field>
            </FormSection>
          )}

          {activeTab === 'financial' && (
            <FormSection
              title={tx('Share Units, Joining Capital & TDS')}
              description={tx('Core unit amounts and tax deduction thresholds applied to ledger projections.')}
              icon={<Coins />}
              columns={3}
            >
              <Field label={tx('Company Share Base Price (₹)')}>
                <FieldInput
                  type="number"
                  value={settings.companyShareBasePrice}
                  onChange={(e) =>
                    setSettings({ ...settings, companyShareBasePrice: Number(e.target.value) || 0 })
                  }
                />
              </Field>
              <Field label={tx('Customer Joining Allocation (₹)')}>
                <FieldInput
                  type="number"
                  value={settings.customerJoiningFee}
                  onChange={(e) =>
                    setSettings({ ...settings, customerJoiningFee: Number(e.target.value) || 0 })
                  }
                />
              </Field>
              <Field label={tx('Statutory TDS Rate (%)')}>
                <FieldInput
                  type="number"
                  value={settings.tdsRatePercent}
                  onChange={(e) =>
                    setSettings({ ...settings, tdsRatePercent: Number(e.target.value) || 0 })
                  }
                />
              </Field>
            </FormSection>
          )}

          {activeTab === 'commission' && (
            <FormSection
              title={tx('Referral Matrix & Legal Hold')}
              description={tx('1:2 symmetric referral split configuration and payout governance rules.')}
              icon={<Network />}
              columns={2}
            >
              <div className="md:col-span-2 rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 text-xs text-amber-950">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">{tx('Mandatory Compliance Lock:')}</span> {tx('Automated membership-fee payouts remain disabled pending legal review. Thresholds edited here strictly apply to illustrative projections and voucher previews.')}
                </div>
              </div>
              <Field label={tx('Binary Referral Matrix Ratio')}>
                <FieldInput
                  value={settings.binaryReferralRatio}
                  onChange={(e) => setSettings({ ...settings, binaryReferralRatio: e.target.value })}
                />
              </Field>
              <Field label={tx('Policy Auto-Approve Threshold (₹)')}>
                <FieldInput
                  type="number"
                  value={settings.autoApprovePayoutsUnder}
                  onChange={(e) =>
                    setSettings({ ...settings, autoApprovePayoutsUnder: Number(e.target.value) || 0 })
                  }
                />
              </Field>
            </FormSection>
          )}

          {activeTab === 'payments' && (
            <FormSection
              title={tx('Payment Gateway & UTR Channels')}
              description={tx('Accepted inward payment channels verified by Sri Ram City Accounts Desk.')}
              icon={<CreditCard />}
              columns={2}
            >
              {[
                { title: 'RTGS / NEFT / IMPS', status: 'Active Primary Channel' },
                { title: 'Verified Corporate UPI', status: 'Active Instant Settlement' },
                { title: 'Cheque / Demand Draft', status: 'Active (T+2 Bank Clearance)' },
                { title: 'Cash Counter Limit', status: 'Capped Under ₹10,000 Statutory Rule' },
              ].map((ch) => (
                <div
                  key={ch.title}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{ch.title}</div>
                    <div className="text-slate-600 mt-0.5">{ch.status}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 font-bold text-[10px] border border-emerald-300">
                    {tx('ENABLED')}
                  </span>
                </div>
              ))}
            </FormSection>
          )}

          {activeTab === 'security' && (
            <FormSection
              title={tx('Portal Access & Security Policy')}
              description={tx('Role isolation and multi-factor authentication requirements.')}
              icon={<ShieldCheck />}
              columns={1}
            >
              <label className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {tx('Enforce Two-Factor Authentication (2FA)')}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {tx('Require OTP / hardware token challenge for Admin and Director sessions.')}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.twoFactorAuthRequired}
                  onChange={(e) =>
                    setSettings({ ...settings, twoFactorAuthRequired: e.target.checked })
                  }
                  className="w-5 h-5 rounded border-slate-300 text-brand-800 focus:ring-brand-800"
                />
              </label>
            </FormSection>
          )}

          {activeTab === 'notifications' && (
            <FormSection
              title={tx('Operational Notification Rules')}
              description={tx('Audit & SMS alert dispatch triggers configured for staff desks.')}
              icon={<Bell />}
              columns={1}
            >
              {[
                'New Customer Registration & KYC Queue Alert',
                'Inward UTR Receipt Verification Reminder',
                'Company Share Capital Voucher Approval Receipt',
                'Township Plot Allotment Certificate Confirmation',
              ].map((label) => (
                <div
                  key={label}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                >
                  <span className="font-bold text-slate-800">{label}</span>
                  <span className="px-2.5 py-0.5 rounded bg-brand-50 text-brand-800 font-bold border border-brand-800/20">
                    {tx('Active Dispatch')}
                  </span>
                </div>
              ))}
            </FormSection>
          )}

          <div className="portal-card p-4 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => settingsService.getSettings().then(setSettings)}
            >
              {tx('Revert Unsaved Changes')}
            </Button>
            <Button type="submit" variant="primary" isLoading={saving} leftIcon={<Save className="w-4 h-4" />}>
              {tx('Save Settings')}
            </Button>
          </div>
        </form>
      </div>
    </PageShell>
  );
};
