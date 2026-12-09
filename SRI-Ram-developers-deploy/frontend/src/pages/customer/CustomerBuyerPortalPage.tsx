import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CheckCircle2,
  Droplets,
  ExternalLink,
  FileCheck2,
  FileText,
  FlaskConical,
  Home,
  IndianRupee,
  MapPin,
  MessageCircle,
  Plus,
  Printer,
  ShieldCheck,
  Sprout,
  Sun,
  UserCheck,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Badge, getStatusBadgeVariant } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ModuleBanner, ModuleKpiGrid, EnterpriseKpiItem } from '@/components/enterprise';
import { ErpSessionNotice } from '@/components/erp/ErpSessionNotice';
import {
  openWhatsAppReceiptShare,
  PaymentReceiptPayload,
} from '@/components/erp/receiptExport';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  buyersApi,
  documentsApi,
  financialApi,
  landAllocationApi,
  landApi,
  soilApi,
} from '@/services/api';
import { useErpLang } from '@/utils/erpI18n';
import { receiptIssued, receiptOrReference } from '@/utils/paymentReceipt';
import { formatDate, formatINR } from '@/utils/formatters';
import type {
  BuyerProfileRecord,
  ErpPlotRecord,
  EstateAddonRecord,
  PaymentRecordApi,
  PlotBookingRecord,
  SoilTestRequestRecord,
  VaultDocumentRecord,
} from '@/types/erp';
import { getAccessToken } from '../../services/session';

export type CustomerPortalTab = 'overview' | 'land' | 'payments' | 'vault' | 'estate';

interface CustomerBuyerPortalPageProps {
  defaultTab?: CustomerPortalTab;
}

