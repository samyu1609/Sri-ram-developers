import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Calculator,
  Clock,
  CreditCard,
  IndianRupee,
  MessageCircle,
  Plus,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Badge, getStatusBadgeVariant } from '@/components/common/Badge';
import { ModuleBanner, KpiGrid, KpiItem, Button } from '@/components/portal';
import { ErpSessionNotice } from '@/components/erp/ErpSessionNotice';
import { PlotEmiCalculator } from '@/components/home/PlotEmiCalculator';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { customersApi, landAllocationApi, landApi } from '@/services/api';
import { normalizeRole } from '@/services/permissionService';
import { useErpLang } from '@/utils/erpI18n';
import { formatDate, formatINR } from '@/utils/formatters';
import type { ErpPlotRecord, PlotBookingRecord } from '@/types/erp';
import { getAccessToken } from '../../services/session';

export const PendingDuesCalculatorPage: React.FC = () => {
  const { user, role } = useAuth();
  const { L, statusLabel } = useErpLang();
  const toast = useToast();
  const navigate = useNavigate();
  const currentRole = normalizeRole(role || user?.role);
  const hasToken = Boolean(getAccessToken());
  const basePrefix = currentRole === 'SALES_EXEC' || currentRole === 'STAFF' || currentRole === 'ACCOUNTS' ? '/staff' : '/admin';

  const [selectedPlot, setSelectedPlot] = useState<any | null>(null);

  const { data: bookingsRes } = useQuery({
    queryKey: ['duesBookings'],
    queryFn: () => landAllocationApi.listAllAllocations({ limit: 100 }),
    enabled: hasToken,
    retry: 0,
  });

  const { data: plotsRes } = useQuery({
    queryKey: ['duesPlots'],
    queryFn: () => landApi.getLands({ limit: 100 }),
    retry: 0,
  });

  const { data: customersRes } = useQuery({
    queryKey: ['duesCustomers'],
    queryFn: () => customersApi.listCustomers({ limit: 200 }),
    enabled: hasToken,
    retry: 0,
  });

  const bookings: PlotBookingRecord[] = bookingsRes?.data || [];
  const plots: ErpPlotRecord[] = plotsRes?.data || [];
  const customers: any[] = customersRes?.data || [];

  const plotMap = useMemo(() => {
    const m = new Map<string, ErpPlotRecord>();
    plots.forEach((p) => m.set(p.id, p));
    return m;
  }, [plots]);

  const buyerMap = useMemo(() => {
    const m = new Map<string, any>();
    customers.forEach((c) => m.set(c.id, c));
    return m;
  }, [customers]);

  const dueBookings = useMemo(() => {
    return bookings
      .filter((b) => b.booking_status !== 'CANCELLED' && Number(b.pending_balance || 0) > 0)
      .sort((a, b) => Number(b.pending_balance || 0) - Number(a.pending_balance || 0));
  }, [bookings]);

  const totals = useMemo(() => {
    const totalDue = dueBookings.reduce((sum, b) => sum + Number(b.pending_balance || 0), 0);
    const totalAgreed = dueBookings.reduce((sum, b) => sum + Number(b.agreed_total_price || 0), 0);
    const totalCollected = dueBookings.reduce((sum, b) => sum + Number(b.total_paid_amount || 0), 0);
    return {
      count: dueBookings.length,
      totalDue,
      totalAgreed,
      totalCollected,
    };
  }, [dueBookings]);

  const kpiItems: KpiItem[] = [
    {
      id: 'due-amount',
      label: L('Total Pending Dues', 'மொத்த நிலுவைத் தொகை'),
      value: formatINR(totals.totalDue),
      sub: `${totals.count} ${L('active due accounts', 'நிலுவை கணக்குகள்')}`,
      icon: IndianRupee,
      borderL: 'border-l-amber-500',
      iconWrap: 'bg-amber-50 text-amber-800',
    },
    {
      id: 'collected',
      label: L('Collected So Far', 'இதுவரை வசூலானது'),
      value: formatINR(totals.totalCollected),
      sub: `${L('Agreed Value:', 'மொத்த மதிப்பு:')} ${formatINR(totals.totalAgreed, true)}`,
      icon: CreditCard,
      borderL: 'border-l-emerald-600',
      iconWrap: 'bg-emerald-50 text-emerald-700',
    },
    {
      id: 'blocked',
      label: L('48h Block Watch', 'தற்காலிக முன்பதிவு கவனம்'),
      value: dueBookings.filter((b) => b.booking_status === 'BLOCKED').length,
      sub: L('Token advance follow-up', 'டோக்கன் பின்தொடர்வு'),
      icon: Clock,
      borderL: 'border-l-rose-500',
      iconWrap: 'bg-rose-50 text-rose-700',
    },
  ];

  const handleCopyReminder = async (b: PlotBookingRecord) => {
    const buyer = buyerMap.get(b.buyer_id);
    const plot = plotMap.get(b.plot_id);
    const msg = `Dear ${buyer?.full_name || 'Buyer'}, this is a friendly reminder from Sri Ram City Home Developers regarding your ${plot?.plot_number || 'Plot'} (${b.booking_number}). Paid: ${formatINR(Number(b.total_paid_amount || 0))}, Pending Balance: ${formatINR(Number(b.pending_balance || 0))}.`;
    try {
      await navigator.clipboard.writeText(msg);
      toast.success(L('Reminder Copied', 'நினைவூட்டல் நகலெடுக்கப்பட்டது'));
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="space-y-6 page-transition">
      <ErpSessionNotice />

      <ModuleBanner
        icon={<Calculator className="w-6 h-6" />}
        title={L('Pending Customer Dues & Plot EMI Calculator', 'வாடிக்கையாளர் நிலுவை & EMI கணக்கீட்டாளர்')}
        subtitle={L(
          'Monitor outstanding plot milestone balances, send reminders, and calculate plot cost / monthly EMI.',
          'மனைத் தவணை நிலுவையைக் கண்காணித்து நினைவூட்டல் அனுப்பலாம் மற்றும் EMI கணக்கிடலாம்.'
        )}
        primaryAction={{
          label: L('Record Payment', 'பணம் பதிவு செய்'),
          icon: <Plus className="w-4 h-4" />,
          onClick: () => navigate(`${basePrefix}/payments`),
        }}
      />

      <KpiGrid items={kpiItems} />

      <Card className="p-0 overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-black text-slate-950 uppercase tracking-wide">
            {L('Customer Balance Due Schedule', 'வாடிக்கையாளர் நிலுவைத் தொகை பட்டியல்')}
          </h2>
          <span className="text-xs font-mono text-slate-600">{dueBookings.length} Accounts</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-white text-[11px] font-black uppercase text-slate-600">
                <th className="py-3 px-4">{L('Booking & Date', 'முன்பதிவு')}</th>
                <th className="py-3 px-4">{L('Buyer & Phone', 'வாங்குநர்')}</th>
                <th className="py-3 px-4">{L('Plot & Layout', 'மனை விபரம்')}</th>
                <th className="py-3 px-4 text-right">{L('Paid / Agreed', 'செலுத்தியது / மொத்தம்')}</th>
                <th className="py-3 px-4 text-right">{L('Pending Balance', 'நிலுவை')}</th>
                <th className="py-3 px-4">{L('Status', 'நிலை')}</th>
                <th className="py-3 px-4 text-right">{L('Actions', 'செயல்கள்')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dueBookings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    {L('Zero pending balance dues across active bookings!', 'நிலுவைத் தொகை எதுவுமில்லை!')}
                  </td>
                </tr>
              ) : (
                dueBookings.map((b) => {
                  const buyer = buyerMap.get(b.buyer_id);
                  const plot = plotMap.get(b.plot_id);
                  return (
                    <tr key={b.id} className="hover:bg-emerald-50/35">
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-[#065f46]">{b.booking_number}</div>
                        <div className="text-[11px] text-slate-500">{formatDate(b.booking_date)}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-950">{buyer?.full_name || 'Buyer'}</div>
                        <div className="text-[11px] font-mono text-slate-500">{buyer?.mobile_number || '-'}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{plot?.plot_number || 'Plot'}</div>
                        <div className="text-[11px] text-slate-500">{plot?.layout_name || 'Layout'}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono">
                        <div className="font-bold text-emerald-700">{formatINR(Number(b.total_paid_amount || 0))}</div>
                        <div className="text-[10.5px] text-slate-500">of {formatINR(Number(b.agreed_total_price || 0))}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-extrabold text-amber-800">
                        {formatINR(Number(b.pending_balance || 0))}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={getStatusBadgeVariant(b.booking_status)} size="sm">
                          {statusLabel(b.booking_status)}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleCopyReminder(b)}
                            leftIcon={<MessageCircle className="w-3.5 h-3.5 text-emerald-700" />}
                          >
                            {L('Remind', 'நினைவூட்டு')}
                          </Button>
                          {plot && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedPlot(plot)}
                            >
                              EMI
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
        <PlotEmiCalculator
          selectedPlot={selectedPlot}
          onBookSiteVisit={() => navigate(`${basePrefix}/visits`)}
          onEnquireBudget={() => navigate(`${basePrefix}/leads`)}
        />
      </div>
    </div>
  );
};
