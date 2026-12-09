import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Copy,
  CreditCard,
  FileText,
  IndianRupee,
  MessageCircle,
  Plus,
  Printer,
  Search,
  XCircle,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Badge, getStatusBadgeVariant } from '@/components/common/Badge';
import { Input } from '@/components/common/Input';
import { ModuleBanner, KpiGrid, KpiItem, Button, Modal } from '@/components/portal';
import { ErpSessionNotice } from '@/components/erp/ErpSessionNotice';
import {
  buildWhatsAppReceiptText,
  openWhatsAppReceiptShare,
  PaymentReceiptPayload,
  printBrandedPaymentReceipt,
} from '@/components/erp/receiptExport';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  buyersApi,
  financialApi,
  landAllocationApi,
  landApi,
} from '@/services/api';
import { isFinanceRole, normalizeRole } from '@/services/permissionService';
import { useErpLang } from '@/utils/erpI18n';
import { receiptIssued, receiptOrReference } from '@/utils/paymentReceipt';
import { formatDate, formatDateTime, formatINR } from '@/utils/formatters';
import type {
  BuyerProfileRecord,
  ErpMilestoneStageCode,
  ErpPaymentMethod,
  ErpPlotRecord,
  PaymentRecordApi,
  PlotBookingRecord,
} from '@/types/erp';
import { getAccessToken } from '../../services/session';

const PAYMENT_METHODS: Array<{ id: ErpPaymentMethod; en: string; ta: string }> = [
  { id: 'CASH', en: 'Cash', ta: 'ரொக்கம்' },
  { id: 'UPI', en: 'UPI', ta: 'UPI' },
  { id: 'NEFT', en: 'NEFT', ta: 'NEFT' },
  { id: 'IMPS', en: 'IMPS', ta: 'IMPS' },
  { id: 'RTGS', en: 'RTGS', ta: 'RTGS' },
  { id: 'CHEQUE', en: 'Cheque', ta: 'காசோலை' },
  { id: 'DD', en: 'DD', ta: 'DD' },
];

const toLocalYmd = (iso?: string | null) => {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return String(iso).slice(0, 10);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
};

