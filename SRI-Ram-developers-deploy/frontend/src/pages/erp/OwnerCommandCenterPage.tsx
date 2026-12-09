import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Building2,
  CalendarCheck,
  CreditCard,
  Download,
  FileText,
  IndianRupee,
  Map,
  MessageCircle,
  PhoneCall,
  Plus,
  Printer,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Badge, getStatusBadgeVariant } from '@/components/common/Badge';
import { ModuleBanner, KpiGrid, KpiItem, Button } from '@/components/portal';
import { ErpSessionNotice } from '@/components/erp/ErpSessionNotice';
import {
  downloadDailySummaryCsv,
  printDailySummaryReport,
} from '@/components/erp/receiptExport';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  auditApi,
  enquiryApi,
  financialApi,
  landAllocationApi,
  landApi,
  siteVisitsApi,
} from '@/services/api';
import { isAdminRole, isFinanceRole, normalizeRole } from '@/services/permissionService';
import { useErpLang } from '@/utils/erpI18n';
import { formatDateTime, formatINR } from '@/utils/formatters';
import type {
  EnquiryRecord,
  ErpPlotRecord,
  PaymentRecordApi,
  PlotBookingRecord,
  SiteVisitRecord,
} from '@/types/erp';
import { getAccessToken } from '../../services/session';

interface OwnerCommandCenterPageProps {
  onNavigate?: (module: string) => void;
}

