import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CheckCircle2,
  FileCheck2,
  FileText,
  IndianRupee,
  LayoutGrid,
  List,
  Lock,
  Plus,
  Search,
  UserPlus,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Badge, getStatusBadgeVariant } from '@/components/common/Badge';
import { Input } from '@/components/common/Input';
import { ModuleBanner, Button, Modal } from '@/components/portal';
import { ErpSessionNotice } from '@/components/erp/ErpSessionNotice';
import {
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
  partnersApi,
} from '@/services/api';
import {
  isAdminRole,
  isBackofficeRole,
  isFinanceRole,
  normalizeRole,
} from '@/services/permissionService';
import { useErpLang } from '@/utils/erpI18n';
import { receiptIssued } from '@/utils/paymentReceipt';
import { formatDate, formatINR } from '@/utils/formatters';
import type {
  BuyerProfileRecord,
  ChannelPartnerRecord,
  ErpPaymentMethod,
  ErpPlotRecord,
  LayoutProjectRecord,
  PlotBookingRecord,
} from '@/types/erp';
import { getAccessToken } from '../../services/session';

type PlotTab = 'inventory' | 'bookings' | 'layouts';
type ViewStyle = 'grid' | 'table';

interface PlotInventoryBookingPageProps {
  defaultTab?: PlotTab;
}

