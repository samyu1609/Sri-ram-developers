import React, { useState, useEffect } from 'react';
import { Badge, getStatusBadgeVariant } from '../../components/common/Badge';
import { formatINR } from '../../utils/formatters';
import {
  UserCheck,
  CreditCard,
  Clock,
  Eye,
  FileCheck,
  TrendingUp,
  Briefcase,
} from 'lucide-react';
import { customerService } from '../../services/customerService';
import { paymentService } from '../../services/paymentService';
import { investmentService } from '../../services/investmentService';
import { Customer, PaymentRecord, Investment } from '../../types';
import {
  ModuleBanner,
  KpiGrid,
  KpiItem,
  StatusBadge,
  Button,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '../../components/enterprise';

interface StaffDashboardPageProps {
  onNavigate: (module: string, itemId?: string) => void;
}

export const StaffDashboardPage: React.FC<StaffDashboardPageProps> = ({ onNavigate }) => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [reportMode, setReportMode] = useState(false);

  useEffect(() => {
    customerService.getAllCustomers().then((data) => setCustomers(data));
    paymentService.getAllPayments().then((data) => setPayments(data));
    investmentService.getAllInvestments().then((data) => setInvestments(data));
  }, []);

  const pendingPayments = payments.filter((p) => p.status === 'Pending');
  const pendingCustomers = customers.filter((c) => c.status === 'Pending');
  const pendingInvestments = investments.filter((i) => i.paymentStatus === 'Pending');

  const kpiItems: KpiItem[] = [
    {
      id: 'pending-kyc',
      label: 'Pending Verifications',
      value: `${pendingCustomers.length} Members`,
      sub: 'Aadhaar & PAN check',
      icon: Clock,
      borderL: 'border-l-brand-500',
      iconWrap: 'bg-amber-50 text-brand-500',
      onClick: () => onNavigate('verification'),
    },
    {
      id: 'pending-payments',
      label: 'Pending Inward Slips',
      value: `${pendingPayments.length} Slips`,
      sub: 'UTR confirmation needed',
      icon: CreditCard,
      borderL: 'border-l-rose-600',
      iconWrap: 'bg-rose-50 text-rose-700',
      onClick: () => onNavigate('payments'),
    },
    {
      id: 'registrations',
      label: "Today's Enrollments",
      value: '18 Members',
      sub: '+4 in last 2 hours',
      icon: UserCheck,
      borderL: 'border-l-brand-800',
      iconWrap: 'bg-emerald-50 text-brand-800',
      onClick: () => onNavigate('customers'),
    },
    {
      id: 'pending-inv',
      label: 'Pending Investments',
      value: `${pendingInvestments.length} Vouchers`,
      sub: 'Awaiting executive sign-off',
      icon: TrendingUp,
      borderL: 'border-l-emerald-600',
      iconWrap: 'bg-emerald-50 text-emerald-700',
      onClick: () => onNavigate('investments'),
    },
  ];

  const reportHeaders = ['Queue Type', 'Member ID', 'Member Name', 'Reference / Phone', 'Status'];
  const reportRows: Array<Array<string | number>> = [
    ...customers.slice(0, 6).map((c) => ['KYC Verification', c.id, c.name, c.phone, c.status]),
    ...payments.slice(0, 6).map((p) => ['Inward UTR', p.customerId, p.customerName, p.referenceNo, p.status]),
  ];

  const handlePrint = () => {
    printCorporateReport({
      title: 'Front-Office Staff Operations & Verification Queue',
      subtitle: 'Pending KYC Checks & Inward UTR Bank Confirmations',
      kpis: kpiItems.map((k) => ({ label: k.label, value: k.value })),
      headers: reportHeaders,
      rows: reportRows,
    });
  };

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title="Staff Front-Office Operations Queue Report"
        subtitle="Member Verification Checklist & Inward Payment Verification Summary"
        reportCode={`STF-OPS-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        filtersSummary={`Pending KYC: ${pendingCustomers.length} | Pending UTR: ${pendingPayments.length}`}
        kpis={kpiItems.map((k) => ({ label: k.label, value: k.value }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="SriRamCity_Staff_Operations"
        onBack={() => setReportMode(false)}
      />
    );
  }

  return (
    <div className="space-y-6 page-transition">
      <ModuleBanner
        icon={<Briefcase className="w-6 h-6" />}
        title="Staff Operations Portal"
        subtitle="Execute daily member KYC checks, reconcile inward UTR payment slips, and log member investments."
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => exportRowsToExcel(reportHeaders, reportRows, 'SriRamCity_Staff_Operations')}
        onPrintReport={handlePrint}
        primaryAction={{
          label: 'Process Payments',
          icon: <CreditCard className="w-4 h-4" />,
          onClick: () => onNavigate('payments'),
        }}
        extraActions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNavigate('customers')}
            leftIcon={<UserCheck className="w-4 h-4" />}
          >
            Verify Members
          </Button>
        }
      />

      <KpiGrid items={kpiItems} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Verification Queue Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-brand-800" />
                Member KYC Verification Queue
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Registered members queued for identity confirmation
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => onNavigate('customers')}>
              Open Directory
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-brand-50 via-page to-brand-50 border-y-2 border-brand-800/20 text-brand-800 uppercase text-[11px] font-extrabold tracking-wider">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-3">ID &amp; Phone</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {customers.slice(0, 5).map((c, idx) => (
                  <tr
                    key={c.id}
                    className={idx % 2 === 1 ? 'bg-slate-50/70 hover:bg-brand-50/60' : 'hover:bg-brand-50/60'}
                  >
                    <td className="py-3 px-4 font-bold text-slate-900">{c.name}</td>
                    <td className="py-3 px-3">
                      <div className="font-mono text-brand-800 font-semibold">{c.id}</div>
                      <div className="text-[11px] text-slate-500">{c.phone}</div>
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant={getStatusBadgeVariant(c.status)} size="sm">
                        {c.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onNavigate('customers', c.id)}
                        leftIcon={<Eye className="w-3.5 h-3.5" />}
                      >
                        Verify
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Inward Payments Queue Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-brand-800" />
                Inward Transactions Awaiting UTR Check
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Validate bank credit slips against member subscriptions
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => onNavigate('payments')}>
              All Payments
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-brand-50 via-page to-brand-50 border-y-2 border-brand-800/20 text-brand-800 uppercase text-[11px] font-extrabold tracking-wider">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-3">Mode &amp; Ref</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {payments.slice(0, 5).map((p, idx) => (
                  <tr
                    key={p.id}
                    className={idx % 2 === 1 ? 'bg-slate-50/70 hover:bg-brand-50/60' : 'hover:bg-brand-50/60'}
                  >
                    <td className="py-3 px-4 font-bold text-slate-900">{p.customerName}</td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-700">{p.mode}</div>
                      <div className="font-mono text-[11px] text-slate-500">{p.referenceNo}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-extrabold text-brand-800">
                      {formatINR(p.amount)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Badge variant={getStatusBadgeVariant(p.status)} size="sm">
                        {p.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