const getTodayLocalYmd = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const toLocalYmd = (iso?: string | null) => {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return String(iso).slice(0, 10);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const OwnerCommandCenterPage: React.FC<OwnerCommandCenterPageProps> = ({ onNavigate = () => {} }) => {
  const { user, role } = useAuth();
  const { L, language, statusLabel, stageLabel, methodLabel } = useErpLang();
  const toast = useToast();
  const currentRole = normalizeRole(role || user?.role);
  const hasToken = Boolean(getAccessToken());
  const todayYmd = getTodayLocalYmd();

  const { data: plotsRes } = useQuery({
    queryKey: ['erpPlotsSummary'],
    queryFn: () => landApi.getLands({ limit: 100 }),
    retry: 0,
  });

  const { data: bookingsRes } = useQuery({
    queryKey: ['erpBookingsSummary'],
    queryFn: () => landAllocationApi.listAllAllocations({ limit: 100 }),
    enabled: hasToken && currentRole !== 'CUSTOMER',
    retry: 0,
  });

  const { data: paymentsRes } = useQuery({
    queryKey: ['erpPaymentsSummary'],
    queryFn: () => financialApi.listPayments({ limit: 100 }),
    enabled: hasToken && currentRole !== 'CUSTOMER',
    retry: 0,
  });

  const { data: visitsRes } = useQuery({
    queryKey: ['erpSiteVisitsSummary'],
    queryFn: () => siteVisitsApi.listSiteVisits({ limit: 100 }),
    enabled: hasToken && currentRole !== 'RERA_AGENT' && currentRole !== 'CUSTOMER',
    retry: 0,
  });

  const { data: enquiriesRes } = useQuery({
    queryKey: ['erpEnquiriesSummary'],
    queryFn: () => enquiryApi.listEnquiries({ limit: 100 }),
    enabled: hasToken && currentRole !== 'RERA_AGENT' && currentRole !== 'CUSTOMER',
    retry: 0,
  });

  const { data: auditRes } = useQuery({
    queryKey: ['erpAuditSummary'],
    queryFn: () => auditApi.getLogs({ limit: 15 }),
    enabled: hasToken && isFinanceRole(currentRole),
    retry: 0,
  });

  const plots: ErpPlotRecord[] = plotsRes?.data || [];
  const bookings: PlotBookingRecord[] = bookingsRes?.data || [];
  const payments: PaymentRecordApi[] = paymentsRes?.data || [];
  const visits: SiteVisitRecord[] = visitsRes?.data || [];
  const enquiries: EnquiryRecord[] = enquiriesRes?.data || [];
  const auditLogs: any[] = Array.isArray((auditRes as any)?.data)
    ? (auditRes as any).data
    : Array.isArray(auditRes)
    ? auditRes
    : [];

  const metrics = useMemo(() => {
    const soldBookings = bookings.filter((b) =>
      ['BOOKED', 'AGREEMENT_SIGNED', 'REGISTERED'].includes(String(b.booking_status).toUpperCase())
    );
    const soldPlotsCount = plots.filter((p) =>
      ['BOOKED', 'REGISTERED'].includes(String(p.status).toUpperCase())
    ).length;
    const totalPlotsSold = Math.max(soldPlotsCount, soldBookings.length);
    const blockedCount = plots.filter((p) => String(p.status).toUpperCase() === 'BLOCKED').length;
    const availableCount = plots.filter((p) => String(p.status).toUpperCase() === 'AVAILABLE').length;

    const todayPayments = payments.filter((p) => {
      const refDate = toLocalYmd(p.verified_at || p.payment_date || p.created_at);
      return refDate === todayYmd && String(p.status).toUpperCase() !== 'REJECTED';
    });
    const todaysVerifiedCollection = todayPayments
      .filter((p) => String(p.status).toUpperCase() === 'VERIFIED')
      .reduce((acc, p) => acc + Number(p.amount || 0), 0);
    const todaysTotalSubmitted = todayPayments.reduce((acc, p) => acc + Number(p.amount || 0), 0);
    const todaysCollectionDisplay =
      todaysVerifiedCollection > 0 ? todaysVerifiedCollection : todaysTotalSubmitted;

    const activeBookings = bookings.filter(
      (b) => String(b.booking_status).toUpperCase() !== 'CANCELLED'
    );
    const pendingCustomerDues = activeBookings.reduce(
      (acc, b) => acc + Number(b.pending_balance || 0),
      0
    );

    const todaysVisits = visits.filter((v) => toLocalYmd(v.scheduled_datetime) === todayYmd);
    const completedTodayVisits = todaysVisits.filter(
      (v) => String(v.status).toUpperCase() === 'COMPLETED'
    ).length;

    const pendingVerificationCount = payments.filter(
      (p) => String(p.status).toUpperCase() === 'PENDING'
    ).length;

    const hotLeadsCount = enquiries.filter((e) =>
      String(e.notes || '').toUpperCase().includes('[TEMP:HOT]')
    ).length;

    const overdueBookings = activeBookings.filter(
      (b) =>
        Number(b.pending_balance || 0) > 0 &&
        ['BLOCKED', 'BOOKED', 'AGREEMENT_SIGNED'].includes(String(b.booking_status).toUpperCase())
    );

    return {
      totalPlotsSold,
      blockedCount,
      availableCount,
      totalPlots: plots.length,
      todaysCollectionDisplay,
      todayPaymentsCount: todayPayments.length,
      pendingCustomerDues,
      activeBookingsCount: activeBookings.length,
      overdueBookingsCount: overdueBookings.length,
      todaysVisitsCount: todaysVisits.length,
      totalScheduledVisits: visits.filter((v) =>
        ['SCHEDULED', 'CONFIRMED'].includes(String(v.status).toUpperCase())
      ).length,
      completedTodayVisits,
      pendingVerificationCount,
      hotLeadsCount,
      totalEnquiries: enquiries.length,
    };
  }, [plots, bookings, payments, visits, enquiries, todayYmd]);

  const kpiItems: KpiItem[] = [
    {
      id: 'plots-sold',
      label: L('Total Plots Sold', 'விற்பனையான மனைகள்'),
      value: `${metrics.totalPlotsSold}`,
      sub: `${metrics.availableCount} ${L('Available', 'காலி')} • ${metrics.blockedCount} ${L('Blocked', 'நிறுத்தம்')}`,
      icon: Building2,
      borderL: 'border-l-[#10b981]',
      iconWrap: 'bg-emerald-50 text-[#065f46]',
      onClick: () => onNavigate('land'),
    },
    {
      id: 'todays-collection',
      label: L("Today's Collection (₹)", 'இன்றைய வசூல் (₹)'),
      value: formatINR(metrics.todaysCollectionDisplay),
      sub: `${metrics.todayPaymentsCount} ${L('receipts today', 'இன்றைய ரசீதுகள்')}`,
      icon: IndianRupee,
      borderL: 'border-l-emerald-600',
      iconWrap: 'bg-emerald-50 text-emerald-700',
      onClick: () => onNavigate('payments'),
    },
    {
      id: 'pending-dues',
      label: L('Pending Customer Dues (₹)', 'வாடிக்கையாளர் நிலுவை (₹)'),
      value: formatINR(metrics.pendingCustomerDues),
      sub: `${metrics.activeBookingsCount} ${L('active plot bookings', 'செயலில் உள்ள முன்பதிவு')}`,
      icon: CreditCard,
      borderL: 'border-l-amber-500',
      iconWrap: 'bg-amber-50 text-amber-700',
      onClick: () => onNavigate('payments'),
    },
    {
      id: 'todays-visits',
      label: L("Today's Site Visits", 'இன்றைய தளப்பார்வைகள்'),
      value: `${metrics.todaysVisitsCount}`,
      sub: `${metrics.completedTodayVisits} ${L('done today', 'இன்று முடிந்தது')} • ${metrics.totalScheduledVisits} ${L('upcoming', 'வரவிருப்பவை')}`,
      icon: CalendarCheck,
      borderL: 'border-l-[#064e3b]',
      iconWrap: 'bg-emerald-50 text-[#064e3b]',
      onClick: () => onNavigate('leads'),
    },
  ];

  // Unified recent activity stream across bookings, payments, enquiries & site visits
  const recentActivity = useMemo(() => {
    const items: Array<{
      id: string;
      time: string;
      typeEn: string;
      typeTa: string;
      subject: string;
      detail: string;
      status: string;
      targetModule: string;
    }> = [];

    for (const p of payments.slice(0, 6)) {
      items.push({
        id: `pay-${p.id}`,
        time: p.created_at,
        typeEn: 'Stage Payment',
        typeTa: 'தவணை பணம்',
        subject: `${p.receipt_number || p.transaction_reference} • ${formatINR(Number(p.amount || 0))}`,
        detail: `${stageLabel(p.payment_stage)} • ${methodLabel(p.payment_method)}`,
        status: p.status,
        targetModule: 'payments',
      });
    }

    for (const b of bookings.slice(0, 5)) {
      items.push({
        id: `bk-${b.id}`,
        time: b.booking_date || b.created_at || '',
        typeEn: 'Plot Booking',
        typeTa: 'மனை முன்பதிவு',
        subject: b.booking_number,
        detail: `${L('Agreed:', 'மொத்தம்:')} ${formatINR(Number(b.agreed_total_price || 0))} • ${L(
          'Due:',
          'மீதி:'
        )} ${formatINR(Number(b.pending_balance || 0))}`,
        status: b.booking_status,
        targetModule: 'land',
      });
    }

    for (const v of visits.slice(0, 5)) {
      items.push({
        id: `vis-${v.id}`,
        time: v.scheduled_datetime || v.created_at,
        typeEn: 'Site Visit',
        typeTa: 'தளப்பார்வை',
        subject: `${v.customer_name} (${v.customer_phone})`,
        detail: v.project_name,
        status: v.status,
        targetModule: 'leads',
      });
    }

    for (const e of enquiries.slice(0, 5)) {
      items.push({
        id: `enq-${e.id}`,
        time: e.created_at,
        typeEn: 'Lead Enquiry',
        typeTa: 'புதிய விசாரணை',
        subject: `${e.prospect_name} (${e.prospect_phone})`,
        detail: e.interested_project || 'General Plot Inquiry',
        status: e.status,
        targetModule: 'leads',
      });
    }

    if (items.length === 0 && auditLogs.length > 0) {
      for (const a of auditLogs.slice(0, 8)) {
        items.push({
          id: `aud-${a.id}`,
          time: a.created_at || '',
          typeEn: a.action || 'Audit',
          typeTa: a.action || 'தணிக்கை',
          subject: a.entity_name || 'System',
          detail: a.entity_id || '-',
          status: 'VERIFIED',
          targetModule: 'audit',
        });
      }
    }

    return items
      .sort((a, b) => new Date(b.time || 0).getTime() - new Date(a.time || 0).getTime())
      .slice(0, 12);
  }, [payments, bookings, visits, enquiries, auditLogs, language]);

  const handleDownloadDailySummaryCsv = () => {
    const headers = [
      L('Category', 'வகை'),
      L('Time / Date', 'நேரம் / தேதி'),
      L('Reference / Customer', 'குறிப்பு / வாடிக்கையாளர்'),
      L('Details', 'விவரம்'),
      L('Status', 'நிலை'),
    ];
    const rows: Array<Array<string | number>> = [
      [
        L('KPI - Plots Sold', 'KPI - விற்ற மனைகள்'),
        todayYmd,
        `${metrics.totalPlotsSold} / ${metrics.totalPlots}`,
        `${metrics.availableCount} ${L('Available', 'காலி', 'उपलब्ध')}`,
        'ACTIVE',
      ],
      [
        L("KPI - Today's Collection", 'KPI - இன்றைய வசூல்'),
        todayYmd,
        formatINR(metrics.todaysCollectionDisplay),
        `${metrics.todayPaymentsCount} ${L('Receipts', 'ரசீதுகள்', 'रसीदें')}`,
        'SUMMARY',
      ],
      [
        L('KPI - Pending Dues', 'KPI - நிலுவைத் தொகை'),
        todayYmd,
        formatINR(metrics.pendingCustomerDues),
        `${metrics.activeBookingsCount} ${L('Active Bookings', 'செயலில் உள்ள முன்பதிவுகள்', 'सक्रिय बुकिंग')}`,
        'DUE',
      ],
      [
        L("KPI - Today's Site Visits", 'KPI - இன்றைய தளப்பார்வை'),
        todayYmd,
        `${metrics.todaysVisitsCount}`,
        `${metrics.completedTodayVisits} ${L('Done', 'முடிந்தது', 'पूर्ण')}`,
        'SCHEDULE',
      ],
      ...recentActivity.map((item) => [
        L(item.typeEn, item.typeTa),
        item.time ? formatDateTime(item.time) : todayYmd,
        item.subject,
        item.detail,
        statusLabel(item.status),
      ]),
    ];

    downloadDailySummaryCsv(headers, rows, 'Owner_Daily_Summary');
    toast.success(
      L('Daily Summary Downloaded', 'தினசரி சுருக்கம் பதிவிறக்கப்பட்டது'),
      L('Saved CSV summary report with KPIs and activity.', 'இன்றைய விற்பனை மற்றும் வசூல் அறிக்கை சேமிக்கப்பட்டது.')
    );
  };

  const handlePrintDailySummaryPdf = () => {
    const headers = [
      L('Type', 'வகை'),
      L('Date', 'தேதி'),
      L('Reference / Buyer', 'குறிப்பு / பெயர்'),
      L('Details', 'விவரம்'),
      L('Status', 'நிலை'),
    ];
    const rows = recentActivity.map((item) => [
      L(item.typeEn, item.typeTa),
      item.time ? formatDateTime(item.time) : todayYmd,
      item.subject,
      item.detail,
      statusLabel(item.status),
    ]);
    printDailySummaryReport({
      title: L(
        `Daily Executive Summary Report (${todayYmd})`,
        `தினசரி உரிமையாளர் சுருக்க அறிக்கை (${todayYmd})`,
        `दैनिक कार्यकारी सारांश रिपोर्ट (${todayYmd})`
      ),
      kpis: kpiItems.map((k) => ({ label: k.label, value: k.value })),
      headers,
      rows:
        rows.length > 0
          ? rows
          : [[L('Summary', 'சுருக்கம்'), todayYmd, 'Sri Ram City ERP', L('No new entries today', 'இன்று புதிய பதிவுகள் இல்லை'), 'OK']],
    });
  };

  const handleCopyWhatsAppSummary = async () => {
    const lines = [
      `*Sri Ram City Home Developers — Daily ERP Summary (${todayYmd})*`,
      `• Plots Sold: ${metrics.totalPlotsSold} (Available: ${metrics.availableCount}, Blocked: ${metrics.blockedCount})`,
      `• Today's Collection: ${formatINR(metrics.todaysCollectionDisplay)} (${metrics.todayPaymentsCount} receipts)`,
      `• Pending Customer Dues: ${formatINR(metrics.pendingCustomerDues)} (${metrics.overdueBookingsCount} active accounts)`,
      `• Today's Site Visits: ${metrics.todaysVisitsCount} (Done: ${metrics.completedTodayVisits}, Upcoming: ${metrics.totalScheduledVisits})`,
      `• Pending Receipt Verifications: ${metrics.pendingVerificationCount} | Hot Leads: ${metrics.hotLeadsCount}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      toast.success(
        L('WhatsApp Summary Copied', 'WhatsApp சுருக்கம் நகலெடுக்கப்பட்டது'),
        L('Ready to paste directly into WhatsApp.', 'WhatsApp-ல் நேரடியாகப் பகிரத் தயார்.')
      );
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(lines)}`, '_blank', 'noopener,noreferrer');
    }
  };

  const plotProgressTotal = Math.max(metrics.totalPlots, 1);

  return (
    <div className="space-y-6 page-transition">
      <ErpSessionNotice />

      <ModuleBanner
        icon={<TrendingUp className="w-6 h-6" />}
        title={
          isAdminRole(currentRole) || currentRole === 'DIRECTOR'
            ? L('Owner One-Screen Command Center', 'உரிமையாளர் ஒரு-திரை கட்டுப்பாட்டகம்')
            : currentRole === 'ACCOUNTS'
            ? L('Accounts & RERA Compliance Desk', 'கணக்கியல் & RERA இணக்கத் தளம்')
            : L('Daily Sales & Office Operations Desk', 'தினசரி விற்பனை & அலுவலக செயல்பாடு')
        }
        subtitle={L(
          'Live real-time overview of plot sales, collections, pending buyer balances, and site visits.',
          'மனை விற்பனை, இன்றைய வசூல், வாடிக்கையாளர் நிலுவை மற்றும் தளப்பார்வைகளின் நேரடி நிலை.'
        )}
        extraActions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleCopyWhatsAppSummary}
              leftIcon={<MessageCircle className="w-3.5 h-3.5 text-emerald-700" />}
            >
              {L('Copy WhatsApp Summary', 'WhatsApp சுருக்கம்')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handlePrintDailySummaryPdf}
              leftIcon={<Printer className="w-3.5 h-3.5" />}
            >
              {L('Summary PDF', 'PDF சுருக்கம்')}
            </Button>
            <button
              type="button"
              onClick={handleDownloadDailySummaryCsv}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#10b981] to-[#10b981] hover:brightness-105 text-white text-xs font-extrabold shadow-[0_4px_14px_rgba(16,185,129,0.4)] inline-flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{L('Download Daily Summary', 'தினசரி சுருக்கம் பதிவிறக்கு')}</span>
            </button>
          </div>
        }
      />

      {/* 4 Clear KPI Cards */}
      <KpiGrid items={kpiItems} />

      {/* One-Click Non-Technical Action Shortcuts */}
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('leads')}
          className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 hover:shadow-md transition-all text-left flex items-start gap-3 cursor-pointer min-w-0"
        >
          <span className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-[#065f46] flex items-center justify-center shrink-0">
            <PhoneCall className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-950 leading-snug break-words">
              {L('Leads & Site Visits', 'விசாரணை & தளப்பார்வை')}
            </div>
            <div className="text-[11px] text-slate-500 leading-snug break-words">
              {metrics.hotLeadsCount} {L('Hot Leads', 'அவசர வாடிக்கையாளர்')} • {metrics.totalEnquiries} {L('Total', 'மொத்தம்')}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('land')}
          className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 hover:shadow-md transition-all text-left flex items-start gap-3 cursor-pointer min-w-0"
        >
          <span className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-[#065f46] flex items-center justify-center shrink-0">
            <Map className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-950 leading-snug break-words">
              {L('Block / Book Plot', 'மனை முன்பதிவு செய்')}
            </div>
            <div className="text-[11px] text-slate-500 leading-snug break-words">
              {metrics.availableCount} {L('Plots Available', 'மனைகள் காலி')}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('payments')}
          className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 hover:shadow-md transition-all text-left flex items-start gap-3 cursor-pointer min-w-0"
        >
          <span className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-950 leading-snug break-words">
              {L('Record Payment & Receipt', 'பணம் பதிவு & ரசீது')}
            </div>
            <div className="text-[11px] text-amber-700 font-semibold leading-snug break-words">
              {metrics.pendingVerificationCount} {L('Pending Verify', 'சரிபார்ப்பு நிலுவை')}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('verification')}
          className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 hover:shadow-md transition-all text-left flex items-start gap-3 cursor-pointer min-w-0"
        >
          <span className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-[#065f46] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-950 leading-snug break-words">
              {L('KYC & Document Vault', 'KYC & ஆவணப் பெட்டகம்')}
            </div>
            <div className="text-[11px] text-slate-500 leading-snug break-words">
              {L('Patta, EC, Sale Deed & KYC', 'பட்டா, EC & பத்திரம்')}
            </div>
          </div>
        </button>
      </div>

      {/* Main Content Split: Recent Activity Table + Plot Health & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8 p-0 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-2.5">
              <Activity className="w-4 h-4 text-[#065f46]" />
              <h2 className="text-sm font-black text-slate-950 uppercase tracking-wide">
                {L('Recent Business Activity', 'சமீபத்திய அலுவலக செயல்பாடுகள்')}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleDownloadDailySummaryCsv}
              className="text-xs font-bold text-[#065f46] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{L('Export CSV', 'CSV பதிவிறக்கு')}</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-black uppercase text-slate-600">
                  <th className="py-3 px-4">{L('Activity Type', 'செயல்பாடு')}</th>
                  <th className="py-3 px-4">{L('Reference / Buyer', 'குறிப்பு / பெயர்')}</th>
                  <th className="py-3 px-4">{L('Details', 'விவரம்')}</th>
                  <th className="py-3 px-4">{L('Status', 'நிலை')}</th>
                  <th className="py-3 px-4">{L('Date', 'தேதி')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {recentActivity.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      {L(
                        'No recorded bookings, payments, leads, or visits yet. Use the quick actions above to create one.',
                        'இதுவரை பதிவுகள் இல்லை. மேலே உள்ள பொத்தான்கள் மூலம் புதிய பதிவைத் தொடங்கவும்.'
                      )}
                    </td>
                  </tr>
                ) : (
                  recentActivity.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => onNavigate(row.targetModule)}
                      className="hover:bg-emerald-50/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-bold text-[#065f46] whitespace-nowrap">
                        {L(row.typeEn, row.typeTa)}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900">{row.subject}</td>
                      <td className="py-3 px-4 text-slate-600">{row.detail}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <Badge variant={getStatusBadgeVariant(row.status)} size="sm">
                          {statusLabel(row.status)}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {row.time ? formatDateTime(row.time) : '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Right Summary Panel: Inventory Health & Action Reminders */}
        <div className="lg:col-span-4 space-y-5">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-950 uppercase tracking-wide">
                {L('Plot Inventory Status', 'மனை இருப்பு நிலை')}
              </h3>
              <span className="text-xs font-mono font-bold text-[#065f46]">
                {metrics.totalPlots} {L('Plots', 'மனைகள்')}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between font-bold text-slate-700 mb-1">
                  <span>{L('Available for Sale', 'விற்பனைக்கு தயார்')}</span>
                  <span className="font-mono">{metrics.availableCount}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${Math.round((metrics.availableCount / plotProgressTotal) * 100)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-bold text-slate-700 mb-1">
                  <span>{L('Blocked (Token Hold)', 'தற்காலிக முன்பதிவு')}</span>
                  <span className="font-mono">{metrics.blockedCount}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full"
                    style={{ width: `${Math.round((metrics.blockedCount / plotProgressTotal) * 100)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-bold text-slate-700 mb-1">
                  <span>{L('Booked & Registered', 'முன்பதிவு & பத்திரப் பதிவு')}</span>
                  <span className="font-mono">{metrics.totalPlotsSold}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-[#064e3b] rounded-full"
                    style={{ width: `${Math.min(100, Math.round((metrics.totalPlotsSold / plotProgressTotal) * 100))}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => onNavigate('land')}
              >
                {L('Open Plot Map', 'மனை வரைபடம்')}
              </Button>
              <Button
                variant="gold"
                size="sm"
                className="flex-1"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => onNavigate('payments')}
              >
                {L('New Receipt', 'புதிய ரசீது')}
              </Button>
            </div>
          </Card>

          <Card className="p-5 space-y-3 bg-gradient-to-br from-[#022c22] to-[#064e3b] text-white border-[#10b981]/40">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-300 text-xs font-extrabold uppercase tracking-wider">
                <AlertTriangle className="w-4 h-4 text-amber-300" />
                <span>{L('System Alerts & Reminders', 'கணினி எச்சரிக்கைகள் & நினைவூட்டல்கள்')}</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('alerts')}
                className="text-[11px] font-bold text-emerald-300 hover:text-white underline cursor-pointer"
              >
                {L('View All', 'அனைத்தும்')}
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <button
                type="button"
                onClick={() => onNavigate('dues')}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
              >
                <span>{L('Pending balance dues accounts', 'நிலுவைத் தொகை உள்ள முன்பதிவுகள்')}</span>
                <span className="font-mono font-black text-amber-300">{metrics.overdueBookingsCount}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('payments')}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
              >
                <span>{L('Payments awaiting verification', 'சரிபார்ப்பு நிலுவைப் பணம்')}</span>
                <span className="font-mono font-black text-amber-300">{metrics.pendingVerificationCount}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('leads')}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
              >
                <span>{L('Site visits scheduled today', 'இன்றைய தளப்பார்வைகள்')}</span>
                <span className="font-mono font-black text-emerald-300">{metrics.todaysVisitsCount}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('leads')}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
              >
                <span>{L('Hot priority follow-up leads', 'அவசர பின்தொடர்வு விசாரணைகள்')}</span>
                <span className="font-mono font-black text-rose-300">{metrics.hotLeadsCount}</span>
              </button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