export const CustomerBuyerPortalPage: React.FC<CustomerBuyerPortalPageProps> = ({
  defaultTab = 'overview',
}) => {
  const { user } = useAuth();
  const { L, isTa, language, statusLabel, stageLabel, methodLabel, docTypeLabel } = useErpLang();
  const toast = useToast();
  const queryClient = useQueryClient();
  const hasToken = Boolean(getAccessToken());

  const [activeTab, setActiveTab] = useState<CustomerPortalTab>(defaultTab);
  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  // Buyer Onboarding Modal
  const [showKycForm, setShowKycForm] = useState(false);
  const [kycForm, setKycForm] = useState({
    full_name: user?.name || '',
    father_or_spouse_name: '',
    mobile_number: user?.phone || '',
    email: user?.email || '',
    address: 'Perundurai, Erode District',
    aadhaar_number: '',
    pan_number: '',
  });

  // Self Payment Installment Submission Modal
  const [showSubmitPayment, setShowSubmitPayment] = useState(false);
  const [payForm, setPayForm] = useState({
    booking_id: '',
    payment_stage: 'TOKEN_ADVANCE',
    amount: '',
    payment_method: 'UPI',
    transaction_reference: '',
    bank_name: '',
    notes: '',
  });

  // Soil Test & Estate Add-on Request Modals
  const [showSoilRequest, setShowSoilRequest] = useState(false);
  const [soilForm, setSoilForm] = useState({
    booking_id: '',
    site_location: 'Chinna Madathupalayam, Perundurai',
    survey_number: '',
    test_category: 'COMBINED' as 'GEOTECHNICAL' | 'AGRO_SOIL_HEALTH' | 'COMBINED',
    purpose: 'Farmhouse & Fruit Plantation Soil Analysis',
  });

  const [showAddonRequest, setShowAddonRequest] = useState(false);
  const [addonForm, setAddonForm] = useState({
    booking_id: '',
    addon_type: 'FARMHOUSE_CONSTRUCTION' as
      | 'FARMHOUSE_CONSTRUCTION'
      | 'FRUIT_AGRO_PLANTATION'
      | 'DRIP_IRRIGATION'
      | 'SOLAR_SETUP',
    package_title: 'Eco Brick Farmhouse Unit (1 BHK)',
    estimated_cost: '850000',
    maintenance_notes: '',
  });

  // Backend Queries
  const { data: myProfileRes } = useQuery({
    queryKey: ['custMyProfile'],
    queryFn: () => buyersApi.getMyProfile(),
    enabled: hasToken,
    retry: 0,
  });

  const { data: bookingsRes, isLoading: bookingsLoading } = useQuery({
    queryKey: ['custMyBookings'],
    queryFn: () => landAllocationApi.getMyAllocations(),
    enabled: hasToken,
    retry: 0,
  });

  const { data: plotsRes } = useQuery({
    queryKey: ['custPlotsLookup'],
    queryFn: () => landApi.getLands({ limit: 100 }),
    retry: 0,
  });

  const { data: paymentsRes } = useQuery({
    queryKey: ['custMyPayments'],
    queryFn: () => financialApi.listPayments({ limit: 100 }),
    enabled: hasToken,
    retry: 0,
  });

  const { data: vaultRes } = useQuery({
    queryKey: ['custVaultDocs'],
    queryFn: () => documentsApi.listVault(),
    enabled: hasToken,
    retry: 0,
  });

  const { data: publicDocsRes } = useQuery({
    queryKey: ['custPublicDocs'],
    queryFn: () => documentsApi.getPublicApprovals(),
    retry: 0,
  });

  const { data: soilTestsRes } = useQuery({
    queryKey: ['custSoilTests'],
    queryFn: () => soilApi.getMySoilTests(),
    enabled: hasToken,
    retry: 0,
  });

  const { data: estateAddonsRes } = useQuery({
    queryKey: ['custEstateAddons'],
    queryFn: () => soilApi.listEstateAddons(),
    enabled: hasToken,
    retry: 0,
  });

  const hasProfile = Boolean(myProfileRes?.data?.has_profile);
  const buyerProfile: BuyerProfileRecord | null = myProfileRes?.data?.profile || null;
  const bookings: PlotBookingRecord[] = bookingsRes?.data || [];
  const plots: ErpPlotRecord[] = plotsRes?.data || [];
  const payments: PaymentRecordApi[] = paymentsRes?.data || [];
  const privateDocs: VaultDocumentRecord[] = vaultRes?.data || [];
  const publicDocs: VaultDocumentRecord[] = publicDocsRes?.data || [];
  const soilTests: SoilTestRequestRecord[] = soilTestsRes?.data || [];
  const estateAddons: EstateAddonRecord[] = estateAddonsRes?.data || [];

  const plotById = useMemo(() => {
    const m: Record<string, ErpPlotRecord> = {};
    for (const p of plots) m[p.id] = p;
    return m;
  }, [plots]);

  const bookingById = useMemo(() => {
    const m: Record<string, PlotBookingRecord> = {};
    for (const b of bookings) m[b.id] = b;
    return m;
  }, [bookings]);

  const allVaultDocs = useMemo(() => {
    const seen = new Set(privateDocs.map((d) => d.id));
    return [...privateDocs, ...publicDocs.filter((pd) => !seen.has(pd.id))];
  }, [privateDocs, publicDocs]);

  const financials = useMemo(() => {
    const active = bookings.filter((b) => String(b.booking_status).toUpperCase() !== 'CANCELLED');
    const totalCost = active.reduce((s, b) => s + Number(b.agreed_total_price || 0), 0);
    const amountPaid = active.reduce((s, b) => s + Number(b.total_paid_amount || 0), 0);
    const pendingBalance = active.reduce((s, b) => s + Number(b.pending_balance || 0), 0);
    const paidPercent = totalCost > 0 ? Math.min(100, Math.round((amountPaid / totalCost) * 100)) : 0;
    return { activeCount: active.length, totalCost, amountPaid, pendingBalance, paidPercent };
  }, [bookings]);

  const toReceipt = (p: PaymentRecordApi): PaymentReceiptPayload => {
    const bk = bookingById[p.booking_id];
    const plot = bk ? plotById[bk.plot_id] : undefined;
    return {
      receiptNumber: p.receipt_number || '',
      receiptDate: formatDate(p.payment_date || p.created_at),
      buyerName: buyerProfile?.full_name || user?.name || L('Buyer', 'வாங்குநர்'),
      buyerPhone: buyerProfile?.mobile_number || user?.phone || '',
      buyerCode: buyerProfile?.buyer_code || '',
      plotNumber: plot?.plot_number || '-',
      layoutName: plot?.layout_name || 'Sri Ram City Enclave',
      bookingNumber: bk?.booking_number || p.booking_id.slice(0, 8),
      paymentStageLabel: stageLabel(p.payment_stage),
      paymentMethodLabel: methodLabel(p.payment_method),
      transactionReference: p.transaction_reference,
      amount: Number(p.amount || 0),
      agreedTotal: bk ? Number(bk.agreed_total_price) : undefined,
      totalPaid: bk ? Number(bk.total_paid_amount) : undefined,
      pendingBalance: bk ? Number(bk.pending_balance) : undefined,
      statusLabel: statusLabel(p.status),
      notes: p.notes || undefined,
      isTa,
      lang: language,
    };
  };

  // Mutations
  const createKycMutation = useMutation({
    mutationFn: () =>
      buyersApi.createBuyer({
        full_name: kycForm.full_name.trim(),
        father_or_spouse_name: kycForm.father_or_spouse_name.trim(),
        mobile_number: kycForm.mobile_number.trim(),
        email: kycForm.email.trim() || undefined,
        address: kycForm.address.trim(),
        aadhaar_number: kycForm.aadhaar_number.trim(),
        pan_number: kycForm.pan_number.trim().toUpperCase() || undefined,
      }),
    onSuccess: () => {
      toast.success(L('Buyer KYC Profile Submitted', 'வாங்குநர் KYC பதிவு செய்யப்பட்டது'));
      setShowKycForm(false);
      queryClient.invalidateQueries({ queryKey: ['custMyProfile'] });
    },
    onError: (err: any) => toast.error(L('KYC Submission Failed', 'பதிவு தோல்வி'), err?.message),
  });

  const submitPaymentMutation = useMutation({
    mutationFn: () => {
      const bkId = payForm.booking_id || bookings[0]?.id;
      if (!bkId) throw new Error(L('No active booking found', 'செயலில் உள்ள முன்பதிவு இல்லை'));
      return financialApi.submitPayment({
        booking_id: bkId,
        payment_stage: payForm.payment_stage,
        amount: Number(payForm.amount),
        payment_method: payForm.payment_method,
        transaction_reference: payForm.transaction_reference.trim(),
        bank_name: payForm.bank_name.trim() || undefined,
        notes: payForm.notes.trim() || undefined,
      });
    },
    onSuccess: (res) => {
      // No receipt yet: it is issued only after Accounts verifies the payment.
      toast.success(
        L('Installment Payment Submitted', 'தவணைப் பணம் பதிவு செய்யப்பட்டது'),
        L(
          'Pending verification. Your receipt is issued after Accounts verifies it.',
          'சரிபார்ப்புக்கு காத்திருக்கிறது. சரிபார்த்த பின் ரசீது வழங்கப்படும்.'
        )
      );
      setShowSubmitPayment(false);
      queryClient.invalidateQueries({ queryKey: ['custMyPayments'] });
      queryClient.invalidateQueries({ queryKey: ['custMyBookings'] });
    },
    onError: (err: any) => toast.error(L('Submission Failed', 'பதிவு தோல்வி'), err?.message),
  });

  const openOfficialReceipt = async (p: PaymentRecordApi, mode: 'download' | 'print') => {
    try {
      await financialApi.openReceiptPdf(p.id, mode, p.receipt_number || 'receipt');
    } catch (err: any) {
      toast.error(L('Receipt unavailable', 'ரசீது கிடைக்கவில்லை'), err?.message);
    }
  };

  const requestSoilMutation = useMutation({
    mutationFn: () => {
      const bk = bookings.find((b) => b.id === soilForm.booking_id) || bookings[0];
      const plot = bk ? plotById[bk.plot_id] : undefined;
      return soilApi.submitSoilTest({
        customer_name: buyerProfile?.full_name || user?.name || 'Plot Buyer',
        customer_phone: buyerProfile?.mobile_number || user?.phone || '9791666137',
        customer_email: buyerProfile?.email || user?.email || undefined,
        site_location:
          soilForm.site_location.trim() ||
          (plot ? `${plot.layout_name} (${plot.plot_number})` : 'Perundurai'),
        survey_number: soilForm.survey_number.trim() || plot?.survey_number || undefined,
        test_category: soilForm.test_category,
        purpose: soilForm.purpose,
        booking_id: bk?.id,
        plot_id: plot?.id,
      });
    },
    onSuccess: () => {
      toast.success(L('Soil & Agro Analysis Requested', 'மண் பரிசோதனை கோரிக்கை பதிவு'));
      setShowSoilRequest(false);
      queryClient.invalidateQueries({ queryKey: ['custSoilTests'] });
    },
    onError: (err: any) => toast.error(L('Request Failed', 'கோரிக்கை தோல்வி'), err?.message),
  });

  const requestAddonMutation = useMutation({
    mutationFn: () => {
      const bk = bookings.find((b) => b.id === addonForm.booking_id) || bookings[0];
      return soilApi.createEstateAddon({
        booking_id: bk?.id,
        plot_id: bk?.plot_id,
        addon_type: addonForm.addon_type,
        package_title: addonForm.package_title.trim(),
        estimated_cost: Number(addonForm.estimated_cost || 0),
        maintenance_notes: addonForm.maintenance_notes.trim() || undefined,
      });
    },
    onSuccess: () => {
      toast.success(L('Estate Add-on Requested', 'பண்ணை வசதி கோரிக்கை சேர்க்கப்பட்டது'));
      setShowAddonRequest(false);
      queryClient.invalidateQueries({ queryKey: ['custEstateAddons'] });
    },
    onError: (err: any) => toast.error(L('Request Failed', 'தோல்வி'), err?.message),
  });

  const kpiItems: EnterpriseKpiItem[] = [
    {
      id: 'cust-plots',
      label: L('My Booked Plots', 'என் மனைகள்'),
      value: `${financials.activeCount}`,
      sub: buyerProfile?.buyer_code || L('Plot Buyer Account', 'வாங்குநர் கணக்கு'),
      icon: Building2,
      borderL: 'border-l-[#10b981]',
      iconWrap: 'bg-emerald-50 text-[#065f46]',
      onClick: () => setActiveTab('land'),
    },
    {
      id: 'cust-paid',
      label: L('Amount Paid', 'செலுத்திய தொகை'),
      value: formatINR(financials.amountPaid),
      sub: `${financials.paidPercent}% ${L('of total cost', 'மொத்த மதிப்பில்')}`,
      icon: CheckCircle2,
      borderL: 'border-l-emerald-600',
      iconWrap: 'bg-emerald-50 text-emerald-700',
      onClick: () => setActiveTab('payments'),
    },
    {
      id: 'cust-due',
      label: L('Pending Balance', 'மீதி நிலுவை'),
      value: formatINR(financials.pendingBalance),
      sub: `${L('Total:', 'மொத்தம்:')} ${formatINR(financials.totalCost)}`,
      icon: IndianRupee,
      borderL: 'border-l-amber-500',
      iconWrap: 'bg-amber-50 text-amber-700',
      onClick: () => setActiveTab('payments'),
    },
    {
      id: 'cust-estate',
      label: L('Managed Estate & Soil', 'பண்ணை & மண் வளம்'),
      value: `${estateAddons.length + soilTests.length}`,
      sub: `${estateAddons.length} ${L('projects', 'பணிகள்')} • ${soilTests.length} ${L('soil reports', 'அறிக்கைகள்')}`,
      icon: Sprout,
      borderL: 'border-l-[#064e3b]',
      iconWrap: 'bg-emerald-50 text-[#064e3b]',
      onClick: () => setActiveTab('estate'),
    },
  ];

  const addonIcon = (type: string) => {
    if (type === 'DRIP_IRRIGATION') return <Droplets className="w-4 h-4 text-emerald-600" />;
    if (type === 'SOLAR_SETUP') return <Sun className="w-4 h-4 text-amber-600" />;
    if (type === 'FARMHOUSE_CONSTRUCTION') return <Home className="w-4 h-4 text-[#064e3b]" />;
    return <Sprout className="w-4 h-4 text-emerald-700" />;
  };

  return (
    <div className="space-y-6 page-transition">
      <ErpSessionNotice />

      <ModuleBanner
        icon={<UserCheck className="w-6 h-6" />}
        title={`${L('Welcome,', 'நல்வரவு,')} ${buyerProfile?.full_name || user?.name || L('Buyer', 'வாங்குநர்')}`}
        subtitle={L(
          'Track your booked plot, milestone payment receipts, verified documents, and managed farmland development.',
          'உங்கள் மனை விபரம், தவணைப் பணம் & PDF ரசீதுகள், ஆவணங்கள் மற்றும் பண்ணை வளர்ச்சி நிலையைப் பார்க்கவும்.'
        )}
        extraActions={
          !hasProfile && hasToken ? (
            <Button
              variant="gold"
              size="sm"
              leftIcon={<ShieldCheck className="w-4 h-4" />}
              onClick={() => setShowKycForm(true)}
            >
              {L('Complete Buyer KYC', 'KYC பதிவு செய்க')}
            </Button>
          ) : undefined
        }
      />

      {/* Mobile-Friendly Quick Tabs */}
      <div className="bg-white p-2.5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap gap-1.5">
        {(
          [
            { id: 'overview', en: 'Overview', ta: 'முகப்பு' },
            { id: 'land', en: 'My Booked Plot', ta: 'என் மனை' },
            { id: 'payments', en: 'Payments & PDF Receipts', ta: 'பணம் & ரசீது PDF' },
            { id: 'vault', en: 'Document Vault', ta: 'ஆவணப் பெட்டகம்' },
            { id: 'estate', en: 'Farmland & Soil Tracker', ta: 'பண்ணை & மண் வளம்' },
          ] as Array<{ id: CustomerPortalTab; en: string; ta: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#064e3b] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {L(tab.en, tab.ta)}
          </button>
        ))}
      </div>

      {/* Onboarding Prompt Banner if Buyer KYC is incomplete */}
      {hasToken && !hasProfile && (
        <Card className="p-5 border-amber-300 bg-amber-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-extrabold text-amber-950">
              {L('Complete Your Buyer KYC Profile', 'உங்கள் வாங்குநர் KYC விவரத்தை நிறைவு செய்யவும்')}
            </h3>
            <p className="text-xs text-amber-900 mt-0.5">
              {L(
                'Link your Aadhaar & PAN profile so your plot bookings, payment receipts, and Sale Deeds appear here.',
                'உங்கள் மனை முன்பதிவுகள், ரசீதுகள் மற்றும் பத்திரங்களைக் காண ஆதார் & PAN விவரங்களைப் பதிவு செய்யவும்.'
              )}
            </p>
          </div>
          <Button variant="gold" size="sm" onClick={() => setShowKycForm(true)}>
            {L('Add KYC Details', 'KYC விபரம் சேர்')}
          </Button>
        </Card>
      )}

      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <ModuleKpiGrid items={kpiItems} />

          {/* Payment Progress Card */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-black uppercase tracking-wide text-slate-950">
                  {L('Plot Purchase & Payment Progress', 'மனை வாங்கும் பணம் செலுத்திய நிலை')}
                </h2>
                <p className="text-xs text-slate-500">
                  {L(
                    'Real-time payment progress across your active TNRERA plot bookings.',
                    'உங்கள் மனை முன்பதிவுக்கான மொத்த விலை மற்றும் செலுத்திய தொகை விபரம்.'
                  )}
                </p>
              </div>
              <span className="font-mono font-black text-lg text-[#064e3b]">
                {financials.paidPercent}% {L('Paid', 'செலுத்தப்பட்டது')}
              </span>
            </div>

            <div className="h-4 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
              <div
                className="h-full bg-gradient-to-r from-[#10b981] to-[#064e3b] transition-all duration-500 rounded-full"
                style={{ width: `${financials.paidPercent}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-sans text-slate-500 block">
                  {L('Total Agreed Cost', 'மொத்த மனை விலை')}
                </span>
                <strong className="text-base text-slate-950">{formatINR(financials.totalCost)}</strong>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-[11px] font-sans text-emerald-800 block">
                  {L('Verified Paid Amount', 'செலுத்திய தொகை')}
                </span>
                <strong className="text-base text-[#064e3b]">{formatINR(financials.amountPaid)}</strong>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                <span className="text-[11px] font-sans text-amber-800 block">
                  {L('Pending Balance Due', 'மீதி செலுத்த வேண்டியது')}
                </span>
                <strong className="text-base text-amber-900">
                  {formatINR(financials.pendingBalance)}
                </strong>
              </div>
            </div>
          </Card>

          {/* Latest Booked Plot & Quick Receipt List */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-wide text-slate-950">
                  {L('Booked Plot Summary', 'முன்பதிவு செய்த மனை விபரம்')}
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('land')}
                  className="text-xs font-bold text-[#065f46] hover:underline cursor-pointer"
                >
                  {L('Full Details', 'முழு விபரம்')} →
                </button>
              </div>
              {bookings.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  {L(
                    'No plot bookings linked yet. Browse plots or contact our Perundurai sales desk.',
                    'இதுவரை மனை முன்பதிவு இல்லை. விற்பனை மையத்தைத் தொடர்பு கொள்ளவும்.'
                  )}
                </p>
              ) : (
                bookings.slice(0, 2).map((bk) => {
                  const plot = plotById[bk.plot_id];
                  return (
                    <div
                      key={bk.id}
                      className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-black text-[#042017] text-sm">
                          {plot?.plot_number || bk.booking_number}
                        </span>
                        <Badge variant={getStatusBadgeVariant(bk.booking_status)} size="sm">
                          {statusLabel(bk.booking_status)}
                        </Badge>
                      </div>
                      <div className="font-bold text-slate-800">
                        {plot?.layout_name || 'Sri Ram City Enclave'}
                      </div>
                      <div className="text-slate-600 font-mono text-[11px]">
                        Sy: {plot?.survey_number || '-'} •{' '}
                        {plot ? `${Number(plot.area_sqft).toLocaleString('en-IN')} Sq.Ft` : ''} •{' '}
                        DTCP: {plot?.dtcp_approval_number || 'Not provided'}
                      </div>
                    </div>
                  );
                })
              )}
            </Card>

            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-wide text-slate-950">
                  {L('Recent PDF Receipts', 'சமீபத்திய ரசீதுகள்')}
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('payments')}
                  className="text-xs font-bold text-[#065f46] hover:underline cursor-pointer"
                >
                  {L('All Receipts', 'அனைத்து ரசீதுகள்')} →
                </button>
              </div>
              {payments.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  {L('No payment receipts recorded yet.', 'பணம் செலுத்திய ரசீதுகள் இல்லை.')}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {payments.slice(0, 3).map((p) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-black text-slate-900 truncate">
                          {receiptOrReference(p)}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {stageLabel(p.payment_stage)} • {formatINR(Number(p.amount))}
                        </div>
                      </div>
                      {receiptIssued(p) ? (
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={<Printer className="w-3.5 h-3.5" />}
                          onClick={() => openOfficialReceipt(p, 'download')}
                        >
                          PDF
                        </Button>
                      ) : (
                        <span className="text-[11px] font-semibold text-amber-700 whitespace-nowrap">
                          {statusLabel(p.status)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB: MY BOOKED PLOTS */}
      {activeTab === 'land' && (
        <div className="space-y-4">
          {bookingsLoading ? (
            <Card className="p-10 text-center text-xs text-slate-500">
              {L('Loading your plot bookings...', 'மனை விபரங்கள் ஏற்றப்படுகிறது...')}
            </Card>
          ) : bookings.length === 0 ? (
            <Card className="p-10 text-center text-xs text-slate-500 space-y-2">
              <MapPin className="w-8 h-8 mx-auto text-emerald-600" />
              <div className="font-bold text-slate-800 text-sm">
                {L('No Booked Plots Yet', 'முன்பதிவு செய்த மனைகள் இல்லை')}
              </div>
              <p>
                {L(
                  'Once you block or book a plot at Sri Ram City, full survey, DTCP & TNRERA specifications will appear here.',
                  'மனை முன்பதிவு செய்தவுடன் சர்வே எண், DTCP & TNRERA விவரங்கள் இங்கே தோன்றும்.'
                )}
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {bookings.map((bk) => {
                const plot = plotById[bk.plot_id];
                const pct =
                  Number(bk.agreed_total_price) > 0
                    ? Math.round(
                        (Number(bk.total_paid_amount) / Number(bk.agreed_total_price)) * 100
                      )
                    : 0;
                return (
                  <Card key={bk.id} className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="font-mono text-xs font-bold text-[#065f46]">
                          {bk.booking_number}
                        </span>
                        <h3 className="font-serif text-xl font-black text-[#042017]">
                          {plot?.plot_number || L('Booked Plot', 'மனை')} — {plot?.layout_name || 'Sri Ram City'}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {plot?.village || 'Perundurai'} • {L('Booked:', 'தேதி:')} {formatDate(bk.booking_date)}
                        </p>
                      </div>
                      <Badge variant={getStatusBadgeVariant(bk.booking_status)} size="md">
                        {statusLabel(bk.booking_status)}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="text-[10px] text-slate-500 block">{L('Area (Sq.Ft)', 'பரப்பளவு')}</span>
                        <strong className="font-mono text-slate-900">
                          {plot ? `${Number(plot.area_sqft).toLocaleString('en-IN')} Sq.Ft` : '-'}
                        </strong>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="text-[10px] text-slate-500 block">{L('Survey Number', 'சர்வே எண்')}</span>
                        <strong className="font-mono text-slate-900">{plot?.survey_number || '-'}</strong>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="text-[10px] text-slate-500 block">{L('Facing & Road', 'திசை & சாலை')}</span>
                        <strong className="text-slate-900">
                          {plot ? `${plot.facing_direction} • ${plot.road_width_ft}ft` : '-'}
                        </strong>
                      </div>
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                        <span className="text-[10px] text-emerald-800 block">DTCP Sanction</span>
                        <strong className="font-mono text-[11px] text-[#042017]">
                          {plot?.dtcp_approval_number || 'Not provided'}
                        </strong>
                      </div>
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 col-span-2">
                        <span className="text-[10px] text-emerald-800 block">TNRERA Registration</span>
                        <strong className="font-mono text-[11px] text-[#042017]">
                          {plot?.tnrera_registration_number || 'Not provided'}
                        </strong>
                      </div>
                    </div>

                    {/* Conveyance Deed Details */}
                    {(bk.sale_agreement_number || bk.patta_number || bk.sale_deed_number) && (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1 font-mono">
                        {bk.sale_agreement_number && (
                          <div>Sale Agreement: {bk.sale_agreement_number}</div>
                        )}
                        {bk.patta_number && <div>Patta No: {bk.patta_number}</div>}
                        {bk.sale_deed_number && (
                          <div className="text-[#065f46] font-bold">
                            Sale Deed: {bk.sale_deed_number} ({bk.sub_registrar_office || 'SRO Perundurai'})
                          </div>
                        )}
                      </div>
                    )}

                    {/* Mini Payment Progress */}
                    <div className="space-y-1.5 pt-2 border-t border-slate-100 text-xs">
                      <div className="flex justify-between font-bold">
                        <span>{L('Payment Completion', 'பணம் செலுத்திய நிலை')}</span>
                        <span className="font-mono text-[#064e3b]">{pct}%</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-[#10b981] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] font-mono text-slate-600">
                        <span>{L('Paid:', 'செலுத்தியது:')} {formatINR(Number(bk.total_paid_amount))}</span>
                        <span>{L('Due:', 'மீதி:')} {formatINR(Number(bk.pending_balance))}</span>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: PAYMENTS, PROGRESS BAR & DOWNLOADABLE PDF RECEIPTS */}
      {activeTab === 'payments' && (
        <div className="space-y-6">
          <Card className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-black uppercase text-slate-950">
                  {L('Milestone Payment Progress', 'தவணைப் பணம் செலுத்திய நிலை')}
                </h2>
                <p className="text-xs text-slate-500">
                  {L('Total Cost:', 'மொத்த விலை:')} {formatINR(financials.totalCost)} •{' '}
                  {L('Paid:', 'செலுத்தியது:')} {formatINR(financials.amountPaid)} •{' '}
                  {L('Pending:', 'நிலுவை:')} {formatINR(financials.pendingBalance)}
                </p>
              </div>
              {financials.pendingBalance > 0 && (
                <Button
                  variant="gold"
                  size="sm"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => {
                    const firstOpen =
                      bookings.find((b) => Number(b.pending_balance) > 0) || bookings[0];
                    if (firstOpen) {
                      setPayForm((p) => ({
                        ...p,
                        booking_id: firstOpen.id,
                        amount: String(Number(firstOpen.pending_balance)),
                      }));
                    }
                    setShowSubmitPayment(true);
                  }}
                >
                  {L('Submit Payment Slip', 'பணப் பரிமாற்றம் சமர்ப்பி')}
                </Button>
              )}
            </div>

            <div className="h-3.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
              <div
                className="h-full bg-gradient-to-r from-[#10b981] to-[#064e3b] rounded-full"
                style={{ width: `${financials.paidPercent}%` }}
              />
            </div>

            {/* Stage Milestones Breakdown per Booking */}
            {bookings.map((bk) => {
              const plot = plotById[bk.plot_id];
              return (
                <div key={bk.id} className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="text-xs font-extrabold text-[#064e3b]">
                    {plot?.plot_number || bk.booking_number} ({bk.booking_number})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {(bk.milestones || []).map((ms) => (
                      <div
                        key={ms.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-slate-900">{stageLabel(ms.stage_code)}</span>
                          <Badge variant={getStatusBadgeVariant(ms.status)} size="sm">
                            {statusLabel(ms.status)}
                          </Badge>
                        </div>
                        <div className="text-[11px] font-mono text-slate-600">
                          {L('Due:', 'மொத்தம்:')} {formatINR(Number(ms.due_amount))} •{' '}
                          {L('Paid:', 'செலுத்தியது:')} {formatINR(Number(ms.paid_amount))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </Card>

          {/* Installment Receipt History */}
          <Card className="p-0 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                {L('Installment Payment Receipts (PDF Download)', 'தவணைப் பண ரசீதுகள் (PDF)')}
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-black uppercase text-slate-600 bg-slate-50/70">
                    <th className="py-3 px-4">{L('Receipt No & Date', 'ரசீது எண் & தேதி')}</th>
                    <th className="py-3 px-4">{L('Stage & Method', 'நிலை & முறை')}</th>
                    <th className="py-3 px-4 text-right">{L('Amount (₹)', 'தொகை (₹)')}</th>
                    <th className="py-3 px-4">{L('Status', 'நிலை')}</th>
                    <th className="py-3 px-4">{L('Download PDF', 'PDF பதிவிறக்கு')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-500">
                        {L('No payment receipts recorded yet.', 'பணம் செலுத்திய ரசீதுகள் இல்லை.')}
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => {
                      const receipt = toReceipt(p);
                      return (
                        <tr key={p.id} className="hover:bg-emerald-50/30">
                          <td className="py-3 px-4">
                            <div className="font-mono font-black text-slate-950">{receiptOrReference(p)}</div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {formatDate(p.payment_date || p.created_at)}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-800">{stageLabel(p.payment_stage)}</div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {methodLabel(p.payment_method)} • {p.transaction_reference}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-black text-[#064e3b]">
                            {formatINR(Number(p.amount))}
                          </td>
                          <td className="py-3 px-4">
                            <Badge variant={getStatusBadgeVariant(p.status)} size="sm">
                              {statusLabel(p.status)}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {receiptIssued(p) ? (
                              <div className="flex gap-1.5">
                                <Button
                                  variant="gold"
                                  size="sm"
                                  leftIcon={<Printer className="w-3.5 h-3.5" />}
                                  onClick={() => openOfficialReceipt(p, 'download')}
                                >
                                  {L('Download PDF', 'PDF ரசீது')}
                                </Button>
                                <button
                                  type="button"
                                  onClick={() => openOfficialReceipt(p, 'print')}
                                  className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-bold text-[11px] cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  {L('Print', 'அச்சிடு')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openWhatsAppReceiptShare(receipt)}
                                  className="px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-[11px] cursor-pointer inline-flex items-center gap-1"
                                >
                                  <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                                  WhatsApp
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-500">
                                {L('Receipt is issued after verification', 'சரிபார்த்த பின் ரசீது வழங்கப்படும்')}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB: DOCUMENT VAULT (KYC, SALE AGREEMENT, PATTA/EC, DTCP, SALE DEED) */}
      {activeTab === 'vault' && (
        <div className="space-y-6">
          {buyerProfile && (
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-mono font-bold text-[#065f46]">
                    {buyerProfile.buyer_code}
                  </span>
                  <h3 className="text-base font-black text-slate-950">{buyerProfile.full_name}</h3>
                  <p className="text-xs text-slate-600">
                    {buyerProfile.mobile_number} • Aadhaar: {buyerProfile.aadhaar_number} • PAN:{' '}
                    {buyerProfile.pan_number || '-'}
                  </p>
                </div>
                <Badge variant={getStatusBadgeVariant(buyerProfile.kyc_status)} size="md">
                  KYC: {statusLabel(buyerProfile.kyc_status)}
                </Badge>
              </div>
            </Card>
          )}

          <Card className="p-0 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#065f46]" />
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                  {L(
                    'My Verified KYC, Sale Agreements & Registration Documents',
                    'சரிபார்க்கப்பட்ட KYC, விற்பனை ஒப்பந்தம் & பத்திர ஆவணங்கள்'
                  )}
                </h3>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-black uppercase text-slate-600 bg-slate-50/70">
                    <th className="py-3 px-4">{L('Document', 'ஆவணம்')}</th>
                    <th className="py-3 px-4">{L('Reference No', 'குறிப்பு எண்')}</th>
                    <th className="py-3 px-4">{L('Authority & Date', 'அதிகாரி & தேதி')}</th>
                    <th className="py-3 px-4">{L('Status', 'நிலை')}</th>
                    <th className="py-3 px-4">{L('Download / View', 'பதிவிறக்கு / திற')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {allVaultDocs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-500">
                        {L('No documents uploaded to your vault yet.', 'ஆவணப் பெட்டகத்தில் ஆவணங்கள் இல்லை.')}
                      </td>
                    </tr>
                  ) : (
                    allVaultDocs.map((doc) => (
                      <tr key={doc.id} className="hover:bg-emerald-50/30">
                        <td className="py-3 px-4">
                          <div className="font-extrabold text-slate-950">{doc.title}</div>
                          <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-[#065f46]">
                            {docTypeLabel(doc.document_type)}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-800">
                          {doc.approval_number}
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-800 font-semibold">{doc.issuing_authority}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {doc.document_date ? formatDate(doc.document_date) : formatDate(doc.created_at)}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={getStatusBadgeVariant(doc.verification_status)} size="sm">
                            {statusLabel(doc.verification_status)}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          {doc.file_url.startsWith('http') || doc.file_url.startsWith('/') ? (
                            <a
                              href={doc.file_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#064e3b] text-white font-bold text-[11px] hover:brightness-110"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>{L('Open Document', 'ஆவணம் திற')}</span>
                            </a>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-[11px]">
                              <FileText className="w-3.5 h-3.5" /> {doc.file_url}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB: MANAGED FARMLAND / FARMHOUSE PROGRESS TRACKER */}
      {activeTab === 'estate' && (
        <div className="space-y-6">
          {/* Action Header */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-black uppercase text-slate-950">
                {L('Managed Farmland, Soil Lab & Farmhouse Tracker', 'பண்ணை நிலம், மண் வளம் & பண்ணை வீடு கண்காணிப்பு')}
              </h2>
              <p className="text-xs text-slate-600">
                {L(
                  'Live soil health lab values alongside fruit/agro plantation, drip irrigation, solar setup, and farmhouse construction milestones.',
                  'உங்கள் மனையின் மண் வள அறிக்கை மற்றும் பண்ணை வீடு, சொட்டு நீர், பழத் தோட்டம் & சோலார் பணிகளின் முன்னேற்றம்.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<FlaskConical className="w-3.5 h-3.5" />}
                onClick={() => setShowSoilRequest(true)}
              >
                {L('Request Soil Test', 'மண் பரிசோதனை கோருக')}
              </Button>
              <Button
                variant="gold"
                size="sm"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setShowAddonRequest(true)}
              >
                {L('Request Estate Add-on', 'பண்ணை வசதி சேர்')}
              </Button>
            </div>
          </div>

          {/* Soil Health & Geotechnical Metrics */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#064e3b] font-black text-xs uppercase tracking-wider">
              <FlaskConical className="w-4 h-4" />
              <span>{L('Soil Test & Geotechnical / Agro Lab Metrics', 'மண் பரிசோதனை & வேளாண் வள அளவீடுகள்')}</span>
            </div>

            {soilTests.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                {L(
                  'No plot soil lab reports yet. Click "Request Soil Test" above to schedule a sample inspection.',
                  'இதுவரை மண் பரிசோதனை அறிக்கை இல்லை. மேலே உள்ள பொத்தானை அழுத்தி மண் பரிசோதனை கோரலாம்.'
                )}
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {soilTests.map((st) => (
                  <div
                    key={st.id}
                    className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-extrabold text-slate-950">{st.site_location}</div>
                        <div className="text-[11px] font-mono text-slate-600">
                          {st.test_category} • {st.survey_number || 'Survey Pending'}
                        </div>
                      </div>
                      <Badge
                        variant={getStatusBadgeVariant(st.soil_health_grade || st.status)}
                        size="sm"
                      >
                        {st.soil_health_grade ? statusLabel(st.soil_health_grade) : statusLabel(st.status)}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                      <div className="p-2 rounded-lg bg-white border border-slate-200">
                        <span className="text-slate-500 block font-sans">pH Level</span>
                        <strong className="text-[#064e3b]">{st.ph_level ?? '-'}</strong>
                      </div>
                      <div className="p-2 rounded-lg bg-white border border-slate-200">
                        <span className="text-slate-500 block font-sans">SBC (kN/m²)</span>
                        <strong className="text-[#064e3b]">
                          {st.bearing_capacity_measured || '-'}
                        </strong>
                      </div>
                      <div className="p-2 rounded-lg bg-white border border-slate-200">
                        <span className="text-slate-500 block font-sans">Org Carbon %</span>
                        <strong className="text-[#064e3b]">{st.organic_carbon_percent ?? '-'}</strong>
                      </div>
                      <div className="p-2 rounded-lg bg-white border border-slate-200 col-span-3">
                        <span className="text-slate-500 block font-sans">NPK (kg/ha) & EC</span>
                        <strong className="text-slate-900">
                          N: {st.nitrogen_kg_ha ?? '-'} • P: {st.phosphorus_kg_ha ?? '-'} • K:{' '}
                          {st.potassium_kg_ha ?? '-'} • EC: {st.electrical_conductivity ?? '-'}
                        </strong>
                      </div>
                    </div>

                    {st.recommended_crops && (
                      <div className="text-[11px] text-emerald-950 bg-white/90 p-2.5 rounded-xl border border-emerald-200">
                        <strong>{L('Recommended Crops:', 'பரிந்துரைக்கப்படும் பயிர்கள்:')}</strong>{' '}
                        {st.recommended_crops}
                      </div>
                    )}
                    {st.engineer_recommendations && (
                      <div className="text-[11px] text-slate-700">
                        <strong>{L('Engineer Notes:', 'பொறியாளர் குறிப்பு:')}</strong>{' '}
                        {st.engineer_recommendations}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Managed Estate Development Milestones (Farmhouse, Plantation, Drip Irrigation, Solar) */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#064e3b] font-black text-xs uppercase tracking-wider">
              <Sprout className="w-4 h-4" />
              <span>
                {L(
                  'Plantation, Drip Irrigation, Solar & Farmhouse Milestones',
                  'பழத் தோட்டம், சொட்டு நீர், சோலார் & பண்ணை வீடு முன்னேற்றம்'
                )}
              </span>
            </div>

            {estateAddons.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                {L(
                  'No managed farmland or farmhouse packages active yet. Click "Request Estate Add-on" to get started.',
                  'இதுவரை பண்ணை மேம்பாட்டுப் பணிகள் எதுவும் தொடங்கவில்லை. மேலே உள்ள பொத்தானை அழுத்தித் தொடங்கவும்.'
                )}
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {estateAddons.map((addon) => (
                  <div
                    key={addon.id}
                    className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                          {addonIcon(addon.addon_type)}
                        </span>
                        <div>
                          <div className="font-mono text-[10px] font-bold text-[#065f46]">
                            {addon.addon_code} • {statusLabel(addon.addon_type)}
                          </div>
                          <div className="font-extrabold text-slate-950 text-sm">
                            {addon.package_title}
                          </div>
                        </div>
                      </div>
                      <Badge variant={getStatusBadgeVariant(addon.milestone_status)} size="sm">
                        {statusLabel(addon.milestone_status)}
                      </Badge>
                    </div>

                    <div>
                      <div className="flex justify-between font-bold text-slate-700 mb-1">
                        <span>{L('Work Progress', 'பணி முன்னேற்றம்')}</span>
                        <span className="font-mono text-[#064e3b]">{addon.completion_percent}%</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-[#10b981] rounded-full transition-all"
                          style={{ width: `${addon.completion_percent}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex justify-between text-[11px] font-mono text-slate-600 pt-1 border-t border-slate-100">
                      <span>
                        {L('Est. Package:', 'மதிப்பீடு:')} {formatINR(Number(addon.estimated_cost || 0))}
                      </span>
                      <span>
                        {addon.target_completion_date
                          ? `${L('Target:', 'இலக்கு:')} ${formatDate(addon.target_completion_date)}`
                          : formatDate(addon.created_at)}
                      </span>
                    </div>

                    {addon.maintenance_notes && (
                      <div className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                        {addon.maintenance_notes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* MODAL: Buyer Self KYC Onboarding */}
      <Modal
        isOpen={showKycForm}
        onClose={() => setShowKycForm(false)}
        title={L('Complete Plot Buyer KYC Profile', 'வாங்குநர் KYC விவரப் பதிவு')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createKycMutation.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={L('Full Name *', 'முழு பெயர் *')}
              value={kycForm.full_name}
              onChange={(e) => setKycForm({ ...kycForm, full_name: e.target.value })}
              required
            />
            <Input
              label={L('Father / Spouse Name *', 'தந்தை / கணவர் பெயர் *')}
              value={kycForm.father_or_spouse_name}
              onChange={(e) => setKycForm({ ...kycForm, father_or_spouse_name: e.target.value })}
              required
            />
            <Input
              label={L('10-Digit Mobile *', 'கைபேசி எண் *')}
              value={kycForm.mobile_number}
              onChange={(e) => setKycForm({ ...kycForm, mobile_number: e.target.value })}
              required
            />
            <Input
              label={L('12-Digit Aadhaar *', 'ஆதார் எண் *')}
              value={kycForm.aadhaar_number}
              onChange={(e) => setKycForm({ ...kycForm, aadhaar_number: e.target.value })}
              required
            />
            <Input
              label={L('PAN Number', 'PAN எண்')}
              value={kycForm.pan_number}
              onChange={(e) => setKycForm({ ...kycForm, pan_number: e.target.value })}
            />
            <Input
              label={L('Email', 'மின்னஞ்சல்')}
              type="email"
              value={kycForm.email}
              onChange={(e) => setKycForm({ ...kycForm, email: e.target.value })}
            />
          </div>
          <Input
            label={L('Address *', 'முகவரி *')}
            value={kycForm.address}
            onChange={(e) => setKycForm({ ...kycForm, address: e.target.value })}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowKycForm(false)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button type="submit" variant="gold" isLoading={createKycMutation.isPending}>
              {L('Save KYC Profile', 'சேமி')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Customer Submit Installment Payment */}
      <Modal
        isOpen={showSubmitPayment}
        onClose={() => setShowSubmitPayment(false)}
        title={L('Submit Installment Payment Slip', 'தவணைப் பணம் செலுத்திய விபரம்')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitPaymentMutation.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block font-bold text-slate-800 mb-1">
              {L('Plot Booking *', 'மனை முன்பதிவு *')}
            </label>
            <select
              value={payForm.booking_id}
              onChange={(e) => setPayForm({ ...payForm, booking_id: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              required
            >
              {bookings
                .filter((b) => Number(b.pending_balance) > 0)
                .map((bk) => (
                  <option key={bk.id} value={bk.id}>
                    {bk.booking_number} ({L('Due:', 'நிலுவை:')} ₹
                    {Number(bk.pending_balance).toLocaleString('en-IN')})
                  </option>
                ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                {L('Milestone Stage', 'கட்டண நிலை')}
              </label>
              <select
                value={payForm.payment_stage}
                onChange={(e) => setPayForm({ ...payForm, payment_stage: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="TOKEN_ADVANCE">{stageLabel('TOKEN_ADVANCE')}</option>
                <option value="SALE_AGREEMENT_30">{stageLabel('SALE_AGREEMENT_30')}</option>
                <option value="DEVELOPMENT_REGISTRATION_70">
                  {stageLabel('DEVELOPMENT_REGISTRATION_70')}
                </option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                {L('Payment Mode', 'செலுத்திய முறை')}
              </label>
              <select
                value={payForm.payment_method}
                onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="UPI">UPI</option>
                <option value="NEFT">NEFT</option>
                <option value="IMPS">IMPS</option>
                <option value="RTGS">RTGS</option>
                <option value="CHEQUE">{L('Cheque', 'காசோலை')}</option>
              </select>
            </div>
            <Input
              label={L('Amount (₹) *', 'தொகை (₹) *')}
              type="number"
              value={payForm.amount}
              onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
              required
            />
            <Input
              label={L('UTR / Reference Number *', 'UTR / குறிப்பு எண் *')}
              value={payForm.transaction_reference}
              onChange={(e) => setPayForm({ ...payForm, transaction_reference: e.target.value })}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowSubmitPayment(false)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button type="submit" variant="gold" isLoading={submitPaymentMutation.isPending}>
              {L('Submit Receipt for Verification', 'சரிபார்ப்புக்கு அனுப்பு')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Request Soil Test */}
      <Modal
        isOpen={showSoilRequest}
        onClose={() => setShowSoilRequest(false)}
        title={L('Request Soil Health & Engineering Test', 'மண் வளப் பரிசோதனை கோரிக்கை')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            requestSoilMutation.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <Input
            label={L('Plot Location / Layout *', 'மனை இடம் / திட்டம் *')}
            value={soilForm.site_location}
            onChange={(e) => setSoilForm({ ...soilForm, site_location: e.target.value })}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={L('Survey Number', 'சர்வே எண்')}
              value={soilForm.survey_number}
              onChange={(e) => setSoilForm({ ...soilForm, survey_number: e.target.value })}
            />
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                {L('Test Category', 'பரிசோதனை வகை')}
              </label>
              <select
                value={soilForm.test_category}
                onChange={(e) =>
                  setSoilForm({ ...soilForm, test_category: e.target.value as any })
                }
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="COMBINED">{L('Combined Civil + Agro', 'கட்டுமானம் + வேளாண்மை')}</option>
                <option value="AGRO_SOIL_HEALTH">{L('Agro Soil Health (NPK/pH)', 'வேளாண் மண் வளம்')}</option>
                <option value="GEOTECHNICAL">{L('Geotechnical Bearing Test', 'கட்டுமான மண் உறுதி')}</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowSoilRequest(false)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button type="submit" variant="gold" isLoading={requestSoilMutation.isPending}>
              {L('Submit Request', 'கோரிக்கை அனுப்பு')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Request Managed Estate Add-on */}
      <Modal
        isOpen={showAddonRequest}
        onClose={() => setShowAddonRequest(false)}
        title={L('Request Farmland / Farmhouse Package', 'பண்ணை வீடு / தோட்ட வசதி கோரிக்கை')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            requestAddonMutation.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block font-bold text-slate-800 mb-1">
              {L('Package Type', 'வசதி வகை')}
            </label>
            <select
              value={addonForm.addon_type}
              onChange={(e) => setAddonForm({ ...addonForm, addon_type: e.target.value as any })}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
            >
              <option value="FARMHOUSE_CONSTRUCTION">{statusLabel('FARMHOUSE_CONSTRUCTION')}</option>
              <option value="FRUIT_AGRO_PLANTATION">{statusLabel('FRUIT_AGRO_PLANTATION')}</option>
              <option value="DRIP_IRRIGATION">{statusLabel('DRIP_IRRIGATION')}</option>
              <option value="SOLAR_SETUP">{statusLabel('SOLAR_SETUP')}</option>
            </select>
          </div>
          <Input
            label={L('Package Title *', 'பணியின் தலைப்பு *')}
            value={addonForm.package_title}
            onChange={(e) => setAddonForm({ ...addonForm, package_title: e.target.value })}
            required
          />
          <Input
            label={L('Estimated Budget (₹)', 'தோராய மதிப்பீடு (₹)')}
            type="number"
            value={addonForm.estimated_cost}
            onChange={(e) => setAddonForm({ ...addonForm, estimated_cost: e.target.value })}
          />
          <Input
            label={L('Notes / Tree Varieties / Plan', 'குறிப்புகள்')}
            value={addonForm.maintenance_notes}
            onChange={(e) => setAddonForm({ ...addonForm, maintenance_notes: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowAddonRequest(false)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button type="submit" variant="gold" isLoading={requestAddonMutation.isPending}>
              {L('Request Package', 'சேர்க்க')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
