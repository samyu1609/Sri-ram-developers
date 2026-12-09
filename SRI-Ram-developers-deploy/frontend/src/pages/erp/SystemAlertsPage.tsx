import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CalendarCheck,
  CreditCard,
  FlaskConical,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Badge, getStatusBadgeVariant } from '@/components/common/Badge';
import { ModuleBanner, KpiGrid, KpiItem, Button } from '@/components/portal';
import { ErpSessionNotice } from '@/components/erp/ErpSessionNotice';
import { useAuth } from '@/context/AuthContext';
import {
  customersApi,
  enquiryApi,
  financialApi,
  landAllocationApi,
  siteVisitsApi,
  soilApi,
} from '@/services/api';
import { normalizeRole } from '@/services/permissionService';
import { useErpLang } from '@/utils/erpI18n';
import { formatDateTime, formatINR } from '@/utils/formatters';
import type {
  EnquiryRecord,
  PaymentRecordApi,
  PlotBookingRecord,
  SiteVisitRecord,
  SoilTestRequestRecord,
} from '@/types/erp';
import { getAccessToken } from '../../services/session';

type AlertCategory = 'ALL' | 'DUES' | 'PAYMENTS' | 'KYC' | 'CRM' | 'SOIL';

export const SystemAlertsPage: React.FC = () => {
  const { user, role } = useAuth();
  const { L, statusLabel } = useErpLang();
  const navigate = useNavigate();
  const currentRole = normalizeRole(role || user?.role);
  const hasToken = Boolean(getAccessToken());
  const basePrefix = currentRole === 'SALES_EXEC' || currentRole === 'STAFF' || currentRole === 'ACCOUNTS' ? '/staff' : '/admin';

  const [category, setCategory] = useState<AlertCategory>('ALL');

  const { data: bookingsRes } = useQuery({
    queryKey: ['alertsBookings'],
    queryFn: () => landAllocationApi.listAllAllocations({ limit: 100 }),
    enabled: hasToken,
    retry: 0,
  });
  const { data: paymentsRes } = useQuery({
    queryKey: ['alertsPayments'],
    queryFn: () => financialApi.listPayments({ limit: 100 }),
    enabled: hasToken,
    retry: 0,
  });
  const { data: customersRes } = useQuery({
    queryKey: ['alertsCustomers'],
    queryFn: () => customersApi.listCustomers({ limit: 100 }),
    enabled: hasToken,
    retry: 0,
  });
  const { data: enquiriesRes } = useQuery({
    queryKey: ['alertsEnquiries'],
    queryFn: () => enquiryApi.listEnquiries({ limit: 100 }),
    enabled: hasToken && currentRole !== 'ACCOUNTS',
    retry: 0,
  });
  const { data: visitsRes } = useQuery({
    queryKey: ['alertsVisits'],
    queryFn: () => siteVisitsApi.listSiteVisits({ limit: 100 }),
    enabled: hasToken && currentRole !== 'ACCOUNTS',
    retry: 0,
  });
  const { data: soilRes } = useQuery({
    queryKey: ['alertsSoil'],
    queryFn: () => soilApi.listSoilTests({ limit: 100 }),
    enabled: hasToken && currentRole !== 'ACCOUNTS',
    retry: 0,
  });

  const bookings: PlotBookingRecord[] = bookingsRes?.data || [];
  const payments: PaymentRecordApi[] = paymentsRes?.data || [];
  const customers: any[] = customersRes?.data || [];
  const enquiries: EnquiryRecord[] = enquiriesRes?.data || [];
  const visits: SiteVisitRecord[] = visitsRes?.data || [];
  const soils: SoilTestRequestRecord[] = soilRes?.data || [];

  const alertItems = useMemo(() => {
    const list: Array<{
      id: string;
      category: AlertCategory;
      severity: 'HIGH' | 'MEDIUM' | 'LOW';
      title: string;
      detail: string;
      date: string;
      status: string;
      targetPath: string;
    }> = [];

    for (const b of bookings) {
      const pending = Number(b.pending_balance || 0);
      if (pending > 0 && b.booking_status !== 'CANCELLED') {
        list.push({
          id: `due-${b.id}`,
          category: 'DUES',
          severity: b.booking_status === 'BLOCKED' ? 'HIGH' : 'MEDIUM',
          title: `${L('Balance Due', 'நிலுவைத் தொகை')} • ${b.booking_number}`,
          detail: `${L('Pending:', 'நிலுவை:')} ${formatINR(pending)} / ${formatINR(Number(b.agreed_total_price || 0))}`,
          date: b.blocked_until || b.booking_date,
          status: b.booking_status,
          targetPath: `${basePrefix}/dues`,
        });
      }
    }

    for (const p of payments) {
      if (String(p.status).toUpperCase() === 'PENDING') {
        list.push({
          id: `pay-${p.id}`,
          category: 'PAYMENTS',
          severity: 'HIGH',
          title: `${L('Payment awaiting verification', 'சரிபார்ப்புக்கு காத்திருக்கும் பணம்')} • ${p.transaction_reference}`,
          detail: `${formatINR(Number(p.amount || 0))} • ${p.payment_method} (${p.transaction_reference})`,
          date: p.created_at,
          status: p.status,
          targetPath: `${basePrefix}/payments`,
        });
      }
    }

    for (const c of customers) {
      if (String(c.profile_status || c.kyc_status).toUpperCase() === 'PENDING') {
        list.push({
          id: `kyc-${c.id}`,
          category: 'KYC',
          severity: 'MEDIUM',
          title: `${L('KYC Verification Pending', 'KYC சரிபார்ப்பு நிலுவை')} • ${c.full_name}`,
          detail: `${c.buyer_code} • ${c.mobile_number}`,
          date: c.created_at,
          status: c.profile_status || 'PENDING',
          targetPath: `${basePrefix}/customers`,
        });
      }
    }

    for (const e of enquiries) {
      const isHot = String(e.notes || '').toUpperCase().includes('[TEMP:HOT]');
      if (e.status === 'NEW' || isHot) {
        list.push({
          id: `enq-${e.id}`,
          category: 'CRM',
          severity: isHot ? 'HIGH' : 'LOW',
          title: `${L('Lead Follow-Up', 'வாடிக்கையாளர் பின்தொடர்வு')} • ${e.prospect_name}`,
          detail: `${e.prospect_phone} • ${e.interested_project || 'Plot Enquiry'}`,
          date: e.created_at,
          status: isHot ? 'HOT' : e.status,
          targetPath: `${basePrefix}/leads`,
        });
      }
    }

    for (const v of visits) {
      if (['SCHEDULED', 'CONFIRMED'].includes(String(v.status).toUpperCase())) {
        list.push({
          id: `vis-${v.id}`,
          category: 'CRM',
          severity: 'MEDIUM',
          title: `${L('Upcoming Site Visit', 'வரவிருக்கும் தளப்பார்வை')} • ${v.customer_name}`,
          detail: `${v.project_name}${v.pickup_required ? ` • Pickup: ${v.pickup_location || 'Perundurai'}` : ''}`,
          date: v.scheduled_datetime,
          status: v.status,
          targetPath: `${basePrefix}/visits`,
        });
      }
    }

    for (const s of soils) {
      if (['PENDING', 'SAMPLE_COLLECTED', 'TESTING'].includes(String(s.status).toUpperCase())) {
        list.push({
          id: `soil-${s.id}`,
          category: 'SOIL',
          severity: 'LOW',
          title: `${L('Pending Soil Report', 'மண் பரிசோதனை நிலுவை')} • ${s.customer_name}`,
          detail: `${s.site_location} • ${s.test_category}`,
          date: s.created_at,
          status: s.status,
          targetPath: `${basePrefix}/soil`,
        });
      }
    }

    return list;
  }, [bookings, payments, customers, enquiries, visits, soils, basePrefix, L]);

  const filtered = useMemo(
    () => (category === 'ALL' ? alertItems : alertItems.filter((a) => a.category === category)),
    [alertItems, category]
  );

  const kpiItems: KpiItem[] = [
    {
      id: 'all',
      label: L('Total Active Alerts', 'மொத்த எச்சரிக்கைகள்'),
      value: alertItems.length,
      sub: L('Click card to filter', 'வடிகட்ட கிளிக் செய்யவும்'),
      icon: BellRing,
      borderL: 'border-l-[#065f46]',
      iconWrap: 'bg-emerald-50 text-[#065f46]',
      isActive: category === 'ALL',
      onClick: () => setCategory('ALL'),
    },
    {
      id: 'dues',
      label: L('Pending Balance Dues', 'நிலுவைத் தொகை கணக்குகள்'),
      value: alertItems.filter((a) => a.category === 'DUES').length,
      sub: L('Plot installment follow-ups', 'தவணை நினைவூட்டல்'),
      icon: CreditCard,
      borderL: 'border-l-amber-500',
      iconWrap: 'bg-amber-50 text-amber-800',
      isActive: category === 'DUES',
      onClick: () => setCategory((p) => (p === 'DUES' ? 'ALL' : 'DUES')),
    },
    {
      id: 'payments',
      label: L('Receipts to Verify', 'ரசீது சரிபார்ப்பு'),
      value: alertItems.filter((a) => a.category === 'PAYMENTS').length,
      sub: L('Awaiting Accounts confirmation', 'கணக்கியல் ஒப்புதல்'),
      icon: ShieldAlert,
      borderL: 'border-l-rose-500',
      iconWrap: 'bg-rose-50 text-rose-700',
      isActive: category === 'PAYMENTS',
      onClick: () => setCategory((p) => (p === 'PAYMENTS' ? 'ALL' : 'PAYMENTS')),
    },
    {
      id: 'crm',
      label: L('Follow-Ups & Site Visits', 'பின்தொடர்வு & தளப்பார்வை'),
      value: alertItems.filter((a) => a.category === 'CRM').length,
      sub: `${alertItems.filter((a) => a.category === 'KYC').length} KYC • ${alertItems.filter((a) => a.category === 'SOIL').length} Soil`,
      icon: CalendarCheck,
      borderL: 'border-l-emerald-600',
      iconWrap: 'bg-emerald-50 text-emerald-700',
      isActive: category === 'CRM',
      onClick: () => setCategory((p) => (p === 'CRM' ? 'ALL' : 'CRM')),
    },
  ];

  return (
    <div className="space-y-6 page-transition">
      <ErpSessionNotice />

      <ModuleBanner
        icon={<AlertTriangle className="w-6 h-6" />}
        title={L('System Alerts & Overdue Reminders', 'கணினி எச்சரிக்கைகள் & நிலுவை நினைவூட்டல்கள்')}
        subtitle={L(
          'Actionable reminders for pending customer dues, receipt verifications, KYC approvals, leads & site visits.',
          'நிலுவைத் தொகை, ரசீது சரிபார்ப்பு, KYC மற்றும் தளப்பார்வைகளுக்கான உடனடி நினைவூட்டல்கள்.'
        )}
      />

      <KpiGrid items={kpiItems} />

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'ALL', label: L('All Alerts', 'அனைத்தும்') },
          { id: 'DUES', label: L('Overdue & Dues', 'நிலுவைத் தொகை') },
          { id: 'PAYMENTS', label: L('Receipt Verification', 'ரசீது சரிபார்ப்பு') },
          { id: 'KYC', label: L('Pending KYC', 'KYC நிலுவை') },
          { id: 'CRM', label: L('Leads & Site Visits', 'விசாரணை & பார்வை') },
          { id: 'SOIL', label: L('Soil Lab Pending', 'மண் சோதனை') },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategory(tab.id as AlertCategory)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              category === tab.id
                ? 'bg-[#065f46] text-white border-[#065f46]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Card className="p-0 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-600">
            <PhoneCall className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
            <p className="font-bold text-slate-800">{L('No active alerts in this category', 'இந்தப் பிரிவில் எச்சரிக்கைகள் எதுவுமில்லை')}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-emerald-50/35 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                        item.severity === 'HIGH'
                          ? 'bg-rose-100 text-rose-800'
                          : item.severity === 'MEDIUM'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {item.severity}
                    </span>
                    <span className="text-sm font-extrabold text-slate-950">{item.title}</span>
                    <Badge variant={getStatusBadgeVariant(item.status)} size="sm">
                      {statusLabel(item.status)}
                    </Badge>
                  </div>
                  <div className="text-xs text-slate-600">{item.detail}</div>
                  {item.date && (
                    <div className="text-[11px] font-mono text-slate-400">
                      {formatDateTime(item.date)}
                    </div>
                  )}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(item.targetPath)}
                  className="shrink-0 self-start sm:self-center"
                >
                  <span>{L('Open Module', 'திறக்கவும்')}</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
