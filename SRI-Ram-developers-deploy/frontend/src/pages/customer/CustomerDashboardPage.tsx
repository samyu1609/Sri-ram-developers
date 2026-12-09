import React, { useState, useEffect } from 'react';
import { formatINR, formatDate } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { customerService } from '../../services/customerService';
import { investmentService } from '../../services/investmentService';
import { commissionService } from '../../services/commissionService';
import { landService } from '../../services/landService';
import { Customer, Investment, CommissionRecord, LandRecord } from '../../types';
import {
  ModuleBanner,
  KpiGrid,
  KpiItem,
  StatusBadge,
  LoadingState,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '../../components/enterprise';
import {
  TrendingUp,
  DollarSign,
  Users,
  Map,
  User,
  LayoutDashboard,
} from 'lucide-react';

interface CustomerDashboardPageProps {
  onNavigate: (module: string) => void;
}

export const CustomerDashboardPage: React.FC<CustomerDashboardPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [lands, setLands] = useState<LandRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [reportMode, setReportMode] = useState(false);

  useEffect(() => {
    const loadCustomerData = async () => {
      setLoading(true);
      const allCustomers = await customerService.getAllCustomers();
      let matched = allCustomers.find((c) => c.id === user?.customerId);
      if (!matched && user?.email) {
        matched = allCustomers.find((c) => c.email.toLowerCase() === user.email.toLowerCase());
      }
      if (!matched) {
        matched = allCustomers.find((c) => c.id === 'SRC-MEM-1004') || allCustomers[0];
      }
      setCustomer(matched);

      if (matched) {
        const [invs, comms, lnds] = await Promise.all([
          investmentService.getAllInvestments(),
          commissionService.getAllCommissions(),
          landService.getAllLandRecords(),
        ]);

        setInvestments(invs.filter((i: Investment) => i.customerId === matched!.id));
        setCommissions(comms.filter((c: CommissionRecord) => c.customerId === matched!.id));
        setLands(lnds.filter((l: LandRecord) => l.customerId === matched!.id));
      }
      setLoading(false);
    };

    loadCustomerData();
  }, [user]);

  if (loading || !customer) {
    return <LoadingState />;
  }

  const totalDirectReferrals = customer.leftLegMembers + customer.rightLegMembers;

  const kpiItems: KpiItem[] = [
    {
      id: 'inv',
      label: 'My Total Investment',
      value: formatINR(customer.totalInvestment),
      sub: `${investments.length} Active Share & Plot Records`,
      icon: TrendingUp,
      accent: 'brand',
      onClick: () => onNavigate('investment'),
    },
    {
      id: 'com',
      label: 'Sample Commission Total',
      value: formatINR(customer.totalCommission),
      sub: 'Illustrative ledger sum',
      icon: DollarSign,
      borderL: 'border-l-brand-800',
      iconWrap: 'bg-emerald-50 text-brand-800',
      onClick: () => onNavigate('commission'),
    },
    {
      id: 'net',
      label: 'My Binary Downlines',
      value: `${totalDirectReferrals} Members`,
      sub: `Left: ${customer.leftLegMembers} | Right: ${customer.rightLegMembers}`,
      icon: Users,
      accent: 'teal',
      onClick: () => onNavigate('team'),
    },
    {
      id: 'land',
      label: 'Allocated Real Estate',
      value: `${customer.allocatedPlotsCount} Plot(s)`,
      sub: lands.length > 0 ? lands[0].layoutName : 'Eligible on progression',
      icon: Map,
      accent: 'slate',
      onClick: () => onNavigate('land'),
    },
  ];

  const reportHeaders = ['Category', 'Voucher / ID', 'Details', 'Date', 'Amount (INR)', 'Status'];
  const reportRows: Array<Array<string | number>> = [
    ...investments.map((i): Array<string | number> => [
      'Investment',
      i.id,
      `${i.investmentType} (${i.paymentMode})`,
      formatDate(i.date) || '—',
      i.amount ?? 0,
      i.paymentStatus || 'Pending',
    ]),
    ...commissions.map((c): Array<string | number> => [
      'Commission',
      c.id,
      c.type || '—',
      formatDate(c.date) || '—',
      c.netPayable ?? 0,
      c.status || 'Pending',
    ]),
    ...lands.map((l): Array<string | number> => [
      'Land',
      l.id,
      `${l.layoutName} – Plot #${l.plotNo}`,
      '—',
      l.marketValuation ?? 0,
      l.allocationStatus || 'Pending',
    ]),
  ];

  const handlePrint = () => {
    printCorporateReport({
      title: `Member Portfolio Overview – ${customer.name}`,
      subtitle: `Member ID: ${customer.id}`,
      headers: reportHeaders,
      rows: reportRows,
    });
  };

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title={`Member Investment Portfolio – ${customer.name}`}
        subtitle="Sri Ram City Home Developers – Complete Asset & Earnings Summary"
        reportCode={`MEM-DASH-${customer.id}`}
        filtersSummary={`Member: ${customer.id} | Investments: ${investments.length} | Commissions: ${commissions.length} | Plots: ${lands.length}`}
        kpis={kpiItems.map((k) => ({ label: k.label, value: String(k.value) }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix={`SriRamCity_${customer.id}_Dashboard`}
        onBack={() => setReportMode(false)}
      />
    );
  }

  return (
    <div className="space-y-6 page-transition">
      <ModuleBanner
        icon={<LayoutDashboard className="w-6 h-6" />}
        title={`Welcome back, ${customer.name}`}
        subtitle="Your investment portfolio, binary network, and real-estate asset overview."
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => exportRowsToExcel(reportHeaders, reportRows, `SriRamCity_${customer.id}_Dashboard`)}
        onPrintReport={handlePrint}
      />

      <KpiGrid items={kpiItems} />

      {/* Member info card */}
      <div className="bg-white rounded-xl border border-slate-200 border-l-4 border-l-brand-500 shadow-sm p-5 flex flex-wrap items-center gap-6">
        <div className="w-14 h-14 rounded-2xl bg-brand-800 border-2 border-brand-500 text-brand-500 flex items-center justify-center text-xl font-extrabold font-serif shadow-md">
          {customer.name.slice(0, 2).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[10px] font-mono font-extrabold text-brand-800 uppercase tracking-wider">{customer.id}</div>
          <div className="text-base font-bold text-slate-900 mt-0.5">{customer.name}</div>
          <div className="text-xs text-slate-500 mt-0.5">{customer.email} · {customer.phone}</div>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={customer.status} />
        </div>
      </div>

      {/* Recent investments */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 px-5 pt-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Recent Investments</h3>
            <p className="text-xs text-slate-600">Share & plot investment ledger</p>
          </div>
          <button
            onClick={() => onNavigate('investment')}
            className="text-xs font-semibold text-brand-800 hover:text-brand-900 border border-brand-200 hover:border-brand-400 px-3 py-1 rounded-lg transition-colors"
          >
            View All
          </button>
        </div>

        <div className="overflow-x-auto px-5 pb-5">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gradient-to-r from-brand-50 via-page to-brand-50 border-y-2 border-brand-800/20 text-brand-800 uppercase text-[10px] font-extrabold tracking-wider">
                <th className="py-2.5 px-3">ID</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {investments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-500">No investment records found.</td>
                </tr>
              ) : (
                investments.slice(0, 5).map((inv) => (
                  <tr key={inv.id} className="hover:bg-brand-50/60">
                    <td className="py-2.5 px-3 font-mono font-bold text-brand-800">{inv.id}</td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{inv.investmentType}</td>
                    <td className="py-2.5 px-3 text-slate-600">{formatDate(inv.date)}</td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-brand-800">{formatINR(inv.amount)}</td>
                    <td className="py-2.5 px-3 text-right">
                      <StatusBadge status={inv.paymentStatus} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent commissions */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 px-5 pt-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Sample Commission Entries</h3>
            <p className="text-xs text-slate-600">Sample reference entries (payouts paused pending legal review)</p>
          </div>
          <button
            onClick={() => onNavigate('commission')}
            className="text-xs font-semibold text-brand-800 hover:text-brand-900 border border-brand-200 hover:border-brand-400 px-3 py-1 rounded-lg transition-colors"
          >
            All Earnings
          </button>
        </div>

        <div className="overflow-x-auto px-5 pb-5">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gradient-to-r from-brand-50 via-page to-brand-50 border-y-2 border-brand-800/20 text-brand-800 uppercase text-[10px] font-extrabold tracking-wider">
                <th className="py-2.5 px-3">Record ID</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3 text-right">Net Payable</th>
                <th className="py-2.5 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {commissions.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-6 text-center text-slate-500">No commission entries recorded.</td>
                </tr>
              ) : (
                commissions.map((c) => (
                  <tr key={c.id} className="hover:bg-brand-50/60">
                    <td className="py-2.5 px-3 font-mono font-bold text-brand-800">
                      <div>{c.id}</div>
                      <div className="text-[10px] font-normal text-slate-500">{formatDate(c.date)}</div>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{c.type}</td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-brand-800">{formatINR(c.netPayable)}</td>
                    <td className="py-2.5 px-3 text-right">
                      <StatusBadge status={c.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {lands.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 border-l-4 border-l-brand-500 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <span className="text-[10px] font-mono font-extrabold text-brand-800 uppercase tracking-wider">
                Real Estate Asset Guarantee
              </span>
              <h3 className="text-base font-bold text-slate-900 mt-0.5">
                My Allocated Plot: {lands[0].layoutName} – Plot #{lands[0].plotNo}
              </h3>
            </div>
            <StatusBadge status={lands[0].allocationStatus} />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-slate-500 font-bold uppercase text-[10px] block">Area (Sq. Ft.)</span>
              <span className="text-slate-900 font-extrabold mt-0.5 block">{lands[0].landAreaSqFt} Sq. Ft.</span>
            </div>
            <div>
              <span className="text-slate-500 font-bold uppercase text-[10px] block">Survey Number</span>
              <span className="text-slate-900 font-mono font-bold mt-0.5 block">{lands[0].surveyNumber}</span>
            </div>
            <div>
              <span className="text-slate-500 font-bold uppercase text-[10px] block">Market Valuation</span>
              <span className="text-brand-800 font-extrabold mt-0.5 block">{formatINR(lands[0].marketValuation)}</span>
            </div>
            <div>
              <span className="text-slate-500 font-bold uppercase text-[10px] block">Township Location</span>
              <span className="text-slate-900 font-semibold mt-0.5 block">{lands[0].location}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
