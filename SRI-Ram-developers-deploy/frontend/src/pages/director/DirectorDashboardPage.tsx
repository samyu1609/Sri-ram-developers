import React, { useState, useEffect } from 'react';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { AreaChart, AreaChartPoint } from '../../components/charts/AreaChart';
import { BarChart, BarChartPoint } from '../../components/charts/BarChart';
import { DonutChart, ReferralLevelDistributionItem } from '../../components/charts/DonutChart';
import { Sparkline } from '../../components/charts/Sparkline';
import { calculateReferralCommission } from '../../services/referralCommission';
import {
  Users,
  UserCheck,
  TrendingUp,
  DollarSign,
  Activity,
  ArrowUpRight,
  GitFork,
  FileBarChart,
  Briefcase,
} from 'lucide-react';
import { customerService } from '../../services/customerService';
import { Customer } from '../../types';
import {
  ModuleBanner,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '../../components/enterprise';
import { formatDate, formatINR } from '../../utils/formatters';
import { BRAND } from '@/config/theme';

interface DirectorDashboardPageProps {
  onNavigate: (module: string, itemId?: string) => void;
}

export const DirectorDashboardPage: React.FC<DirectorDashboardPageProps> = ({ onNavigate }) => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [reportMode, setReportMode] = useState(false);

  useEffect(() => {
    customerService.getAllCustomers().then((data) => setCustomers(data));
  }, []);

  const kpiData = [
    {
      title: 'Total Customers',
      value: '12,480',
      label: 'Registered Network',
      change: '+12.4%',
      icon: Users,
      color: BRAND[600],
      borderL: 'border-l-brand-800',
      sparkline: [10200, 10500, 10890, 11200, 11800, 12100, 12480],
    },
    {
      title: 'Active Members',
      value: '10,842',
      label: 'Active & Verified',
      change: '+8.1%',
      icon: UserCheck,
      color: BRAND[800],
      borderL: 'border-l-emerald-600',
      sparkline: [8900, 9200, 9500, 9850, 10200, 10500, 10842],
    },
    {
      title: 'Total Investments',
      value: '₹4.82 Cr',
      label: 'Equity & Share Capital',
      change: '+15.2%',
      icon: TrendingUp,
      color: BRAND[600],
      borderL: 'border-l-brand-500',
      sparkline: [3.2, 3.5, 3.8, 4.1, 4.3, 4.6, 4.82],
    },
    {
      title: 'Commission Pool',
      value: '₹78.45 L',
      label: 'Sample Ledger Sum',
      change: '+6.8%',
      icon: DollarSign,
      color: '#d97706',
      borderL: 'border-l-amber-600',
      sparkline: [62, 65, 68, 71, 74, 76, 78.45],
    },
  ];

  const areaChartPoints: AreaChartPoint[] = [
    { label: 'Jan', investments: 2500000, commission: 380000, earnings: 1250000 },
    { label: 'Feb', investments: 3100000, commission: 490000, earnings: 1550000 },
    { label: 'Mar', investments: 4200000, commission: 680000, earnings: 2100000 },
    { label: 'Apr', investments: 3800000, commission: 590000, earnings: 1900000 },
    { label: 'May', investments: 5400000, commission: 840000, earnings: 2700000 },
    { label: 'Jun', investments: 4900000, commission: 760000, earnings: 2450000 },
    { label: 'Jul', investments: 6200000, commission: 980000, earnings: 3100000 },
    { label: 'Aug', investments: 7100000, commission: 1120000, earnings: 3550000 },
    { label: 'Sep', investments: 6800000, commission: 1050000, earnings: 3400000 },
    { label: 'Oct', investments: 7900000, commission: 1240000, earnings: 3950000 },
    { label: 'Nov', investments: 8800000, commission: 1390000, earnings: 4400000 },
    { label: 'Dec', investments: 9600000, commission: 1520000, earnings: 4800000 },
  ];

  const barChartPoints: BarChartPoint[] = [
    { label: 'Jan', value: 420 },
    { label: 'Feb', value: 580 },
    { label: 'Mar', value: 850 },
    { label: 'Apr', value: 710 },
    { label: 'May', value: 1120 },
    { label: 'Jun', value: 980 },
    { label: 'Jul', value: 1340 },
    { label: 'Aug', value: 1590 },
    { label: 'Sep', value: 1420 },
    { label: 'Oct', value: 1780 },
    { label: 'Nov', value: 1940 },
    { label: 'Dec', value: 2150 },
  ];

  const commissionProjection = calculateReferralCommission();
  const referralColors = [BRAND[800], BRAND[500], BRAND[400], BRAND[700], BRAND[300], BRAND[600], BRAND[200]];
  const levelDistribution: ReferralLevelDistributionItem[] = commissionProjection.levels.map(
    (row, index) => ({
      label: `Level ${row.level}`,
      count: row.memberCount,
      percentage: Number(((row.memberCount / commissionProjection.totalMembers) * 100).toFixed(1)),
      amount: row.grossCommission,
      color: referralColors[index],
    })
  );

  const reportHeaders = ['Member ID', 'Name', 'Membership Tier', 'Investment (INR)', 'Status', 'Joined'];
  const reportRows: Array<Array<string | number>> = customers.map((c) => [
    c.id,
    c.name,
    c.membershipLevel,
    formatINR(c.totalInvestment),
    c.status,
    formatDate(c.joinedDate),
  ]);

  const handlePrint = () => {
    printCorporateReport({
      title: 'Director Executive Portfolio Briefing',
      subtitle: 'Board Monitoring Snapshot — Share Capital & Member Acquisition',
      kpis: kpiData.map((k) => ({ label: k.title, value: k.value })),
      headers: reportHeaders,
      rows: reportRows,
    });
  };

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title="Director Executive Portfolio Summary"
        subtitle="Sri Ram City Home Developers — Strategic Capital & Member Network Statement"
        reportCode={`DIR-BRD-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        filtersSummary={`Active Board Briefing | Members Sampled: ${customers.length}`}
        kpis={kpiData.map((k) => ({ label: k.title, value: k.value }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="SriRamCity_Director_Briefing"
        onBack={() => setReportMode(false)}
      />
    );
  }

  return (
    <div className="space-y-6 page-transition">
      <ModuleBanner
        icon={<Briefcase className="w-6 h-6" />}
        title="Director Business Monitoring Console"
        subtitle="Executive Board strategic oversight across company share capital, binary network expansion, and land bank reserves."
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => exportRowsToExcel(reportHeaders, reportRows, 'SriRamCity_Director_Briefing')}
        onPrintReport={handlePrint}
        primaryAction={{
          label: 'Binary Network Matrix',
          icon: <GitFork className="w-4 h-4" />,
          onClick: () => onNavigate('team'),
        }}
        extraActions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNavigate('reports')}
            leftIcon={<FileBarChart className="w-4 h-4" />}
          >
            Executive Reports
          </Button>
        }
      />

      {/* 4 Key Business Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiData.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div
              key={idx}
              className={`bg-white rounded-xl border border-slate-200 border-l-4 ${kpi.borderL} shadow-xs p-4 hover:shadow-md transition-all`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600 font-bold uppercase tracking-wider">
                  {kpi.title}
                </span>
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center border"
                  style={{
                    backgroundColor: `${kpi.color}14`,
                    borderColor: `${kpi.color}30`,
                    color: kpi.color,
                  }}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <div className="mt-3 flex items-baseline justify-between">
                <div>
                  <div className="text-2xl font-extrabold text-slate-900 font-display tracking-tight">
                    {kpi.value}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">{kpi.label}</div>
                </div>

                <div className="w-20">
                  <Sparkline data={kpi.sparkline} color={kpi.color} height={28} />
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="text-emerald-800 font-bold flex items-center gap-0.5">
                  <ArrowUpRight className="w-3 h-3" />
                  {kpi.change}
                </span>
                <span className="text-slate-500">vs. prior month</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8">
          <Card variant="default" className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 font-display">
                  Capital Flow &amp; Commission Distribution (₹)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Monthly trajectory of gross subscriptions vs. illustrative commissions
                </p>
              </div>
            </div>
            <AreaChart data={areaChartPoints} height={260} />
          </Card>
        </div>

        <div className="lg:col-span-4">
          <Card variant="default" className="space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900 font-display">
                Referral Commission by Level
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Full-tree model at ₹10,000 per joining member
              </p>
            </div>
            <DonutChart data={levelDistribution} size={210} />
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6">
          <BarChart
            title="Member Acquisition Velocity"
            subtitle="New customer on-boardings per calendar month (CY 2026)"
            data={barChartPoints}
          />
        </div>

        <div className="lg:col-span-6">
          <Card variant="default" className="h-full">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-slate-900 font-display">
                  Recent Strategic Activities
                </h3>
                <p className="text-xs text-slate-600">Key transactions and acquisitions logged today</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate('investments')}
                className="text-xs font-bold"
              >
                View All
              </Button>
            </div>

            <div className="space-y-3">
              {[
                {
                  title: '₹50,000 Share Capital Subscribed',
                  desc: 'G. Karthikeyan enrolled under V. Sivakumar',
                  time: '15m ago',
                  tag: 'Investment',
                },
                {
                  title: 'Plot Allocation Finalized',
                  desc: 'Plot B-12 in Sri Ram Enclave assigned to K. Balasubramanian',
                  time: '1h ago',
                  tag: 'Land',
                },
                {
                  title: 'Sample Commission Logged',
                  desc: '₹46,500 sample ledger calculation recorded for review',
                  time: '3h ago',
                  tag: 'Ledger',
                },
                {
                  title: 'Referral Activity Recorded',
                  desc: 'A member account was created.',
                  time: '5h ago',
                  tag: 'Referral',
                },
              ].map((act, i) => (
                <div
                  key={i}
                  className="p-3 rounded-xl bg-slate-50/70 border border-slate-200 flex items-center justify-between gap-3 hover:bg-brand-50/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-brand-50 border border-brand-800/20 text-brand-800 flex items-center justify-center shrink-0">
                      <Activity className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{act.title}</div>
                      <div className="text-[11px] text-slate-600 mt-0.5 truncate">{act.desc}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge variant="gold" size="sm">
                      {act.tag}
                    </Badge>
                    <div className="text-[10px] text-slate-500 mt-1">{act.time}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