export const StagePaymentsReceiptsPage: React.FC = () => {
  const { user, role } = useAuth();
  const { L, isTa, language, statusLabel, stageLabel, methodLabel } = useErpLang();
  const toast = useToast();
  const queryClient = useQueryClient();
  const currentRole = normalizeRole(role || user?.role);
  const canVerify = isFinanceRole(currentRole);
  const hasToken = Boolean(getAccessToken());

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');

  // Record Payment Modal
  const [showAddPayment, setShowAddPayment] = useState(false);
  const [payForm, setPayForm] = useState({
    booking_id: '',
    payment_stage: 'TOKEN_ADVANCE' as ErpMilestoneStageCode,
    amount: '',
    payment_method: 'CASH' as ErpPaymentMethod,
    transaction_reference: `CASH-${Date.now().toString().slice(-6)}`,
    bank_name: '',
    branch_name: '',
    notes: '',
    autoVerify: false,   // Phase 21: verifying is a deliberate second step, never the default
  });

  // Receipt Preview Modal
  const [previewReceipt, setPreviewReceipt] = useState<PaymentReceiptPayload | null>(null);

  const { data: paymentsRes, isLoading } = useQuery({
    queryKey: ['erpPaymentsAll'],
    queryFn: () => financialApi.listPayments({ limit: 100 }),
    enabled: hasToken,
  });

  const { data: bookingsRes } = useQuery({
    queryKey: ['erpBookingsForPayments'],
    queryFn: () => landAllocationApi.listAllAllocations({ limit: 100 }),
    enabled: hasToken,
  });

  const { data: plotsRes } = useQuery({
    queryKey: ['erpPlotsForPayments'],
    queryFn: () => landApi.getLands({ limit: 100 }),
    retry: 0,
  });

  const { data: buyersRes } = useQuery({
    queryKey: ['erpBuyersForPayments'],
    queryFn: () => buyersApi.listBuyers({ limit: 100 }),
    enabled: hasToken,
    retry: 0,
  });

  const payments: PaymentRecordApi[] = paymentsRes?.data || [];
  const bookings: PlotBookingRecord[] = bookingsRes?.data || [];
  const plots: ErpPlotRecord[] = plotsRes?.data || [];
  const buyers: BuyerProfileRecord[] = buyersRes?.data || [];

  const bookingById = useMemo(() => {
    const m: Record<string, PlotBookingRecord> = {};
    for (const b of bookings) m[b.id] = b;
    return m;
  }, [bookings]);

  const plotById = useMemo(() => {
    const m: Record<string, ErpPlotRecord> = {};
    for (const p of plots) m[p.id] = p;
    return m;
  }, [plots]);

  const buyerById = useMemo(() => {
    const m: Record<string, BuyerProfileRecord> = {};
    for (const b of buyers) m[b.id] = b;
    return m;
  }, [buyers]);

  const activeBookingsWithBalance = useMemo(
    () =>
      bookings.filter(
        (b) =>
          String(b.booking_status).toUpperCase() !== 'CANCELLED' &&
          Number(b.pending_balance || 0) > 0
      ),
    [bookings]
  );

  const selectedBooking = bookingById[payForm.booking_id] || null;

  const toReceiptPayload = (p: PaymentRecordApi, overrideStatus?: string): PaymentReceiptPayload => {
    const bk = bookingById[p.booking_id];
    const plot = bk ? plotById[bk.plot_id] : undefined;
    const buyer = bk ? buyerById[bk.buyer_id] : undefined;
    return {
      receiptNumber: p.receipt_number || '',
      receiptDate: formatDate(p.payment_date || p.created_at),
      buyerName: buyer?.full_name || L('Plot Buyer', 'வாங்குநர்'),
      buyerPhone: buyer?.mobile_number || '',
      buyerCode: buyer?.buyer_code || '',
      plotNumber: plot?.plot_number || '-',
      layoutName: plot?.layout_name || 'Sri Ram City Enclave',
      bookingNumber: bk?.booking_number || (p.booking_id ? p.booking_id.slice(0, 8) : p.id.slice(0, 8)),
      paymentStageLabel: stageLabel(p.payment_stage),
      paymentMethodLabel: methodLabel(p.payment_method),
      transactionReference: p.transaction_reference,
      amount: Number(p.amount || 0),
      agreedTotal: bk ? Number(bk.agreed_total_price) : undefined,
      totalPaid: bk ? Number(bk.total_paid_amount) : undefined,
      pendingBalance: bk ? Number(bk.pending_balance) : undefined,
      statusLabel: statusLabel(overrideStatus || p.status),
      notes: p.notes || undefined,
      isTa,
      lang: language,
    };
  };

  const handleStageSelect = (stage: ErpMilestoneStageCode) => {
    let suggested = payForm.amount;
    if (selectedBooking?.milestones) {
      const ms = selectedBooking.milestones.find((m) => m.stage_code === stage);
      if (ms && Number(ms.pending_amount) > 0) {
        suggested = String(
          Math.min(Number(ms.pending_amount), Number(selectedBooking.pending_balance || 0))
        );
      } else {
        suggested = String(Number(selectedBooking.pending_balance || 0));
      }
    }
    setPayForm((prev) => ({ ...prev, payment_stage: stage, amount: suggested }));
  };

  const handleBookingSelect = (bookingId: string) => {
    const bk = bookingById[bookingId];
    let defaultStage: ErpMilestoneStageCode = 'TOKEN_ADVANCE';
    let defaultAmt = bk ? String(Number(bk.pending_balance || 0)) : '';
    if (bk?.milestones?.length) {
      const nextMs = bk.milestones.find((m) => Number(m.pending_amount) > 0 && m.stage_order <= 3);
      if (nextMs) {
        defaultStage = nextMs.stage_code as ErpMilestoneStageCode;
        defaultAmt = String(Math.min(Number(nextMs.pending_amount), Number(bk.pending_balance || 0)));
      }
    }
    setPayForm((prev) => ({
      ...prev,
      booking_id: bookingId,
      payment_stage: defaultStage,
      amount: defaultAmt,
    }));
  };

  const handleMethodSelect = (method: ErpPaymentMethod) => {
    const prefix = method === 'CASH' ? 'CASH' : method === 'UPI' ? 'UPI' : method;
    setPayForm((prev) => ({
      ...prev,
      payment_method: method,
      transaction_reference:
        prev.transaction_reference.startsWith('CASH-') ||
        prev.transaction_reference.startsWith('UPI-') ||
        prev.transaction_reference.startsWith('NEFT-')
          ? `${prefix}-${Date.now().toString().slice(-6)}`
          : prev.transaction_reference || `${prefix}-${Date.now().toString().slice(-6)}`,
    }));
  };

  const invalidatePaymentQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['erpPaymentsAll'] });
    queryClient.invalidateQueries({ queryKey: ['erpBookingsForPayments'] });
    queryClient.invalidateQueries({ queryKey: ['erpPaymentsSummary'] });
    queryClient.invalidateQueries({ queryKey: ['erpBookingsSummary'] });
    queryClient.invalidateQueries({ queryKey: ['erpBookingsAll'] });
    queryClient.invalidateQueries({ queryKey: ['erpPlotsAll'] });
  };

  const recordPaymentMutation = useMutation({
    mutationFn: async () => {
      if (!payForm.booking_id) throw new Error(L('Select a plot booking', 'மனை முன்பதிவைத் தேர்வு செய்யவும்'));
      const amt = Number(payForm.amount);
      if (!Number.isFinite(amt) || amt <= 0) {
        throw new Error(L('Enter a valid amount', 'சரியான தொகையை உள்ளிடவும்'));
      }
      const milestoneObj = selectedBooking?.milestones?.find(
        (m) => m.stage_code === payForm.payment_stage
      );
      const res = await financialApi.submitPayment({
        booking_id: payForm.booking_id,
        milestone_id: milestoneObj?.id,
        payment_stage: payForm.payment_stage,
        amount: amt,
        payment_method: payForm.payment_method,
        transaction_reference: payForm.transaction_reference.trim(),
        bank_name: payForm.bank_name.trim() || undefined,
        branch_name: payForm.branch_name.trim() || undefined,
        notes: payForm.notes.trim() || undefined,
      });

      let payment: PaymentRecordApi = res?.data;
      if (payForm.autoVerify && canVerify && payment?.id) {
        const verRes = await financialApi.verifyPayment(payment.id, 'VERIFIED');
        payment = verRes?.data || { ...payment, status: 'VERIFIED' };
      }
      return payment;
    },
    onSuccess: (payment) => {
      if (!receiptIssued(payment)) {
        // PENDING: no receipt number exists yet. It is issued only after Accounts verifies the payment.
        toast.success(
          L('Payment Recorded - Pending Verification', 'பணம் பதிவு செய்யப்பட்டது - சரிபார்ப்பு நிலுவை'),
          L(
            `Reference ${payment.transaction_reference}. A receipt is issued after verification.`,
            `குறிப்பு ${payment.transaction_reference}. சரிபார்த்த பின் ரசீது வழங்கப்படும்.`
          )
        );
        setShowAddPayment(false);
        invalidatePaymentQueries();
        return;
      }
      toast.success(
        L('Payment Verified & Receipt Issued', 'பணம் சரிபார்க்கப்பட்டு ரசீது வழங்கப்பட்டது'),
        payment.receipt_number || undefined
      );
      const receiptObj = toReceiptPayload(payment, payment.status);
      if (payment.status === 'VERIFIED' && receiptObj.pendingBalance != null) {
        receiptObj.totalPaid = Number(receiptObj.totalPaid || 0) + Number(payment.amount || 0);
        receiptObj.pendingBalance = Math.max(
          0,
          Number(receiptObj.agreedTotal || 0) - Number(receiptObj.totalPaid || 0)
        );
      }
      setShowAddPayment(false);
      setPreviewReceipt(receiptObj);
      invalidatePaymentQueries();
    },
    onError: (err: any) => {
      toast.error(L('Payment Entry Failed', 'பணப் பதிவு தோல்வி'), err?.message);
    },
  });

  const verifyMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'VERIFIED' | 'REJECTED' }) =>
      financialApi.verifyPayment(id, status),
    onSuccess: (res, vars) => {
      toast.success(
        vars.status === 'VERIFIED'
          ? L('Payment Verified & Balance Updated', 'பணம் சரிபார்க்கப்பட்டு நிலுவை குறைக்கப்பட்டது')
          : L('Payment Marked Rejected - no receipt issued', 'பணம் நிராகரிக்கப்பட்டது - ரசீது இல்லை'),
        vars.status === 'VERIFIED' ? res?.data?.receipt_number || undefined : undefined
      );
      invalidatePaymentQueries();
    },
    onError: (err: any) => toast.error(L('Verification Failed', 'சரிபார்ப்பு தோல்வி'), err?.message),
  });

  // Compute KPI metrics
  const kpiItems: KpiItem[] = useMemo(() => {
    const todayYmd = toLocalYmd(new Date().toISOString());
    const verifiedTotal = payments
      .filter((p) => String(p.status).toUpperCase() === 'VERIFIED')
      .reduce((acc, p) => acc + Number(p.amount || 0), 0);
    const todaySum = payments
      .filter(
        (p) =>
          toLocalYmd(p.verified_at || p.payment_date || p.created_at) === todayYmd &&
          String(p.status).toUpperCase() !== 'REJECTED'
      )
      .reduce((acc, p) => acc + Number(p.amount || 0), 0);
    const pendingList = payments.filter((p) => String(p.status).toUpperCase() === 'PENDING');
    const pendingVerifyAmt = pendingList.reduce((acc, p) => acc + Number(p.amount || 0), 0);
    const totalDues = bookings
      .filter((b) => String(b.booking_status).toUpperCase() !== 'CANCELLED')
      .reduce((acc, b) => acc + Number(b.pending_balance || 0), 0);

    return [
      {
        id: 'verified-coll',
        label: L('Total Verified Collection', 'மொத்த சரிபார்த்த வசூல்'),
        value: formatINR(verifiedTotal),
        sub: `${payments.filter((p) => p.status === 'VERIFIED').length} ${L('receipts', 'ரசீதுகள்')}`,
        icon: CheckCircle2,
        borderL: 'border-l-[#10b981]',
        iconWrap: 'bg-emerald-50 text-[#065f46]',
      },
      {
        id: 'today-coll',
        label: L("Today's Collection", 'இன்றைய வசூல்'),
        value: formatINR(todaySum),
        sub: L('Cash / UPI / Bank combined', 'ரொக்கம் / UPI / வங்கி'),
        icon: IndianRupee,
        borderL: 'border-l-emerald-600',
        iconWrap: 'bg-emerald-50 text-emerald-700',
      },
      {
        id: 'pending-verify',
        label: L('Pending Verification', 'சரிபார்ப்பு நிலுவை'),
        value: formatINR(pendingVerifyAmt),
        sub: `${pendingList.length} ${L('receipts waiting', 'ரசீதுகள் நிலுவை')}`,
        icon: CreditCard,
        borderL: 'border-l-amber-500',
        iconWrap: 'bg-amber-50 text-amber-700',
      },
      {
        id: 'total-dues',
        label: L('Customer Pending Dues', 'வாடிக்கையாளர் நிலுவை'),
        value: formatINR(totalDues),
        sub: `${activeBookingsWithBalance.length} ${L('bookings due', 'முன்பதிவு நிலுவை')}`,
        icon: FileText,
        borderL: 'border-l-[#064e3b]',
        iconWrap: 'bg-emerald-50 text-[#064e3b]',
      },
    ];
  }, [payments, bookings, activeBookingsWithBalance, language]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      const bk = bookingById[p.booking_id];
      const buyer = bk ? buyerById[bk.buyer_id] : undefined;
      const plot = bk ? plotById[bk.plot_id] : undefined;
      const matchSearch =
        !q ||
        (p.receipt_number || '').toLowerCase().includes(q) ||
        p.transaction_reference.toLowerCase().includes(q) ||
        (buyer?.full_name || '').toLowerCase().includes(q) ||
        (plot?.plot_number || '').toLowerCase().includes(q);
      const matchSt = statusFilter === 'ALL' || p.status === statusFilter;
      const matchStage = stageFilter === 'ALL' || p.payment_stage === stageFilter;
      return matchSearch && matchSt && matchStage;
    });
  }, [payments, bookingById, buyerById, plotById, search, statusFilter, stageFilter]);

  const handleCopyWhatsApp = async (payload: PaymentReceiptPayload) => {
    const text = buildWhatsAppReceiptText(payload);
    try {
      await navigator.clipboard.writeText(text);
      toast.success(
        L('WhatsApp Message Copied', 'WhatsApp செய்தி நகலெடுக்கப்பட்டது'),
        L('Paste directly in buyer WhatsApp chat.', 'வாடிக்கையாளர் WhatsApp-இல் நேரடியாக அனுப்பலாம்.')
      );
    } catch {
      openWhatsAppReceiptShare(payload);
    }
  };

  return (
    <div className="space-y-6 page-transition">
      <ErpSessionNotice />

      <ModuleBanner
        icon={<CreditCard className="w-6 h-6" />}
        title={L('Stage-Wise Payments & Receipt PDF', 'தவணை பணம் & ரசீது PDF')}
        subtitle={L(
          'Record payments against plot milestones. A payment stays Pending until verified; the receipt (PDF / print) is issued only after verification.',
          'மனை தவணைகளுக்கான பணத்தைப் பதிவு செய்யவும். சரிபார்க்கும் வரை நிலுவையில் இருக்கும்; சரிபார்த்த பின்பே ரசீது (PDF / அச்சு) வழங்கப்படும்.'
        )}
        primaryAction={{
          label: L('Record Payment', 'பணம் பதிவு செய்க'),
          icon: <Plus className="w-4 h-4" />,
          onClick: () => {
            const firstId = activeBookingsWithBalance[0]?.id || bookings[0]?.id || '';
            if (firstId) handleBookingSelect(firstId);
            setShowAddPayment(true);
          },
        }}
      />

      <KpiGrid items={kpiItems} />

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="w-full lg:w-80">
          <Input
            placeholder={L('Search receipt no, UTR, buyer, plot...', 'ரசீது எண், வாங்குநர் தேடுக...')}
            leftIcon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'PENDING', 'VERIFIED', 'REJECTED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#064e3b] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {st === 'ALL' ? L('All Receipts', 'அனைத்து ரசீதுகள்') : statusLabel(st)}
            </button>
          ))}

          <select
            aria-label="Filter stage"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold bg-white"
          >
            <option value="ALL">{L('All Stages', 'அனைத்து நிலைகள்')}</option>
            <option value="TOKEN_ADVANCE">{stageLabel('TOKEN_ADVANCE')}</option>
            <option value="SALE_AGREEMENT_30">{stageLabel('SALE_AGREEMENT_30')}</option>
            <option value="DEVELOPMENT_REGISTRATION_70">
              {stageLabel('DEVELOPMENT_REGISTRATION_70')}
            </option>
            <option value="COMPLETED">{stageLabel('COMPLETED')}</option>
          </select>
        </div>
      </div>

      {/* Payments Table */}
      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-black uppercase text-slate-600">
                <th className="py-3 px-4">{L('Receipt No & Date', 'ரசீது எண் & தேதி')}</th>
                <th className="py-3 px-4">{L('Buyer & Plot', 'வாங்குநர் & மனை')}</th>
                <th className="py-3 px-4">{L('Milestone Stage', 'கட்டண நிலை')}</th>
                <th className="py-3 px-4">{L('Mode / Ref', 'முறை / குறிப்பு')}</th>
                <th className="py-3 px-4 text-right">{L('Amount (₹)', 'தொகை (₹)')}</th>
                <th className="py-3 px-4">{L('Status', 'நிலை')}</th>
                <th className="py-3 px-4">{L('Receipt PDF & WhatsApp', 'PDF & WhatsApp')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    {L('Loading payment receipts...', 'பணப் பதிவுகள் ஏற்றப்படுகிறது...')}
                  </td>
                </tr>
              ) : filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    {L('No payment receipts found.', 'பணம் பெற்ற ரசீதுகள் இல்லை.')}
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p) => {
                  const bk = bookingById[p.booking_id];
                  const plot = bk ? plotById[bk.plot_id] : undefined;
                  const buyer = bk ? buyerById[bk.buyer_id] : undefined;
                  const payload = toReceiptPayload(p);
                  return (
                    <tr key={p.id} className="hover:bg-emerald-50/35">
                      <td className="py-3 px-4">
                        <div className="font-mono font-black text-slate-950">{receiptOrReference(p)}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {formatDateTime(p.created_at)}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">
                          {buyer?.full_name || L('Plot Buyer', 'வாங்குநர்')}
                        </div>
                        <div className="text-[11px] text-[#065f46] font-semibold">
                          {plot ? `${plot.plot_number} (${plot.layout_name})` : bk?.booking_number || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        {stageLabel(p.payment_stage)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{methodLabel(p.payment_method)}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {p.transaction_reference}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-sm text-[#064e3b]">
                        {formatINR(Number(p.amount || 0))}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={getStatusBadgeVariant(p.status)} size="sm">
                          {statusLabel(p.status)}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {receiptIssued(p) ? (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                leftIcon={<Printer className="w-3.5 h-3.5" />}
                                onClick={() => setPreviewReceipt(payload)}
                              >
                                {L('Receipt', 'ரசீது')}
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                leftIcon={<FileText className="w-3.5 h-3.5" />}
                                onClick={() =>
                                  financialApi
                                    .openReceiptPdf(p.id, 'download', p.receipt_number || 'receipt')
                                    .catch((err: any) => toast.error(L('Receipt unavailable', 'ரசீது கிடைக்கவில்லை'), err?.message))
                                }
                              >
                                {L('Official PDF', 'அதிகாரப்பூர்வ PDF')}
                              </Button>
                              <button
                                type="button"
                                onClick={() => openWhatsAppReceiptShare(payload)}
                                className="px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 hover:bg-emerald-100 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                title={L('Share receipt on WhatsApp', 'WhatsApp-இல் பகிர்க')}
                              >
                                <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                                <span>WhatsApp</span>
                              </button>
                            </>
                          ) : (
                            p.status !== 'PENDING' && (
                              <span className="text-[11px] text-slate-500">{L('No receipt', 'ரசீது இல்லை')}</span>
                            )
                          )}
                          {canVerify && p.status === 'PENDING' && (
                            <>
                              <Button
                                variant="gold"
                                size="sm"
                                leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                                onClick={() => verifyMutation.mutate({ id: p.id, status: 'VERIFIED' })}
                              >
                                {L('Verify', 'சரிபார்')}
                              </Button>
                              <button
                                type="button"
                                onClick={() => verifyMutation.mutate({ id: p.id, status: 'REJECTED' })}
                                className="p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 cursor-pointer"
                                title={L('Reject', 'நிராகரி')}
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            </>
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

      {/* MODAL: Record Stage Payment */}
      <Modal
        isOpen={showAddPayment}
        onClose={() => setShowAddPayment(false)}
        title={L('Record Plot Stage Payment', 'மனை தவணைப் பணம் பதிவு')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            recordPaymentMutation.mutate();
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-bold text-slate-800 mb-1">
              {L('Select Active Plot Booking *', 'மனை முன்பதிவைத் தேர்வு செய்க *')}
            </label>
            <select
              value={payForm.booking_id}
              onChange={(e) => handleBookingSelect(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              required
            >
              <option value="">{L('-- Choose Plot Booking --', '-- முன்பதிவைத் தேர்வு செய் --')}</option>
              {activeBookingsWithBalance.map((bk) => {
                const plot = plotById[bk.plot_id];
                const buyer = buyerById[bk.buyer_id];
                return (
                  <option key={bk.id} value={bk.id}>
                    {bk.booking_number} • {plot?.plot_number || 'Plot'} • {buyer?.full_name || 'Buyer'} ({L('Due:', 'மீதி:')} ₹
                    {Number(bk.pending_balance).toLocaleString('en-IN')})
                  </option>
                );
              })}
            </select>
          </div>

          {selectedBooking && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 grid grid-cols-3 gap-2 font-mono">
              <div>
                <span className="text-[10px] text-slate-600 block">{L('Agreed Total', 'மொத்த விலை')}</span>
                <strong className="text-slate-900">
                  {formatINR(Number(selectedBooking.agreed_total_price))}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-600 block">{L('Already Paid', 'செலுத்தியது')}</span>
                <strong className="text-emerald-700">
                  {formatINR(Number(selectedBooking.total_paid_amount))}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-600 block">{L('Pending Due', 'மீதி நிலுவை')}</span>
                <strong className="text-amber-700">
                  {formatINR(Number(selectedBooking.pending_balance))}
                </strong>
              </div>
            </div>
          )}

          {/* Stage Selector Pills */}
          <div>
            <label className="block font-bold text-slate-800 mb-1.5">
              {L('Payment Milestone *', 'கட்டண நிலை *')}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  'TOKEN_ADVANCE',
                  'SALE_AGREEMENT_30',
                  'DEVELOPMENT_REGISTRATION_70',
                  'COMPLETED',
                ] as ErpMilestoneStageCode[]
              ).map((stage) => (
                <button
                  key={stage}
                  type="button"
                  onClick={() => handleStageSelect(stage)}
                  className={`p-2.5 rounded-xl border text-left font-bold cursor-pointer transition-all ${
                    payForm.payment_stage === stage
                      ? 'bg-[#064e3b] text-white border-[#064e3b]'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {stageLabel(stage)}
                </button>
              ))}
            </div>
          </div>

          {/* Payment Method Pills */}
          <div>
            <label className="block font-bold text-slate-800 mb-1.5">
              {L('Payment Mode *', 'செலுத்திய முறை *')}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PAYMENT_METHODS.map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => handleMethodSelect(pm.id)}
                  className={`px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${
                    payForm.payment_method === pm.id
                      ? 'bg-[#10b981] text-white border-[#059669]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {L(pm.en, pm.ta)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={L('Amount Received (₹) *', 'பெறப்பட்ட தொகை (₹) *')}
              type="number"
              value={payForm.amount}
              onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
              required
            />
            <Input
              label={L('Bank / UPI / UTR Reference *', 'வங்கி / UPI / UTR குறிப்பு எண் *')}
              value={payForm.transaction_reference}
              onChange={(e) => setPayForm({ ...payForm, transaction_reference: e.target.value })}
              required
            />
            <Input
              label={L('Bank Name (If Bank/Cheque)', 'வங்கி பெயர் (விருப்பம்)')}
              value={payForm.bank_name}
              onChange={(e) => setPayForm({ ...payForm, bank_name: e.target.value })}
            />
            <Input
              label={L('Remarks / Notes', 'குறிப்பு')}
              value={payForm.notes}
              onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
            />
          </div>

          {canVerify && (
            <label className="flex items-center gap-2 font-bold text-[#064e3b] cursor-pointer">
              <input
                type="checkbox"
                checked={payForm.autoVerify}
                onChange={(e) => setPayForm({ ...payForm, autoVerify: e.target.checked })}
              />
              <span>
                {L(
                  'I have checked this payment in the bank statement - verify now and issue the receipt',
                  'வங்கி அறிக்கையில் சரிபார்த்தேன் - இப்போதே சரிபார்த்து ரசீது வழங்கு'
                )}
              </span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowAddPayment(false)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button
              type="submit"
              variant="gold"
              leftIcon={<FileText className="w-4 h-4" />}
              isLoading={recordPaymentMutation.isPending}
            >
              {L('Save Payment', 'பணத்தைச் சேமி')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Branded Receipt Preview + PDF Download + One-Click WhatsApp Share */}
      <Modal
        isOpen={!!previewReceipt}
        onClose={() => setPreviewReceipt(null)}
        title={L('Branded Payment Receipt & WhatsApp Share', 'அதிகாரப்பூர்வ பண ரசீது & WhatsApp பகிர்வு')}
      >
        {previewReceipt && (
          <div className="space-y-4 text-xs">
            {/* Compact Official Preview Card */}
            <div className="rounded-2xl border-2 border-[#064e3b] overflow-hidden bg-white shadow-sm">
              <div className="bg-[#042017] text-white px-4 py-3 flex items-center justify-between border-b-2 border-[#10b981]">
                <div>
                  <div className="font-extrabold text-sm">SRI RAM CITY HOME DEVELOPERS</div>
                  <div className="text-[10px] text-emerald-200">
                     • Perundurai, Erode • +91 97916 66137
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#10b981] text-[#022c22] font-mono font-black text-[11px]">
                  {previewReceipt.receiptNumber}
                </span>
              </div>

              <div className="p-4 space-y-3">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-emerald-800">
                      {L('Amount Received', 'பெற்ற தொகை')}
                    </div>
                    <div className="text-xl font-black font-mono text-[#064e3b]">
                      {formatINR(previewReceipt.amount)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-900">{previewReceipt.paymentMethodLabel}</div>
                    <div className="font-mono text-[11px] text-slate-600">
                      Ref: {previewReceipt.transactionReference}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">{L('Buyer:', 'வாங்குநர்:')}</span>
                    <strong className="text-slate-900">{previewReceipt.buyerName}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">{L('Plot & Stage:', 'மனை & நிலை:')}</span>
                    <strong className="text-slate-900">
                      {previewReceipt.plotNumber} • {previewReceipt.paymentStageLabel}
                    </strong>
                  </div>
                </div>

                {previewReceipt.pendingBalance != null && (
                  <div className="flex justify-between pt-2 border-t border-slate-100 text-[11px] font-mono">
                    <span className="text-slate-600">
                      {L('Cumulative Paid:', 'செலுத்தியது:')} {formatINR(previewReceipt.totalPaid || 0)}
                    </span>
                    <span className="font-bold text-amber-800">
                      {L('Pending Balance:', 'மீதி:')} {formatINR(previewReceipt.pendingBalance)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* One-Click WhatsApp Preview Box */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="font-bold text-slate-700 flex items-center justify-between">
                <span>{L('WhatsApp Message Preview', 'WhatsApp செய்தி முன்னோட்டம்')}</span>
                <button
                  type="button"
                  onClick={() => handleCopyWhatsApp(previewReceipt)}
                  className="text-[#065f46] font-extrabold inline-flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{L('Copy Text', 'நகலெடு')}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap text-[11px] text-slate-700 font-sans leading-relaxed">
                {buildWhatsAppReceiptText(previewReceipt)}
              </pre>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                leftIcon={<MessageCircle className="w-4 h-4 text-emerald-700" />}
                onClick={() => openWhatsAppReceiptShare(previewReceipt)}
              >
                {L('Send via WhatsApp', 'WhatsApp அனுப்பு')}
              </Button>
              <Button
                variant="gold"
                leftIcon={<Printer className="w-4 h-4" />}
                onClick={() => printBrandedPaymentReceipt(previewReceipt)}
              >
                {L('Print / Download Receipt PDF', 'PDF ரசீது அச்சிடு / பதிவிறக்கு')}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