export const PlotInventoryBookingPage: React.FC<PlotInventoryBookingPageProps> = ({
  defaultTab = 'inventory',
}) => {
  const { user, role } = useAuth();
  const { L, isTa, language, statusLabel, stageLabel, methodLabel } = useErpLang();
  const toast = useToast();
  const queryClient = useQueryClient();
  const currentRole = normalizeRole(role || user?.role);
  const canManageProjects = isAdminRole(currentRole);
  const canManageBookings = isBackofficeRole(currentRole) && currentRole !== 'DIRECTOR';
  const canAdvanceDeedStatus = isFinanceRole(currentRole);
  const hasToken = Boolean(getAccessToken());

  const [activeTab, setActiveTab] = useState<PlotTab>(defaultTab);
  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);
  const [viewStyle, setViewStyle] = useState<ViewStyle>('grid');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  // Add Layout Project Modal (ADMIN)
  const [showAddProject, setShowAddProject] = useState(false);
  const [projectForm, setProjectForm] = useState({
    project_code: '',
    name: '',
    dtcp_approval_number: '',
    tnrera_registration_number: '',
    village: 'Perundurai',
    survey_numbers: '',
    location: 'Chinna Madathupalayam, Perundurai',
    total_extent_acres: '5.5',
  });

  // Add Plot Modal (ADMIN)
  const [showAddPlot, setShowAddPlot] = useState(false);
  const [plotForm, setPlotForm] = useState({
    layout_project_id: '',
    plot_number: '',
    survey_number: '',
    area_sqft: '1200',
    facing_direction: 'EAST',
    plot_dimensions: '30 x 40 ft',
    road_width_ft: '30',
    price_per_sqft: '1400',
  });

  // Block / Book Plot Modal
  const [bookingTargetPlot, setBookingTargetPlot] = useState<ErpPlotRecord | null>(null);
  const [bookingMode, setBookingMode] = useState<'BLOCK' | 'BOOK'>('BLOCK');
  const [selectedBuyerId, setSelectedBuyerId] = useState('');
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
  const [holdHours, setHoldHours] = useState('48');
  const [bookingNotes, setBookingNotes] = useState('');

  // Optional Inline Walk-in Buyer Creator
  const [showQuickBuyer, setShowQuickBuyer] = useState(false);
  const [quickBuyer, setQuickBuyer] = useState({
    full_name: '',
    father_or_spouse_name: '',
    mobile_number: '',
    aadhaar_number: '',
    address: 'Perundurai, Erode District',
  });

  // Optional Immediate Token Advance Receipt during Block/Book
  const [recordTokenNow, setRecordTokenNow] = useState(true);
  const [tokenAmount, setTokenAmount] = useState('50000');
  const [tokenMethod, setTokenMethod] = useState<ErpPaymentMethod>('UPI');
  const [tokenRef, setTokenRef] = useState('');
  const [tokenBank, setTokenBank] = useState('');
  const [autoVerifyToken, setAutoVerifyToken] = useState(false);   // Phase 21: verification is a deliberate step

  // Latest generated Receipt Preview after booking with Token
  const [generatedReceipt, setGeneratedReceipt] = useState<PaymentReceiptPayload | null>(null);

  // Conveyance Status Transition Modal (AGREEMENT_SIGNED / REGISTERED / CANCELLED)
  const [statusModalBooking, setStatusModalBooking] = useState<PlotBookingRecord | null>(null);
  const [targetBookingStatus, setTargetBookingStatus] = useState<
    'BOOKED' | 'AGREEMENT_SIGNED' | 'REGISTERED' | 'CANCELLED'
  >('BOOKED');
  const [conveyanceForm, setConveyanceForm] = useState({
    sale_agreement_number: '',
    sale_agreement_date: new Date().toISOString().split('T')[0],
    patta_number: '',
    ec_document_ref: '',
    sale_deed_number: '',
    sub_registrar_office: 'Sub-Registrar Office, Perundurai',
    registration_date: new Date().toISOString().split('T')[0],
    cancellation_reason: '',
  });

  // Milestones Inspector Modal
  const [inspectBooking, setInspectBooking] = useState<PlotBookingRecord | null>(null);

  // Backend Queries
  const { data: projectsRes } = useQuery({
    queryKey: ['erpProjectsAll'],
    queryFn: () => landApi.getProjects({ active_only: false }),
    retry: 0,
  });

  const { data: plotsRes, isLoading: plotsLoading } = useQuery({
    queryKey: ['erpPlotsAll'],
    queryFn: () => landApi.getLands({ limit: 100 }),
    retry: 0,
  });

  const { data: bookingsRes, isLoading: bookingsLoading } = useQuery({
    queryKey: ['erpBookingsAll'],
    queryFn: () => landAllocationApi.listAllAllocations({ limit: 100 }),
    enabled: hasToken && currentRole !== 'CUSTOMER',
    retry: 0,
  });

  const { data: buyersRes } = useQuery({
    queryKey: ['erpBuyersList'],
    queryFn: () => buyersApi.listBuyers({ limit: 100 }),
    enabled: hasToken && isBackofficeRole(currentRole) && currentRole !== 'DIRECTOR',
    retry: 0,
  });

  const { data: partnersRes } = useQuery({
    queryKey: ['erpPartnersVerified'],
    queryFn: () => partnersApi.listPartners({ verification_status: 'VERIFIED' }),
    enabled: hasToken && isBackofficeRole(currentRole),
    retry: 0,
  });

  const projects: LayoutProjectRecord[] = projectsRes?.data || [];
  const plots: ErpPlotRecord[] = plotsRes?.data || [];
  const bookings: PlotBookingRecord[] = bookingsRes?.data || [];
  const buyers: BuyerProfileRecord[] = buyersRes?.data || [];
  const partners: ChannelPartnerRecord[] = partnersRes?.data || [];

  const buyerById = useMemo(() => {
    const map: Record<string, BuyerProfileRecord> = {};
    for (const b of buyers) map[b.id] = b;
    return map;
  }, [buyers]);

  const plotById = useMemo(() => {
    const map: Record<string, ErpPlotRecord> = {};
    for (const p of plots) map[p.id] = p;
    return map;
  }, [plots]);

  const filteredPlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plots.filter((p) => {
      const matchProj = selectedProjectId === 'ALL' || p.layout_project_id === selectedProjectId;
      const st = String(p.status || 'AVAILABLE').toUpperCase();
      const matchSt = statusFilter === 'ALL' || st === statusFilter;
      const matchQ =
        !q ||
        p.plot_number.toLowerCase().includes(q) ||
        p.survey_number.toLowerCase().includes(q) ||
        p.layout_name.toLowerCase().includes(q) ||
        p.village.toLowerCase().includes(q);
      return matchProj && matchSt && matchQ;
    });
  }, [plots, selectedProjectId, statusFilter, search]);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      const buyer = buyerById[b.buyer_id];
      const plot = plotById[b.plot_id];
      if (!q) return true;
      return (
        b.booking_number.toLowerCase().includes(q) ||
        (buyer?.full_name || '').toLowerCase().includes(q) ||
        (buyer?.mobile_number || '').includes(q) ||
        (plot?.plot_number || '').toLowerCase().includes(q) ||
        (plot?.layout_name || '').toLowerCase().includes(q)
      );
    });
  }, [bookings, buyerById, plotById, search]);

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['erpPlotsAll'] });
    queryClient.invalidateQueries({ queryKey: ['erpBookingsAll'] });
    queryClient.invalidateQueries({ queryKey: ['erpPlotsSummary'] });
    queryClient.invalidateQueries({ queryKey: ['erpBookingsSummary'] });
    queryClient.invalidateQueries({ queryKey: ['erpPaymentsAll'] });
    queryClient.invalidateQueries({ queryKey: ['erpPaymentsSummary'] });
  };

  // Create Layout Project
  const createProjectMutation = useMutation({
    mutationFn: () =>
      landApi.createProject({
        ...projectForm,
        total_extent_acres: Number(projectForm.total_extent_acres || 0) || undefined,
      }),
    onSuccess: () => {
      toast.success(L('Layout Project Created', 'புதிய திட்டம் உருவாக்கப்பட்டது'));
      setShowAddProject(false);
      queryClient.invalidateQueries({ queryKey: ['erpProjectsAll'] });
    },
    onError: (err: any) => toast.error(L('Project Creation Failed', 'தோல்வி'), err?.message),
  });

  // Create Plot
  const createPlotMutation = useMutation({
    mutationFn: () =>
      landApi.createLand({
        layout_project_id: plotForm.layout_project_id || projects[0]?.id,
        plot_number: plotForm.plot_number.trim(),
        survey_number: plotForm.survey_number.trim(),
        area_sqft: Number(plotForm.area_sqft),
        facing_direction: plotForm.facing_direction,
        plot_dimensions: plotForm.plot_dimensions,
        road_width_ft: Number(plotForm.road_width_ft || 30),
        price_per_sqft: Number(plotForm.price_per_sqft),
        status: 'AVAILABLE',
      }),
    onSuccess: () => {
      toast.success(L('Plot Added to Inventory', 'புதிய மனை சேர்க்கப்பட்டது'));
      setShowAddPlot(false);
      refreshAll();
    },
    onError: (err: any) => toast.error(L('Plot Creation Failed', 'தோல்வி'), err?.message),
  });

  // Create Quick Buyer KYC
  const quickBuyerMutation = useMutation({
    mutationFn: () =>
      buyersApi.createBuyer({
        full_name: quickBuyer.full_name.trim(),
        father_or_spouse_name: quickBuyer.father_or_spouse_name.trim(),
        mobile_number: quickBuyer.mobile_number.trim(),
        aadhaar_number: quickBuyer.aadhaar_number.trim(),
        address: quickBuyer.address.trim(),
      }),
    onSuccess: (res) => {
      const created: BuyerProfileRecord | undefined = res?.data;
      toast.success(L('Buyer KYC Added', 'வாங்குநர் KYC சேர்க்கப்பட்டது'));
      if (created?.id) setSelectedBuyerId(created.id);
      setShowQuickBuyer(false);
      setQuickBuyer({
        full_name: '',
        father_or_spouse_name: '',
        mobile_number: '',
        aadhaar_number: '',
        address: 'Perundurai, Erode District',
      });
      queryClient.invalidateQueries({ queryKey: ['erpBuyersList'] });
    },
    onError: (err: any) => toast.error(L('Buyer Creation Failed', 'KYC பதிவு தோல்வி'), err?.message),
  });

  // Block / Book Plot (+ Optional Token Advance Receipt)
  const executeBookingMutation = useMutation({
    mutationFn: async () => {
      if (!bookingTargetPlot) throw new Error('Plot required');
      if (!selectedBuyerId) throw new Error(L('Please select or add a buyer profile', 'வாங்குநரைத் தேர்வு செய்யவும்'));

      const bookingRes =
        bookingMode === 'BLOCK'
          ? await landAllocationApi.blockPlot({
              plot_id: bookingTargetPlot.id,
              buyer_id: selectedBuyerId,
              channel_partner_id: selectedPartnerId || undefined,
              hold_hours: Number(holdHours || 48),
              notes: bookingNotes.trim() || undefined,
            })
          : await landAllocationApi.bookPlot({
              plot_id: bookingTargetPlot.id,
              buyer_id: selectedBuyerId,
              channel_partner_id: selectedPartnerId || undefined,
              notes: bookingNotes.trim() || undefined,
            });

      const createdBooking: PlotBookingRecord = bookingRes?.data;
      let createdPayment: any = null;
      let paidTotalAfter = Number(createdBooking.total_paid_amount || 0);
      let balanceAfter = Number(createdBooking.pending_balance || 0);
      let finalStatus = 'PENDING';

      if (recordTokenNow && Number(tokenAmount) > 0 && createdBooking?.id) {
        const refCode =
          tokenRef.trim() || `${tokenMethod}-${Date.now().toString().slice(-6)}`;
        const payRes = await financialApi.submitPayment({
          booking_id: createdBooking.id,
          payment_stage: 'TOKEN_ADVANCE',
          amount: Number(tokenAmount),
          payment_method: tokenMethod,
          transaction_reference: refCode,
          bank_name: tokenBank.trim() || undefined,
          notes: `Token Advance with ${bookingMode === 'BLOCK' ? 'Plot Block' : 'Direct Booking'}`,
        });
        createdPayment = payRes?.data;

        if (autoVerifyToken && canAdvanceDeedStatus && createdPayment?.id) {
          const verRes = await financialApi.verifyPayment(createdPayment.id, 'VERIFIED');
          createdPayment = verRes?.data || createdPayment;
          finalStatus = 'VERIFIED';
          paidTotalAfter += Number(tokenAmount);
          balanceAfter = Math.max(0, Number(createdBooking.agreed_total_price) - paidTotalAfter);
        }
      }

      return { createdBooking, createdPayment, paidTotalAfter, balanceAfter, finalStatus };
    },
    onSuccess: ({ createdBooking, createdPayment, paidTotalAfter, balanceAfter, finalStatus }) => {
      toast.success(
        L(
          bookingMode === 'BLOCK' ? 'Plot Blocked & Reserved' : 'Plot Booking Confirmed',
          bookingMode === 'BLOCK' ? 'மனை தற்காலிக முன்பதிவு செய்யப்பட்டது' : 'மனை முன்பதிவு உறுதியானது'
        ),
        `${createdBooking.booking_number}`
      );
      const plot = bookingTargetPlot;
      const buyer = buyerById[createdBooking.buyer_id] || buyers.find((b) => b.id === selectedBuyerId);
      setBookingTargetPlot(null);
      setBookingNotes('');
      setTokenRef('');
      refreshAll();

      // A receipt exists only once the token payment is verified (Phase 21). Pending -> no receipt modal.
      if (createdPayment && plot && receiptIssued(createdPayment)) {
        setGeneratedReceipt({
          receiptNumber: createdPayment.receipt_number || '',
          receiptDate: formatDate(createdPayment.created_at),
          buyerName: buyer?.full_name || L('Plot Buyer', 'வாங்குநர்'),
          buyerPhone: buyer?.mobile_number || '',
          buyerCode: buyer?.buyer_code || '',
          plotNumber: plot.plot_number,
          layoutName: plot.layout_name,
          bookingNumber: createdBooking.booking_number,
          paymentStageLabel: stageLabel('TOKEN_ADVANCE'),
          paymentMethodLabel: methodLabel(createdPayment.payment_method),
          transactionReference: createdPayment.transaction_reference,
          bankName: tokenBank.trim() || undefined,
          amount: Number(createdPayment.amount),
          agreedTotal: Number(createdBooking.agreed_total_price),
          totalPaid: paidTotalAfter,
          pendingBalance: balanceAfter,
          statusLabel: statusLabel(finalStatus),
          isTa,
          lang: language,
        });
      }
    },
    onError: (err: any) => {
      toast.error(L('Booking Failed', 'முன்பதிவு தோல்வி'), err?.message);
    },
  });

  // Update Conveyance Status
  const advanceStatusMutation = useMutation({
    mutationFn: () => {
      if (!statusModalBooking) throw new Error('Booking not selected');
      return landAllocationApi.updateAllocationStatus(statusModalBooking.id, {
        booking_status: targetBookingStatus,
        sale_agreement_number:
          targetBookingStatus === 'AGREEMENT_SIGNED' ? conveyanceForm.sale_agreement_number : undefined,
        sale_agreement_date:
          targetBookingStatus === 'AGREEMENT_SIGNED' ? conveyanceForm.sale_agreement_date : undefined,
        patta_number: targetBookingStatus === 'REGISTERED' ? conveyanceForm.patta_number : undefined,
        ec_document_ref: targetBookingStatus === 'REGISTERED' ? conveyanceForm.ec_document_ref || undefined : undefined,
        sale_deed_number: targetBookingStatus === 'REGISTERED' ? conveyanceForm.sale_deed_number : undefined,
        sub_registrar_office:
          targetBookingStatus === 'REGISTERED' ? conveyanceForm.sub_registrar_office : undefined,
        registration_date:
          targetBookingStatus === 'REGISTERED' ? conveyanceForm.registration_date : undefined,
        cancellation_reason:
          targetBookingStatus === 'CANCELLED' ? conveyanceForm.cancellation_reason : undefined,
      });
    },
    onSuccess: () => {
      toast.success(L('Booking Status Updated', 'முன்பதிவு நிலை மாற்றப்பட்டது'));
      setStatusModalBooking(null);
      refreshAll();
    },
    onError: (err: any) => toast.error(L('Status Update Failed', 'நிலை மாற்றம் தோல்வி'), err?.message),
  });

  const openBookModal = (plot: ErpPlotRecord, mode: 'BLOCK' | 'BOOK') => {
    setBookingTargetPlot(plot);
    setBookingMode(mode);
    setRecordTokenNow(true);
    setTokenAmount(mode === 'BLOCK' ? '50000' : String(Math.round(plot.total_price * 0.1)));
    setTokenRef('');
    setShowQuickBuyer(buyers.length === 0);
  };

  const openStatusTransition = (
    booking: PlotBookingRecord,
    nextStatus: 'BOOKED' | 'AGREEMENT_SIGNED' | 'REGISTERED' | 'CANCELLED'
  ) => {
    setStatusModalBooking(booking);
    setTargetBookingStatus(nextStatus);
    setConveyanceForm((prev) => ({
      ...prev,
      sale_agreement_number: booking.sale_agreement_number || '',
      patta_number: booking.patta_number || '',
      sale_deed_number: booking.sale_deed_number || '',
      ec_document_ref: booking.ec_document_ref || '',
    }));
  };

  const plotTileStyle = (st: string) => {
    const up = st.toUpperCase();
    if (up === 'AVAILABLE') return 'bg-emerald-50 border-emerald-400 hover:border-emerald-600';
    if (up === 'BLOCKED') return 'bg-amber-50 border-amber-400 hover:border-amber-600';
    if (up === 'REGISTERED') return 'bg-emerald-950 text-white border-emerald-700';
    return 'bg-slate-100 border-slate-400';
  };

  return (
    <div className="space-y-6 page-transition">
      <ErpSessionNotice />

      <ModuleBanner
        icon={<Building2 className="w-6 h-6" />}
        title={L('Plot Inventory & Booking Desk', 'மனை இருப்பு & முன்பதிவு தளம்')}
        subtitle={L(
          'Manage DTCP/TNRERA layouts, block plots with token advance, and track Sale Agreement & Sale Deed registration.',
          'DTCP/TNRERA மனைப்பிரிவுகளை நிர்வகித்து, டோக்கன் முன்பணம் மற்றும் பத்திரப் பதிவைப் பராமரிக்கவும்.'
        )}
        extraActions={
          canManageProjects && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setShowAddProject(true)}
              >
                {L('New Layout', 'புதிய திட்டம்')}
              </Button>
              <Button
                variant="gold"
                size="sm"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => {
                  setPlotForm((p) => ({ ...p, layout_project_id: projects[0]?.id || '' }));
                  setShowAddPlot(true);
                }}
              >
                {L('Add Plot', 'புதிய மனை')}
              </Button>
            </div>
          )
        }
      />

      {/* Tabs & Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('layouts')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                activeTab === 'layouts'
                  ? 'bg-[#064e3b] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {L('Layouts & Projects', 'திட்டங்கள் & அனுமதி')} ({projects.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                activeTab === 'inventory'
                  ? 'bg-[#064e3b] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {L('Plot Inventory', 'மனைப் பட்டியல்')} ({plots.length})
            </button>
            {currentRole !== 'RERA_AGENT' && (
              <button
                type="button"
                onClick={() => setActiveTab('bookings')}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                  activeTab === 'bookings'
                    ? 'bg-[#064e3b] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {L('Active Bookings & Deeds', 'முன்பதிவு & பத்திரங்கள்')} ({bookings.length})
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-full sm:w-64">
              <Input
                placeholder={L('Search plot no, buyer, survey...', 'மனை எண், வாங்குநர் தேடுக...')}
                leftIcon={<Search className="w-4 h-4" />}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {activeTab === 'inventory' && (
              <>
                <select
                  aria-label="Filter layout project"
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                >
                  <option value="ALL">{L('All Layouts', 'அனைத்து திட்டங்கள்')}</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>

                <div className="flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setViewStyle('grid')}
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      viewStyle === 'grid' ? 'bg-white text-[#064e3b]' : 'text-slate-600'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewStyle('table')}
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      viewStyle === 'table' ? 'bg-white text-[#064e3b]' : 'text-slate-600'
                    }`}
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {activeTab === 'inventory' && (
          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
            {(['ALL', 'AVAILABLE', 'BLOCKED', 'BOOKED', 'REGISTERED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#065f46] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {st === 'ALL' ? L('All Status', 'அனைத்தும்') : statusLabel(st)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: INVENTORY GRID */}
      {activeTab === 'inventory' && viewStyle === 'grid' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {plotsLoading ? (
            <Card className="col-span-full py-12 text-center text-xs text-slate-500">
              {L('Loading plots...', 'மனைகள் ஏற்றப்படுகிறது...')}
            </Card>
          ) : filteredPlots.length === 0 ? (
            <Card className="col-span-full py-12 text-center text-xs text-slate-500">
              {L('No plots match the selected filters.', 'மனைகள் எதுவும் கிடைக்கவில்லை.')}
            </Card>
          ) : (
            filteredPlots.map((plot) => {
              const st = String(plot.status || 'AVAILABLE').toUpperCase();
              const isAvail = st === 'AVAILABLE';
              const isReg = st === 'REGISTERED';
              return (
                <div
                  key={plot.id}
                  className={`rounded-2xl border-2 p-4 shadow-xs flex flex-col justify-between space-y-3 transition-all ${plotTileStyle(
                    st
                  )}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-sm font-black ${
                          isReg ? 'text-emerald-300' : 'text-[#042017]'
                        }`}
                      >
                        {plot.plot_number}
                      </span>
                      <Badge variant={getStatusBadgeVariant(st)} size="sm">
                        {statusLabel(st)}
                      </Badge>
                    </div>

                    <div className={`text-xs font-bold leading-snug break-words ${isReg ? 'text-white' : 'text-slate-800'}`}>
                      {plot.layout_name}
                    </div>

                    <div
                      className={`text-[11px] flex justify-between ${
                        isReg ? 'text-emerald-100/80' : 'text-slate-600'
                      }`}
                    >
                      <span>{Number(plot.area_sqft).toLocaleString('en-IN')} Sq.Ft</span>
                      <span>{plot.facing_direction}</span>
                    </div>

                    <div
                      className={`text-[11px] font-mono ${
                        isReg ? 'text-emerald-200' : 'text-slate-500'
                      }`}
                    >
                      Sy: {plot.survey_number} • ₹{Number(plot.price_per_sqft).toLocaleString('en-IN')}/sqft
                    </div>

                    <div
                      className={`text-base font-black font-mono ${
                        isReg ? 'text-emerald-300' : 'text-[#064e3b]'
                      }`}
                    >
                      {formatINR(Number(plot.total_price || 0))}
                    </div>
                  </div>

                  {canManageBookings && isAvail && (
                    <div className="flex gap-2 pt-2 border-t border-emerald-200/70">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 text-[11px]"
                        leftIcon={<Lock className="w-3 h-3" />}
                        onClick={() => openBookModal(plot, 'BLOCK')}
                      >
                        {L('Block + Token', 'டோக்கன்')}
                      </Button>
                      <Button
                        variant="gold"
                        size="sm"
                        className="flex-1 text-[11px]"
                        onClick={() => openBookModal(plot, 'BOOK')}
                      >
                        {L('Book Plot', 'முன்பதிவு')}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 1: INVENTORY TABLE */}
      {activeTab === 'inventory' && viewStyle === 'table' && (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-black uppercase text-slate-600">
                  <th className="py-3 px-4">{L('Plot & Layout', 'மனை & திட்டம்')}</th>
                  <th className="py-3 px-4">{L('Area & Facing', 'பரப்பு & திசை')}</th>
                  <th className="py-3 px-4">{L('Total Cost', 'மொத்த விலை')}</th>
                  <th className="py-3 px-4">{L('Status', 'நிலை')}</th>
                  <th className="py-3 px-4">{L('Actions', 'செயல்')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredPlots.map((plot) => {
                  const st = String(plot.status || 'AVAILABLE').toUpperCase();
                  return (
                    <tr key={plot.id} className="hover:bg-emerald-50/35">
                      <td className="py-3 px-4">
                        <div className="font-mono font-black text-slate-950">{plot.plot_number}</div>
                        <div className="text-[11px] text-slate-600">
                          {plot.layout_name} • Sy. {plot.survey_number}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold">{Number(plot.area_sqft).toLocaleString('en-IN')} Sq.Ft</div>
                        <div className="text-[11px] text-slate-500">
                          {plot.facing_direction} • {plot.road_width_ft}ft Road
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-[#064e3b]">
                        {formatINR(Number(plot.total_price || 0))}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={getStatusBadgeVariant(st)} size="sm">
                          {statusLabel(st)}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {canManageBookings && st === 'AVAILABLE' ? (
                          <div className="flex gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openBookModal(plot, 'BLOCK')}
                            >
                              {L('Block + Token', 'டோக்கன் நிறுத்தம்')}
                            </Button>
                            <Button
                              variant="gold"
                              size="sm"
                              onClick={() => openBookModal(plot, 'BOOK')}
                            >
                              {L('Book Plot', 'முன்பதிவு')}
                            </Button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500">{statusLabel(st)}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 0: SANCTIONED LAYOUT PROJECTS */}
      {activeTab === 'layouts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((proj) => {
            const projPlots = plots.filter((p) => p.layout_project_id === proj.id);
            const avail = projPlots.filter((p) => p.status === 'AVAILABLE').length;
            return (
              <Card key={proj.id} className="p-5 space-y-3 border-t-4 border-t-[#065f46]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-bold text-[#065f46] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      {proj.project_code}
                    </span>
                    <h3 className="font-serif font-extrabold text-base text-slate-950 mt-1">{proj.name}</h3>
                    <p className="text-xs text-slate-600">{proj.village}, {proj.taluk}, {proj.district}</p>
                  </div>
                  <Badge variant="success" size="sm">{proj.project_type.replace('_', ' ')}</Badge>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
                  <div><span className="text-slate-500">Survey No(s):</span> <strong className="font-mono text-slate-900">{proj.survey_numbers}</strong></div>
                  <div><span className="text-slate-500">DTCP Approval:</span> <strong className="font-mono text-[#065f46]">{proj.dtcp_approval_number}</strong></div>
                  <div><span className="text-slate-500">TNRERA Reg:</span> <strong className="font-mono text-[#065f46]">{proj.tnrera_registration_number}</strong></div>
                  <div><span className="text-slate-500">Location:</span> <span className="text-slate-800">{proj.location}</span></div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <span className="text-slate-700 font-bold">
                    {projPlots.length} {L('Plots', 'மனைகள்')} ({avail} {L('Available', 'காலி')})
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedProjectId(proj.id);
                      setActiveTab('inventory');
                    }}
                  >
                    {L('View Plots →', 'மனைகள் பார் →')}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* TAB 2: ACTIVE BOOKINGS & DEEDS LIFECYCLE */}
      {activeTab === 'bookings' && (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-black uppercase text-slate-600">
                  <th className="py-3 px-4">{L('Booking No. & Plot', 'முன்பதிவு எண் & மனை')}</th>
                  <th className="py-3 px-4">{L('Buyer', 'வாங்குநர்')}</th>
                  <th className="py-3 px-4">{L('Price / Paid / Balance', 'விலை / செலுத்தியது / மீதி')}</th>
                  <th className="py-3 px-4">{L('Status & Deed Info', 'நிலை & பத்திர விபரம்')}</th>
                  <th className="py-3 px-4">{L('Manage Lifecycle', 'நிலை மாற்றுக')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {bookingsLoading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      {L('Loading plot bookings...', 'முன்பதிவுகள் ஏற்றப்படுகிறது...')}
                    </td>
                  </tr>
                ) : filteredBookings.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      {L('No plot bookings recorded yet.', 'மனை முன்பதிவுகள் இல்லை.')}
                    </td>
                  </tr>
                ) : (
                  filteredBookings.map((bk) => {
                    const buyer = buyerById[bk.buyer_id];
                    const plot = plotById[bk.plot_id];
                    const st = String(bk.booking_status).toUpperCase();
                    return (
                      <tr key={bk.id} className="hover:bg-emerald-50/35">
                        <td className="py-3 px-4">
                          <div className="font-mono font-black text-slate-950">{bk.booking_number}</div>
                          <div className="text-[11px] font-semibold text-[#065f46]">
                            {plot ? `${plot.plot_number} (${plot.layout_name})` : bk.plot_id.slice(0, 8)}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">
                            {buyer?.full_name || L('Buyer Profile', 'வாங்குநர்')}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {buyer?.mobile_number || bk.buyer_id.slice(0, 8)}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono">
                          <div className="font-bold text-slate-900">
                            {formatINR(Number(bk.agreed_total_price || 0))}
                          </div>
                          <div className="text-[11px] text-emerald-700 font-bold">
                            {L('Paid:', 'செலுத்தியது:')} {formatINR(Number(bk.total_paid_amount || 0))}
                          </div>
                          <div className="text-[11px] text-amber-700 font-bold">
                            {L('Due:', 'நிலுவை:')} {formatINR(Number(bk.pending_balance || 0))}
                          </div>
                        </td>
                        <td className="py-3 px-4 space-y-1">
                          <Badge variant={getStatusBadgeVariant(st)} size="sm">
                            {statusLabel(st)}
                          </Badge>
                          {bk.sale_agreement_number && (
                            <div className="text-[10px] font-mono text-slate-600">
                              Agmt: {bk.sale_agreement_number}
                            </div>
                          )}
                          {bk.sale_deed_number && (
                            <div className="text-[10px] font-mono text-[#065f46] font-bold">
                              Deed: {bk.sale_deed_number} • Patta: {bk.patta_number}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setInspectBooking(bk)}
                            >
                              {L('Milestones', 'தவணைகள்')}
                            </Button>
                            {canAdvanceDeedStatus && st === 'BLOCKED' && (
                              <Button
                                variant="gold"
                                size="sm"
                                onClick={() => openStatusTransition(bk, 'BOOKED')}
                              >
                                {L('Confirm Booked', 'முன்பதிவு உறுதி')}
                              </Button>
                            )}
                            {canAdvanceDeedStatus && (st === 'BOOKED' || st === 'BLOCKED') && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openStatusTransition(bk, 'AGREEMENT_SIGNED')}
                              >
                                {L('Agreement', 'ஒப்பந்தம்')}
                              </Button>
                            )}
                            {canAdvanceDeedStatus &&
                              (st === 'BOOKED' || st === 'AGREEMENT_SIGNED') && (
                                <Button
                                  variant="gold"
                                  size="sm"
                                  leftIcon={<FileCheck2 className="w-3.5 h-3.5" />}
                                  onClick={() => openStatusTransition(bk, 'REGISTERED')}
                                >
                                  {L('Mark Registered', 'பத்திரப் பதிவு')}
                                </Button>
                              )}
                            {canAdvanceDeedStatus && st !== 'REGISTERED' && st !== 'CANCELLED' && (
                              <button
                                type="button"
                                onClick={() => openStatusTransition(bk, 'CANCELLED')}
                                className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-800 font-bold text-[11px] hover:bg-rose-100 cursor-pointer"
                              >
                                {L('Cancel', 'ரத்து')}
                              </button>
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
      )}

      {/* MODAL: Block Plot with Token Advance / Confirm Booking */}
      <Modal
        isOpen={!!bookingTargetPlot}
        onClose={() => setBookingTargetPlot(null)}
        title={
          bookingTargetPlot
            ? `${bookingMode === 'BLOCK' ? L('Block Plot + Token Advance', 'மனை தற்காலிக முன்பதிவு') : L('Book Plot', 'மனை முன்பதிவு')}: ${bookingTargetPlot.plot_number}`
            : ''
        }
      >
        {bookingTargetPlot && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
              <div>
                <div className="font-extrabold text-[#042017] text-sm">
                  {bookingTargetPlot.layout_name} • {bookingTargetPlot.plot_number}
                </div>
                <div className="text-slate-600">
                  {Number(bookingTargetPlot.area_sqft).toLocaleString('en-IN')} Sq.Ft • Sy.{' '}
                  {bookingTargetPlot.survey_number}
                </div>
              </div>
              <div className="text-right font-mono font-black text-base text-[#064e3b]">
                {formatINR(Number(bookingTargetPlot.total_price || 0))}
              </div>
            </div>

            {/* Mode Switch */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setBookingMode('BLOCK')}
                className={`flex-1 py-2 rounded-xl font-extrabold border cursor-pointer ${
                  bookingMode === 'BLOCK'
                    ? 'bg-[#064e3b] text-white border-[#064e3b]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {L('Block Hold (Token Advance)', 'தற்காலிக முன்பதிவு (டோக்கன்)')}
              </button>
              <button
                type="button"
                onClick={() => setBookingMode('BOOK')}
                className={`flex-1 py-2 rounded-xl font-extrabold border cursor-pointer ${
                  bookingMode === 'BOOK'
                    ? 'bg-[#064e3b] text-white border-[#064e3b]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {L('Direct Confirm Booking', 'நேரடி முன்பதிவு')}
              </button>
            </div>

            {/* Buyer Selection or Quick Add */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-800">
                  {L('Select Buyer Profile *', 'வாங்குநரைத் தேர்வு செய்க *')}
                </label>
                <button
                  type="button"
                  onClick={() => setShowQuickBuyer((prev) => !prev)}
                  className="text-[#065f46] font-extrabold hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>
                    {showQuickBuyer
                      ? L('Use Existing Buyer', 'பட்டியலில் இருந்து தேர்வு')
                      : L('Add Walk-in Buyer KYC', 'புதிய வாங்குநர் சேர்')}
                  </span>
                </button>
              </div>

              {!showQuickBuyer ? (
                <select
                  value={selectedBuyerId}
                  onChange={(e) => setSelectedBuyerId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="">{L('-- Choose Registered Buyer --', '-- வாங்குநரைத் தேர்ந்தெடு --')}</option>
                  {buyers.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.full_name} ({b.mobile_number} • {b.buyer_code})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      label={L('Buyer Full Name *', 'முழு பெயர் *')}
                      value={quickBuyer.full_name}
                      onChange={(e) => setQuickBuyer({ ...quickBuyer, full_name: e.target.value })}
                    />
                    <Input
                      label={L('Father / Spouse Name *', 'தந்தை / கணவர் பெயர் *')}
                      value={quickBuyer.father_or_spouse_name}
                      onChange={(e) =>
                        setQuickBuyer({ ...quickBuyer, father_or_spouse_name: e.target.value })
                      }
                    />
                    <Input
                      label={L('10-Digit Mobile *', 'கைபேசி எண் *')}
                      value={quickBuyer.mobile_number}
                      onChange={(e) => setQuickBuyer({ ...quickBuyer, mobile_number: e.target.value })}
                    />
                    <Input
                      label={L('12-Digit Aadhaar *', 'ஆதார் எண் (12 இலக்கம்) *')}
                      value={quickBuyer.aadhaar_number}
                      onChange={(e) => setQuickBuyer({ ...quickBuyer, aadhaar_number: e.target.value })}
                    />
                  </div>
                  <Input
                    label={L('Address *', 'முகவரி *')}
                    value={quickBuyer.address}
                    onChange={(e) => setQuickBuyer({ ...quickBuyer, address: e.target.value })}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    isLoading={quickBuyerMutation.isPending}
                    onClick={() => quickBuyerMutation.mutate()}
                  >
                    {L('Save Buyer & Select', 'வாங்குநரைச் சேமி')}
                  </Button>
                </div>
              )}
            </div>

            {/* Hold duration & Optional Channel Partner */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {bookingMode === 'BLOCK' && (
                <Input
                  label={L('Block Hold Hours (1-72)', 'நிறுத்த மணி நேரம்')}
                  type="number"
                  min={1}
                  max={72}
                  value={holdHours}
                  onChange={(e) => setHoldHours(e.target.value)}
                />
              )}
              <div className={bookingMode === 'BLOCK' ? '' : 'sm:col-span-2'}>
                <label className="block font-bold text-slate-800 mb-1">
                  {L('TNRERA Agent (Optional)', 'RERA முகவர் (விருப்பம்)')}
                </label>
                <select
                  value={selectedPartnerId}
                  onChange={(e) => setSelectedPartnerId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="">{L('Direct Walk-in (No Agent)', 'நேரடி விற்பனை')}</option>
                  {partners.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.agency_name || pt.partner_code} ({pt.rera_registration_number})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Optional Immediate Token Advance Entry */}
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-3">
              <label className="flex items-center gap-2 font-extrabold text-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={recordTokenNow}
                  onChange={(e) => setRecordTokenNow(e.target.checked)}
                />
                <IndianRupee className="w-4 h-4 text-[#065f46]" />
                <span>
                  {L(
                    'Record Token Advance Payment & Generate Receipt Now',
                    'இப்போதே டோக்கன் முன்பணம் பதிவு செய்து ரசீது பெறுக'
                  )}
                </span>
              </label>

              {recordTokenNow && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Input
                      label={L('Token Amount (₹)', 'டோக்கன் தொகை (₹)')}
                      type="number"
                      value={tokenAmount}
                      onChange={(e) => setTokenAmount(e.target.value)}
                    />
                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        {L('Payment Mode', 'பணம் செலுத்தும் முறை')}
                      </label>
                      <select
                        value={tokenMethod}
                        onChange={(e) => setTokenMethod(e.target.value as ErpPaymentMethod)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-bold"
                      >
                        <option value="CASH">{L('Cash', 'ரொக்கம் (Cash)')}</option>
                        <option value="UPI">UPI</option>
                        <option value="NEFT">NEFT</option>
                        <option value="IMPS">IMPS</option>
                        <option value="CHEQUE">{L('Cheque', 'காசோலை')}</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Input
                      label={L('Ref / UTR No (Auto if blank)', 'குறிப்பு / UTR எண்')}
                      placeholder="e.g. UPI-998877"
                      value={tokenRef}
                      onChange={(e) => setTokenRef(e.target.value)}
                    />
                    <Input
                      label={L('Bank / Branch (Optional)', 'வங்கி பெயர்')}
                      value={tokenBank}
                      onChange={(e) => setTokenBank(e.target.value)}
                    />
                  </div>
                  {canAdvanceDeedStatus && (
                    <label className="flex items-center gap-2 text-[11px] font-bold text-emerald-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoVerifyToken}
                        onChange={(e) => setAutoVerifyToken(e.target.checked)}
                      />
                      <span>
                        {L(
                          'I have checked this payment in the bank statement - verify now and issue the receipt',
                          'வங்கி அறிக்கையில் சரிபார்த்தேன் - இப்போதே சரிபார்த்து ரசீது வழங்கு'
                        )}
                      </span>
                    </label>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setBookingTargetPlot(null)}>
                {L('Cancel', 'ரத்து')}
              </Button>
              <Button
                type="button"
                variant="gold"
                isLoading={executeBookingMutation.isPending}
                onClick={() => executeBookingMutation.mutate()}
              >
                {bookingMode === 'BLOCK'
                  ? L('Confirm Plot Block', 'மனை நிறுத்தத்தை உறுதி செய்')
                  : L('Confirm Plot Booking', 'மனை முன்பதிவை உறுதி செய்')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: Generated Receipt Quick Actions */}
      <Modal
        isOpen={!!generatedReceipt}
        onClose={() => setGeneratedReceipt(null)}
        title={L('Token Payment Receipt Ready', 'டோக்கன் பண ரசீது தயார்')}
      >
        {generatedReceipt && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
              <div className="flex justify-between font-bold">
                <span>{generatedReceipt.receiptNumber}</span>
                <span className="text-[#065f46] font-mono text-base font-black">
                  {formatINR(generatedReceipt.amount)}
                </span>
              </div>
              <div className="text-slate-700">
                {generatedReceipt.buyerName} • {generatedReceipt.plotNumber} ({generatedReceipt.layoutName})
              </div>
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => openWhatsAppReceiptShare(generatedReceipt)}
              >
                {L('Share on WhatsApp', 'WhatsApp-இல் அனுப்பு')}
              </Button>
              <Button
                variant="gold"
                leftIcon={<FileText className="w-4 h-4" />}
                onClick={() => printBrandedPaymentReceipt(generatedReceipt)}
              >
                {L('Print / Download PDF Receipt', 'PDF ரசீது பதிவிறக்கு')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: Booking Milestones Inspector */}
      <Modal
        isOpen={!!inspectBooking}
        onClose={() => setInspectBooking(null)}
        title={
          inspectBooking
            ? `${L('Stage Milestones:', 'தவணை நிலைகள்:')} ${inspectBooking.booking_number}`
            : ''
        }
      >
        {inspectBooking && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono">
              <div>
                <div className="text-[10px] text-slate-500">{L('Agreed Price', 'மொத்த விலை')}</div>
                <div className="font-black text-slate-900">
                  {formatINR(Number(inspectBooking.agreed_total_price))}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">{L('Total Paid', 'செலுத்தியது')}</div>
                <div className="font-black text-emerald-700">
                  {formatINR(Number(inspectBooking.total_paid_amount))}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">{L('Pending Due', 'மீதி நிலுவை')}</div>
                <div className="font-black text-amber-700">
                  {formatINR(Number(inspectBooking.pending_balance))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {(inspectBooking.milestones || []).map((ms) => (
                <div
                  key={ms.id}
                  className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-extrabold text-slate-900">{stageLabel(ms.stage_code)}</div>
                    <div className="text-[11px] font-mono text-slate-600">
                      {L('Due:', 'தொகை:')} {formatINR(Number(ms.due_amount))} • {L('Paid:', 'செலுத்தியது:')}{' '}
                      {formatINR(Number(ms.paid_amount))}
                    </div>
                  </div>
                  <Badge variant={getStatusBadgeVariant(ms.status)} size="sm">
                    {statusLabel(ms.status)}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: Conveyance Status Transition */}
      <Modal
        isOpen={!!statusModalBooking}
        onClose={() => setStatusModalBooking(null)}
        title={`${L('Update Booking Status', 'முன்பதிவு நிலை மாற்றுக')}: ${statusLabel(targetBookingStatus)}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            advanceStatusMutation.mutate();
          }}
          className="space-y-4 text-xs"
        >
          {targetBookingStatus === 'AGREEMENT_SIGNED' && (
            <>
              <Input
                label={L('Sale Agreement Number *', 'விற்பனை ஒப்பந்த எண் *')}
                placeholder="e.g. SA-PRD-2026-014"
                value={conveyanceForm.sale_agreement_number}
                onChange={(e) =>
                  setConveyanceForm({ ...conveyanceForm, sale_agreement_number: e.target.value })
                }
                required
              />
              <Input
                label={L('Agreement Date *', 'ஒப்பந்த தேதி *')}
                type="date"
                value={conveyanceForm.sale_agreement_date}
                onChange={(e) =>
                  setConveyanceForm({ ...conveyanceForm, sale_agreement_date: e.target.value })
                }
                required
              />
            </>
          )}

          {targetBookingStatus === 'REGISTERED' && (
            <>
              <Input
                label={L('Registered Sale Deed Number *', 'கிரயப் பத்திர எண் *')}
                placeholder="e.g. DOC-4812/2026"
                value={conveyanceForm.sale_deed_number}
                onChange={(e) =>
                  setConveyanceForm({ ...conveyanceForm, sale_deed_number: e.target.value })
                }
                required
              />
              <Input
                label={L('Patta Number *', 'பட்டா எண் *')}
                placeholder="e.g. PATTA-912"
                value={conveyanceForm.patta_number}
                onChange={(e) =>
                  setConveyanceForm({ ...conveyanceForm, patta_number: e.target.value })
                }
                required
              />
              <Input
                label={L('EC Document Ref (Optional)', 'EC குறிப்பு எண்')}
                value={conveyanceForm.ec_document_ref}
                onChange={(e) =>
                  setConveyanceForm({ ...conveyanceForm, ec_document_ref: e.target.value })
                }
              />
              <Input
                label={L('Sub-Registrar Office', 'சார்-பதிவாளர் அலுவலகம்')}
                value={conveyanceForm.sub_registrar_office}
                onChange={(e) =>
                  setConveyanceForm({ ...conveyanceForm, sub_registrar_office: e.target.value })
                }
              />
            </>
          )}

          {targetBookingStatus === 'CANCELLED' && (
            <Input
              label={L('Cancellation Reason *', 'ரத்து காரணம் *')}
              value={conveyanceForm.cancellation_reason}
              onChange={(e) =>
                setConveyanceForm({ ...conveyanceForm, cancellation_reason: e.target.value })
              }
              required
            />
          )}

          {targetBookingStatus === 'BOOKED' && (
            <p className="text-slate-700">
              {L(
                'Confirm this blocked plot as an active plot booking and remove temporary hold expiry.',
                'இந்த தற்காலிக நிறுத்த மனையை நிரந்தர முன்பதிவாக மாற்ற உறுதிப்படுத்தவும்.'
              )}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setStatusModalBooking(null)}>
              {L('Close', 'மூடு')}
            </Button>
            <Button
              type="submit"
              variant="gold"
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
              isLoading={advanceStatusMutation.isPending}
            >
              {L('Save Status', 'சேமி')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Add Layout Project (ADMIN) */}
      <Modal
        isOpen={showAddProject}
        onClose={() => setShowAddProject(false)}
        title={L('Create DTCP / TNRERA Layout Project', 'புதிய மனைப்பிரிவு திட்டம்')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createProjectMutation.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={L('Project Code *', 'திட்டக் குறியீடு *')}
              placeholder="SRC-PH2"
              value={projectForm.project_code}
              onChange={(e) => setProjectForm({ ...projectForm, project_code: e.target.value })}
              required
            />
            <Input
              label={L('Layout Name *', 'திட்டப் பெயர் *')}
              placeholder="Sri Ram Emerald Gardens"
              value={projectForm.name}
              onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })}
              required
            />
            <Input
              label="DTCP Approval No *"
              placeholder="DTCP(ED) No. 142/2025"
              value={projectForm.dtcp_approval_number}
              onChange={(e) =>
                setProjectForm({ ...projectForm, dtcp_approval_number: e.target.value })
              }
              required
            />
            <Input
              label="TNRERA Reg No *"
              placeholder="TN/10/Layout/0089/2025"
              value={projectForm.tnrera_registration_number}
              onChange={(e) =>
                setProjectForm({ ...projectForm, tnrera_registration_number: e.target.value })
              }
              required
            />
            <Input
              label={L('Village *', 'கிராமம் *')}
              value={projectForm.village}
              onChange={(e) => setProjectForm({ ...projectForm, village: e.target.value })}
              required
            />
            <Input
              label={L('Survey Numbers *', 'சர்வே எண்கள் *')}
              placeholder="142/1, 142/2"
              value={projectForm.survey_numbers}
              onChange={(e) => setProjectForm({ ...projectForm, survey_numbers: e.target.value })}
              required
            />
          </div>
          <Input
            label={L('Location Address *', 'இடம் *')}
            value={projectForm.location}
            onChange={(e) => setProjectForm({ ...projectForm, location: e.target.value })}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowAddProject(false)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button type="submit" variant="gold" isLoading={createProjectMutation.isPending}>
              {L('Create Layout', 'திட்டம் சேர்')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Add Individual Plot (ADMIN) */}
      <Modal
        isOpen={showAddPlot}
        onClose={() => setShowAddPlot(false)}
        title={L('Add Individual Plot to Layout', 'திட்டத்தில் புதிய மனை சேர்க்க')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createPlotMutation.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block font-bold text-slate-800 mb-1">
              {L('Layout Project *', 'மனைப்பிரிவு திட்டம் *')}
            </label>
            <select
              value={plotForm.layout_project_id || projects[0]?.id || ''}
              onChange={(e) => setPlotForm({ ...plotForm, layout_project_id: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              required
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.village})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={L('Plot Number *', 'மனை எண் *')}
              placeholder="Plot #15"
              value={plotForm.plot_number}
              onChange={(e) => setPlotForm({ ...plotForm, plot_number: e.target.value })}
              required
            />
            <Input
              label={L('Survey Number *', 'சர்வே எண் *')}
              placeholder="Sy. No. 142/2C"
              value={plotForm.survey_number}
              onChange={(e) => setPlotForm({ ...plotForm, survey_number: e.target.value })}
              required
            />
            <Input
              label={L('Area (Sq.Ft) *', 'பரப்பளவு (ச.அடி) *')}
              type="number"
              value={plotForm.area_sqft}
              onChange={(e) => setPlotForm({ ...plotForm, area_sqft: e.target.value })}
              required
            />
            <Input
              label={L('Price per Sq.Ft (₹) *', 'ஒரு ச.அடி விலை (₹) *')}
              type="number"
              value={plotForm.price_per_sqft}
              onChange={(e) => setPlotForm({ ...plotForm, price_per_sqft: e.target.value })}
              required
            />
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                {L('Facing Direction', 'திசை')}
              </label>
              <select
                value={plotForm.facing_direction}
                onChange={(e) => setPlotForm({ ...plotForm, facing_direction: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                {['NORTH', 'EAST', 'NORTH_EAST', 'WEST', 'SOUTH', 'NORTH_WEST'].map((dir) => (
                  <option key={dir} value={dir}>
                    {dir}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label={L('Dimensions', 'அளவு')}
              value={plotForm.plot_dimensions}
              onChange={(e) => setPlotForm({ ...plotForm, plot_dimensions: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowAddPlot(false)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button type="submit" variant="gold" isLoading={createPlotMutation.isPending}>
              {L('Add Plot', 'மனை சேர்')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
