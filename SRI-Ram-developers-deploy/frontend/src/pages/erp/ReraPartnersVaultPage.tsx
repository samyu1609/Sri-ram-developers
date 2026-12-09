import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  FileText,
  Handshake,
  IndianRupee,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Badge, getStatusBadgeVariant } from '@/components/common/Badge';
import { Input } from '@/components/common/Input';
import { ModuleBanner, Button, Modal } from '@/components/portal';
import { ErpSessionNotice } from '@/components/erp/ErpSessionNotice';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  authApi,
  buyersApi,
  documentsApi,
  landAllocationApi,
  landApi,
  membershipApi,
  partnersApi,
} from '@/services/api';
import { isAdminRole, isFinanceRole, normalizeRole } from '@/services/permissionService';
import { useErpLang } from '@/utils/erpI18n';
import { formatDate, formatINR } from '@/utils/formatters';
import type {
  BrokerageRecordApi,
  BuyerProfileRecord,
  ChannelPartnerRecord,
  ErpPlotRecord,
  LayoutProjectRecord,
  PlotBookingRecord,
  VaultDocumentRecord,
} from '@/types/erp';
import { getAccessToken } from '../../services/session';

type PartnerVaultTab = 'partners' | 'vault';

const VAULT_DOC_TYPES = [
  'KYC_AADHAAR',
  'KYC_PAN',
  'KYC_ADDRESS',
  'SALE_AGREEMENT',
  'PATTA',
  'EC_RECORD',
  'DTCP',
  'RERA',
  'SALE_DEED',
  'CHITTA',
  'FMB_SKETCH',
  'HANDOVER_CERT',
];

interface ReraPartnersVaultPageProps {
  defaultTab?: PartnerVaultTab;
}

export const ReraPartnersVaultPage: React.FC<ReraPartnersVaultPageProps> = ({
  defaultTab = 'partners',
}) => {
  const { user, role } = useAuth();
  const { L, statusLabel, docTypeLabel } = useErpLang();
  const toast = useToast();
  const queryClient = useQueryClient();
  const currentRole = normalizeRole(role || user?.role);
  const isAgentOnly = currentRole === 'RERA_AGENT';
  const canVerifyFinance = isFinanceRole(currentRole);
  const canVerifyAdmin = isAdminRole(currentRole);
  const hasToken = Boolean(getAccessToken());

  const [activeTab, setActiveTab] = useState<PartnerVaultTab>(defaultTab);
  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);
  const [search, setSearch] = useState('');
  const [docTypeFilter, setDocTypeFilter] = useState<string>('ALL');

  // Partner Modals
  const [showRegisterPartner, setShowRegisterPartner] = useState(false);
  const [showLeaderInvite, setShowLeaderInvite] = useState(false);
  const [leaderInviteForm, setLeaderInviteForm] = useState({ email: '', full_name: '', phone: '', rera_registration_number: '', pan_number: '', agency_name: '' });
  const [leaderDocumentTarget, setLeaderDocumentTarget] = useState<ChannelPartnerRecord | null>(null);
  const [leaderDocumentForm, setLeaderDocumentForm] = useState({ document_type: 'RERA_LICENSE' as 'RERA_LICENSE' | 'IDENTITY_PROOF' | 'ADDRESS_PROOF', title: '', approval_number: '', issuing_authority: '', file_url: '' });
  const [partnerForm, setPartnerForm] = useState({
    user_id: '',
    agency_name: '',
    rera_registration_number: '',
    pan_number: '',
    default_brokerage_rate: '2.50',
    bank_name: '',
    bank_account_number: '',
    bank_ifsc: '',
  });

  // Brokerage Calculate Modal
  const [showCalcBrokerage, setShowCalcBrokerage] = useState(false);
  const [calcForm, setCalcForm] = useState({
    booking_id: '',
    brokerage_rate_percent: '2.50',
    tds_rate_percent: '5.00',
    notes: '',
  });

  // Brokerage Mark Paid Modal
  const [payoutTarget, setPayoutTarget] = useState<BrokerageRecordApi | null>(null);
  const [payoutRef, setPayoutRef] = useState('');

  // Upload Document Modal
  const [showUploadDoc, setShowUploadDoc] = useState(false);
  const [docForm, setDocForm] = useState({
    title: '',
    document_type: 'SALE_AGREEMENT',
    layout_project_id: '',
    booking_id: '',
    buyer_id: '',
    approval_number: '',
    issuing_authority: 'Sub-Registrar / DTCP Perundurai',
    document_date: new Date().toISOString().split('T')[0],
    file_url: '',
    is_public: false,
    description: '',
  });

  // Add Buyer KYC Modal
  const [showAddBuyer, setShowAddBuyer] = useState(false);
  const [buyerForm, setBuyerForm] = useState({
    full_name: '',
    father_or_spouse_name: '',
    mobile_number: '',
    email: '',
    address: 'Perundurai, Erode District',
    aadhaar_number: '',
    pan_number: '',
  });

  // Queries
  const { data: myPartnerRes } = useQuery({
    queryKey: ['erpMyPartner'],
    queryFn: () => partnersApi.getMyPartnerDashboard(),
    enabled: hasToken && isAgentOnly,
    retry: 0,
  });

  const { data: partnersRes } = useQuery({
    queryKey: ['erpPartnersAll'],
    queryFn: () => partnersApi.listPartners(),
    enabled: hasToken && !isAgentOnly,
    retry: 0,
  });

  const { data: registrationAppsRes } = useQuery({
    queryKey: ['registrationApplications'],
    queryFn: () => membershipApi.listApplications(),
    enabled: hasToken && (canVerifyAdmin || isAgentOnly),
    retry: 0,
  });
  const registrationApplications: any[] = registrationAppsRes?.data || [];

  const { data: brokerageRes } = useQuery({
    queryKey: ['erpBrokerageAll'],
    queryFn: () => partnersApi.listBrokerage(),
    enabled: hasToken && (canVerifyFinance || isAgentOnly),
    retry: 0,
  });

  const { data: bookingsRes } = useQuery({
    queryKey: ['erpBookingsPartnerVault'],
    queryFn: () => landAllocationApi.listAllAllocations({ limit: 100 }),
    enabled: hasToken,
    retry: 0,
  });

  const { data: plotsRes } = useQuery({
    queryKey: ['erpPlotsPartnerVault'],
    queryFn: () => landApi.getLands({ limit: 100 }),
    retry: 0,
  });

  const { data: projectsRes } = useQuery({
    queryKey: ['erpProjectsPartnerVault'],
    queryFn: () => landApi.getProjects({ active_only: false }),
    retry: 0,
  });

  const { data: buyersRes } = useQuery({
    queryKey: ['erpBuyersVault'],
    queryFn: () => buyersApi.listBuyers({ limit: 100 }),
    enabled: hasToken && !isAgentOnly,
    retry: 0,
  });

  const { data: vaultDocsRes } = useQuery({
    queryKey: ['erpVaultDocs'],
    queryFn: () => documentsApi.listVault(),
    enabled: hasToken && !isAgentOnly,
    retry: 0,
  });

  const { data: usersRes } = useQuery({
    queryKey: ['erpUsersPartnerPicker'],
    queryFn: () => authApi.listUsers({ limit: 100 }),
    enabled: hasToken && canVerifyAdmin,
    retry: 0,
  });

  const partners: ChannelPartnerRecord[] = partnersRes?.data || [];
  const brokerages: BrokerageRecordApi[] = isAgentOnly
    ? myPartnerRes?.data?.brokerage_ledger || []
    : brokerageRes?.data || [];
  const bookings: PlotBookingRecord[] = bookingsRes?.data || [];
  const plots: ErpPlotRecord[] = plotsRes?.data || [];
  const projects: LayoutProjectRecord[] = projectsRes?.data || [];
  const buyers: BuyerProfileRecord[] = buyersRes?.data || [];
  const vaultDocs: VaultDocumentRecord[] = vaultDocsRes?.data || [];
  const usersList: any[] = usersRes?.data || [];

  const partnerById = useMemo(() => {
    const m: Record<string, ChannelPartnerRecord> = {};
    for (const p of partners) m[p.id] = p;
    return m;
  }, [partners]);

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

  const eligibleBookingsForBrokerage = useMemo(() => {
    const usedIds = new Set(brokerages.map((b) => b.booking_id));
    return bookings.filter(
      (b) =>
        Boolean(b.channel_partner_id) &&
        ['BOOKED', 'AGREEMENT_SIGNED', 'REGISTERED'].includes(String(b.booking_status).toUpperCase()) &&
        Number(b.total_paid_amount || 0) > 0 &&
        !usedIds.has(b.id)
    );
  }, [bookings, brokerages]);

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['erpPartnersAll'] });
    queryClient.invalidateQueries({ queryKey: ['erpPartnersVerified'] });
    queryClient.invalidateQueries({ queryKey: ['erpBrokerageAll'] });
    queryClient.invalidateQueries({ queryKey: ['erpMyPartner'] });
    queryClient.invalidateQueries({ queryKey: ['erpBuyersVault'] });
    queryClient.invalidateQueries({ queryKey: ['erpVaultDocs'] });
  };

  // Partner & Brokerage Mutations
  const registerPartnerMutation = useMutation({
    mutationFn: () =>
      partnersApi.registerPartner({
        user_id: partnerForm.user_id || undefined,
        agency_name: partnerForm.agency_name.trim() || undefined,
        rera_registration_number: partnerForm.rera_registration_number.trim(),
        pan_number: partnerForm.pan_number.trim().toUpperCase(),
        default_brokerage_rate: Number(partnerForm.default_brokerage_rate || 2.5),
        bank_name: partnerForm.bank_name.trim() || undefined,
        bank_account_number: partnerForm.bank_account_number.trim() || undefined,
        bank_ifsc: partnerForm.bank_ifsc.trim().toUpperCase() || undefined,
      }),
    onSuccess: () => {
      toast.success(L('RERA Partner Registered', 'RERA முகவர் பதிவு செய்யப்பட்டது'));
      setShowRegisterPartner(false);
      refreshAll();
    },
    onError: (err: any) => toast.error(L('Registration Failed', 'பதிவு தோல்வி'), err?.message),
  });

  const inviteLeaderMutation = useMutation({
    mutationFn: () => partnersApi.inviteLeader({
      ...leaderInviteForm,
      email: leaderInviteForm.email.trim(), full_name: leaderInviteForm.full_name.trim(),
      phone: leaderInviteForm.phone.trim(), rera_registration_number: leaderInviteForm.rera_registration_number.trim(),
      pan_number: leaderInviteForm.pan_number.trim().toUpperCase(), agency_name: leaderInviteForm.agency_name.trim() || undefined,
    }),
    onSuccess: () => { toast.success(L('Leader invitation created', 'தலைவர் அழைப்பு உருவாக்கப்பட்டது')); setShowLeaderInvite(false); setLeaderInviteForm({ email: '', full_name: '', phone: '', rera_registration_number: '', pan_number: '', agency_name: '' }); refreshAll(); },
    onError: (err: any) => toast.error(L('Invitation failed', 'அழைப்பு தோல்வி'), err?.message),
  });

  const leaderDocumentMutation = useMutation({
    mutationFn: () => {
      if (!leaderDocumentTarget) throw new Error('Choose a pending Leader application');
      return partnersApi.addLeaderApplicationDocument(leaderDocumentTarget.id, {
        ...leaderDocumentForm, title: leaderDocumentForm.title.trim(), approval_number: leaderDocumentForm.approval_number.trim(),
        issuing_authority: leaderDocumentForm.issuing_authority.trim(), file_url: leaderDocumentForm.file_url.trim(),
      });
    },
    onSuccess: () => { toast.success(L('Leader document added for verification', 'தலைவர் ஆவணம் சரிபார்ப்புக்கு சேர்க்கப்பட்டது')); setLeaderDocumentTarget(null); setLeaderDocumentForm({ document_type: 'RERA_LICENSE', title: '', approval_number: '', issuing_authority: '', file_url: '' }); refreshAll(); },
    onError: (err: any) => toast.error(L('Document submission failed', 'ஆவண சமர்ப்பிப்பு தோல்வி'), err?.message),
  });

  const verifyPartnerMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'VERIFIED' | 'SUSPENDED' }) =>
      partnersApi.verifyPartner(id, { verification_status: status }),
    onSuccess: () => {
      toast.success(L('Partner Status Updated', 'முகவர் நிலை மாற்றப்பட்டது'));
      refreshAll();
    },
    onError: (err: any) => toast.error(L('Update Failed', 'தோல்வி'), err?.message),
  });

  const calcBrokerageMutation = useMutation({
    mutationFn: () =>
      partnersApi.calculateBrokerage({
        booking_id: calcForm.booking_id,
        brokerage_rate_percent: Number(calcForm.brokerage_rate_percent || 2.5),
        tds_rate_percent: Number(calcForm.tds_rate_percent || 5),
        notes: calcForm.notes.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success(L('Flat RERA Brokerage Calculated', 'RERA கமிஷன் கணக்கிடப்பட்டது'));
      setShowCalcBrokerage(false);
      refreshAll();
    },
    onError: (err: any) => toast.error(L('Calculation Failed', 'கணக்கீடு தோல்வி'), err?.message),
  });

  const payoutMutation = useMutation({
    mutationFn: ({
      id,
      status,
      payout_reference,
    }: {
      id: string;
      status: 'APPROVED' | 'PAID';
      payout_reference?: string;
    }) => partnersApi.payoutBrokerage(id, { status, payout_reference }),
    onSuccess: () => {
      toast.success(L('Brokerage Payout Updated', 'கமிஷன் பட்டுவாடா புதுப்பிக்கப்பட்டது'));
      setPayoutTarget(null);
      setPayoutRef('');
      refreshAll();
    },
    onError: (err: any) => toast.error(L('Payout Update Failed', 'தோல்வி'), err?.message),
  });

  // Buyer KYC & Vault Mutations
  const createBuyerMutation = useMutation({
    mutationFn: () =>
      buyersApi.createBuyer({
        full_name: buyerForm.full_name.trim(),
        father_or_spouse_name: buyerForm.father_or_spouse_name.trim(),
        mobile_number: buyerForm.mobile_number.trim(),
        email: buyerForm.email.trim() || undefined,
        address: buyerForm.address.trim(),
        aadhaar_number: buyerForm.aadhaar_number.trim(),
        pan_number: buyerForm.pan_number.trim().toUpperCase() || undefined,
      }),
    onSuccess: () => {
      toast.success(L('Buyer KYC Profile Added', 'வாங்குநர் KYC சேர்க்கப்பட்டது'));
      setShowAddBuyer(false);
      refreshAll();
    },
    onError: (err: any) => toast.error(L('KYC Creation Failed', 'தோல்வி'), err?.message),
  });

  const reviewBuyerKycMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'VERIFIED' | 'REJECTED' }) =>
      buyersApi.reviewBuyerKyc(id, { kyc_status: status }),
    onSuccess: () => {
      toast.success(L('Buyer KYC Reviewed', 'KYC சரிபார்க்கப்பட்டது'));
      refreshAll();
    },
    onError: (err: any) => toast.error(L('KYC Review Failed', 'தோல்வி'), err?.message),
  });

  const uploadDocMutation = useMutation({
    mutationFn: () =>
      documentsApi.uploadVault({
        title: docForm.title.trim(),
        document_type: docForm.document_type,
        layout_project_id: docForm.layout_project_id || undefined,
        booking_id: docForm.booking_id || undefined,
        buyer_id: docForm.buyer_id || undefined,
        approval_number: docForm.approval_number.trim(),
        issuing_authority: docForm.issuing_authority.trim(),
        document_date: docForm.document_date || undefined,
        file_url: docForm.file_url.trim(),
        is_public: canVerifyAdmin ? docForm.is_public : false,
        description: docForm.description.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success(L('Document Saved to Vault', 'ஆவணம் பெட்டகத்தில் சேமிக்கப்பட்டது'));
      setShowUploadDoc(false);
      refreshAll();
    },
    onError: (err: any) => toast.error(L('Upload Failed', 'பதிவேற்றம் தோல்வி'), err?.message),
  });

  const verifyDocMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'VERIFIED' | 'REJECTED' }) =>
      documentsApi.verifyVault(id, { verification_status: status }),
    onSuccess: () => {
      toast.success(L('Document Verification Updated', 'ஆவண சரிபார்ப்பு புதுப்பிக்கப்பட்டது'));
      refreshAll();
    },
    onError: (err: any) => toast.error(L('Verification Failed', 'தோல்வி'), err?.message),
  });

  const filteredVaultDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vaultDocs.filter((d) => {
      const matchType = docTypeFilter === 'ALL' || d.document_type === docTypeFilter;
      const matchQ =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.approval_number.toLowerCase().includes(q) ||
        (d.project_name || '').toLowerCase().includes(q);
      return matchType && matchQ;
    });
  }, [vaultDocs, docTypeFilter, search]);

  return (
    <div className="space-y-6 page-transition">
      <ErpSessionNotice />

      <ModuleBanner
        icon={<Handshake className="w-6 h-6" />}
        title={
          isAgentOnly
            ? L('RERA Channel Partner Desk', 'RERA முகவர் தளம்')
            : L('RERA Channel Partners & Document Vault', 'RERA முகவர்கள் & ஆவணப் பெட்டகம்')
        }
        subtitle={L(
          'Manage flat 2%–5% RERA brokerage payouts, Buyer Aadhaar/PAN KYC, Patta/EC, DTCP & Sale Agreements.',
          'RERA முகவர் கமிஷன் பட்டுவாடா மற்றும் வாங்குநர் KYC, பட்டா/EC, DTCP & விற்பனை ஒப்பந்தங்களை நிர்வகிக்கவும்.'
        )}
        extraActions={
          <div className="flex flex-wrap gap-2">
            {activeTab === 'partners' && !isAgentOnly && (
              <>
                {canVerifyAdmin ? (
                  <Button variant="secondary" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={() => setShowLeaderInvite(true)}>
                    {L('Invite Leader', 'தலைவரை அழை')}
                  </Button>
                ) : (
                  <Button variant="secondary" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={() => setShowRegisterPartner(true)}>
                    {L('Register Agent', 'முகவர் சேர்')}
                  </Button>
                )}
                {canVerifyFinance && (
                  <Button
                    variant="gold"
                    size="sm"
                    leftIcon={<IndianRupee className="w-3.5 h-3.5" />}
                    onClick={() => {
                      setCalcForm((p) => ({
                        ...p,
                        booking_id: eligibleBookingsForBrokerage[0]?.id || '',
                      }));
                      setShowCalcBrokerage(true);
                    }}
                  >
                    {L('Calculate Brokerage', 'கமிஷன் கணக்கிடு')}
                  </Button>
                )}
              </>
            )}

            {activeTab === 'vault' && !isAgentOnly && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<UserCheck className="w-3.5 h-3.5" />}
                  onClick={() => setShowAddBuyer(true)}
                >
                  {L('Add Buyer KYC', 'வாங்குநர் KYC')}
                </Button>
                <Button
                  variant="gold"
                  size="sm"
                  leftIcon={<Upload className="w-3.5 h-3.5" />}
                  onClick={() => setShowUploadDoc(true)}
                >
                  {L('Upload Document', 'ஆவணம் பதிவேற்று')}
                </Button>
              </>
            )}
          </div>
        }
      />

      {(canVerifyAdmin || isAgentOnly) && registrationApplications.length > 0 && (
        <Card className="space-y-4 border-emerald-200 p-4 sm:p-5">
          <div>
            <h2 className="text-sm font-black text-emerald-950">{L('Member registration approvals', 'உறுப்பினர் பதிவு ஒப்புதல்கள்')}</h2>
            <p className="mt-1 text-xs text-slate-600">{L('Leader review and final Admin document verification are separate approval steps. Accounts remain inactive until password setup.', 'தலைவர் ஆய்வு மற்றும் நிர்வாக ஆவணச் சரிபார்ப்பு தனித்தனி படிகள். கடவுச்சொல் அமைக்கும் வரை கணக்குகள் செயலற்றவை.')}</p>
          </div>
          <div className="space-y-3">
            {registrationApplications.map((application: any) => (
              <div key={application.application_id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <div className="font-bold text-slate-950">{application.full_name} · {application.member_id}</div>
                    <div className="mt-1 text-xs text-slate-600">{application.email} · {application.mobile_number} · {application.aadhaar_number}</div>
                    <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-bold">
                      <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">{L('Leader', 'தலைவர்')}: {application.leader_review_status}</span>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-900">{L('Admin KYC', 'நிர்வாக KYC')}: {application.kyc_status}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isAgentOnly && application.leader_review_status === 'PENDING' && <>
                      <Button size="sm" onClick={async () => { try { await membershipApi.reviewLeaderApplication(application.application_id, { decision: 'APPROVED' }); queryClient.invalidateQueries({ queryKey: ['registrationApplications'] }); toast.success(L('Leader review approved', 'தலைவர் ஆய்வு ஒப்புதல்')); } catch (err: any) { toast.error(L('Review failed', 'ஆய்வு தோல்வி'), err?.message); } }}>{L('Approve review', 'ஒப்புதல்')}</Button>
                      <Button size="sm" variant="danger" onClick={async () => { const reason = window.prompt(L('Enter a rejection reason (at least 5 characters)', 'நிராகரிப்பு காரணத்தை உள்ளிடவும்')); if (!reason || reason.trim().length < 5) return; try { await membershipApi.reviewLeaderApplication(application.application_id, { decision: 'REJECTED', reason: reason.trim() }); queryClient.invalidateQueries({ queryKey: ['registrationApplications'] }); toast.success(L('Application rejected', 'விண்ணப்பம் நிராகரிக்கப்பட்டது')); } catch (err: any) { toast.error(L('Review failed', 'ஆய்வு தோல்வி'), err?.message); } }}>{L('Reject', 'நிராகரி')}</Button>
                    </>}
                    {canVerifyAdmin && application.leader_review_status === 'APPROVED' && application.kyc_status !== 'VERIFIED' && application.kyc_status !== 'REJECTED' && <>
                      <Button size="sm" onClick={async () => { try { const response: any = await membershipApi.reviewMemberKyc(application.application_id, { kyc_status: 'VERIFIED' }); const link = response?.data?.activation_path; if (link) window.prompt(L('Copy the one-time activation link and send it using your approved secure contact channel', 'ஒருமுறை செயல்படுத்தும் இணைப்பை பாதுகாப்பாக பகிரவும்'), `${window.location.origin}${link}`); queryClient.invalidateQueries({ queryKey: ['registrationApplications'] }); toast.success(L('Admin verification complete', 'நிர்வாக சரிபார்ப்பு முடிந்தது')); } catch (err: any) { toast.error(L('Verification failed', 'சரிபார்ப்பு தோல்வி'), err?.response?.data?.error?.message || err?.message); } }}>{L('Final Admin verify', 'இறுதி நிர்வாக சரிபார்ப்பு')}</Button>
                      <Button size="sm" variant="danger" onClick={async () => { const reason = window.prompt(L('Enter a rejection reason (at least 5 characters)', 'நிராகரிப்பு காரணத்தை உள்ளிடவும்')); if (!reason || reason.trim().length < 5) return; try { await membershipApi.reviewMemberKyc(application.application_id, { kyc_status: 'REJECTED', kyc_notes: reason.trim() }); queryClient.invalidateQueries({ queryKey: ['registrationApplications'] }); toast.success(L('Application rejected', 'விண்ணப்பம் நிராகரிக்கப்பட்டது')); } catch (err: any) { toast.error(L('Review failed', 'ஆய்வு தோல்வி'), err?.message); } }}>{L('Reject', 'நிராகரி')}</Button>
                    </>}
                  </div>
                </div>
                {canVerifyAdmin && application.documents?.length > 0 && (
                  <div className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-3">
                    {application.documents.map((doc: any) => <div key={doc.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px]">
                      <span className="font-bold text-slate-700">{doc.document_type}: {doc.verification_status}</span>
                      {doc.verification_status !== 'VERIFIED' && <button type="button" onClick={async () => { try { await documentsApi.verifyVault(doc.id, { verification_status: 'VERIFIED' }); queryClient.invalidateQueries({ queryKey: ['registrationApplications'] }); queryClient.invalidateQueries({ queryKey: ['erpVaultDocs'] }); toast.success(L('Document verified', 'ஆவணம் சரிபார்க்கப்பட்டது')); } catch (err: any) { toast.error(L('Document verification failed', 'ஆவண சரிபார்ப்பு தோல்வி'), err?.message); } }} className="font-extrabold text-emerald-800 underline">{L('Verify', 'சரிபார்')}</button>}
                    </div>)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Tabs & Filter Bar */}
      {!isAgentOnly && (
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('partners')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                activeTab === 'partners'
                  ? 'bg-[#064e3b] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {L('RERA Partners & Brokerage', 'RERA முகவர்கள் & கமிஷன்')} ({partners.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('vault')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                activeTab === 'vault'
                  ? 'bg-[#064e3b] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {L('KYC, Patta/EC & Sale Deeds', 'KYC, பட்டா/EC & ஆவணங்கள்')} ({vaultDocs.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-64">
              <Input
                placeholder={L('Search agent, doc title, number...', 'முகவர், ஆவணம் தேடுக...')}
                leftIcon={<Search className="w-4 h-4" />}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {activeTab === 'vault' && (
              <select
                aria-label="Document type filter"
                value={docTypeFilter}
                onChange={(e) => setDocTypeFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              >
                <option value="ALL">{L('All Document Types', 'அனைத்து ஆவணங்கள்')}</option>
                {VAULT_DOC_TYPES.map((dt) => (
                  <option key={dt} value={dt}>
                    {docTypeLabel(dt)}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: RERA CHANNEL PARTNERS & BROKERAGE */}
      {(activeTab === 'partners' || isAgentOnly) && (
        <div className="space-y-6">
          {isAgentOnly && myPartnerRes?.data?.partner && (
            <Card className="p-5 bg-emerald-50/70 border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold text-[#065f46] uppercase">
                  {myPartnerRes.data.partner.partner_code} •{' '}
                  {myPartnerRes.data.partner.rera_registration_number}
                </div>
                <div className="text-xs font-mono text-slate-600 mt-1">
                  {L('Referral Reference ID:', 'பரிந்துரை குறிப்பு எண்:')} {myPartnerRes.data.partner.referral_reference_id}
                </div>
                <div className="text-lg font-extrabold text-slate-950">
                  {myPartnerRes.data.partner.agency_name || user?.name}
                </div>
                <div className="text-xs text-slate-600">
                  {L('Approved Flat Brokerage Rate:', 'கமிஷன் விகிதம்:')}{' '}
                  <strong>{myPartnerRes.data.partner.default_brokerage_rate}%</strong>
                </div>
              </div>
              <Badge
                variant={getStatusBadgeVariant(myPartnerRes.data.partner.verification_status)}
                size="md"
              >
                {statusLabel(myPartnerRes.data.partner.verification_status)}
              </Badge>
            </Card>
          )}

          {!isAgentOnly && (
            <Card className="p-0 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800">
                  {L('Registered TNRERA Channel Partners', 'பதிவு செய்த TNRERA முகவர்கள்')}
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-black uppercase text-slate-600 bg-slate-50/60">
                      <th className="py-3 px-4">{L('Partner Code & Agency', 'குறியீடு & நிறுவனம்')}</th>
                      <th className="py-3 px-4">{L('TNRERA Reg No & PAN', 'TNRERA & PAN')}</th>
                      <th className="py-3 px-4">{L('Flat Rate', 'விகிதம் (%)')}</th>
                      <th className="py-3 px-4">{L('Status', 'நிலை')}</th>
                      <th className="py-3 px-4">{L('Actions', 'செயல்')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {partners.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500">
                          {L('No RERA agents registered yet.', 'RERA முகவர்கள் பதிவு செய்யப்படவில்லை.')}
                        </td>
                      </tr>
                    ) : (
                      partners.map((pt) => (
                        <tr key={pt.id} className="hover:bg-emerald-50/30">
                          <td className="py-3 px-4">
                            <div className="font-mono font-black text-slate-950">{pt.partner_code}</div>
                            <div className="text-[11px] font-semibold text-slate-700">
                              {pt.agency_name || L('Independent Agent', 'தனிநபர் முகவர்')}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono">
                            <div className="font-bold text-[#065f46]">{pt.rera_registration_number}</div>
                            <div className="text-[11px] text-slate-500">PAN: {pt.pan_number}</div>
                          </td>
                          <td className="py-3 px-4 font-mono font-black text-slate-900">
                            {pt.default_brokerage_rate}%
                          </td>
                          <td className="py-3 px-4">
                            <Badge variant={getStatusBadgeVariant(pt.verification_status)} size="sm">
                              {statusLabel(pt.verification_status)}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {canVerifyFinance && (
                              <div className="flex gap-1.5">
                                {pt.verification_status !== 'VERIFIED' && (
                                  <Button
                                    variant="gold"
                                    size="sm"
                                    onClick={() =>
                                      verifyPartnerMutation.mutate({ id: pt.id, status: 'VERIFIED' })
                                    }
                                  >
                                    {L('Verify RERA', 'அங்கீகரி')}
                                  </Button>
                                )}
                                {pt.verification_status !== 'SUSPENDED' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      verifyPartnerMutation.mutate({ id: pt.id, status: 'SUSPENDED' })
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-bold text-[11px] cursor-pointer"
                                  >
                                    {L('Suspend', 'நிறுத்து')}
                                  </button>
                                )}
                              </div>
                            )}
                            {canVerifyAdmin && pt.verification_status === 'PENDING' && (
                              <div className="mt-1 flex flex-wrap gap-1.5">
                                <Button variant="outline" size="sm" onClick={() => setLeaderDocumentTarget(pt)}>
                                  {L('Add application document', 'விண்ணப்ப ஆவணம் சேர்')}
                                </Button>
                                <button type="button" onClick={() => {
                                  const reason = window.prompt(L('Enter a rejection reason (at least 5 characters)', 'நிராகரிப்பு காரணத்தை உள்ளிடவும்'));
                                  if (reason && reason.trim().length >= 5) partnersApi.verifyPartner(pt.id, { verification_status: 'REJECTED', rejection_reason: reason.trim() }).then(refreshAll).catch((err: any) => toast.error(L('Rejection failed', 'நிராகரிப்பு தோல்வி'), err?.message));
                                }} className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-800">
                                  {L('Reject', 'நிராகரி')}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Single-Level Brokerage Ledger */}
          <Card className="p-0 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-800">
                {L('Single-Level Flat Brokerage Ledger (2%–5%)', 'நேரடி RERA கமிஷன் பட்டியல் (2%–5%)')}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-black uppercase text-slate-600 bg-slate-50/60">
                    <th className="py-3 px-4">{L('Booking & Agent', 'முன்பதிவு & முகவர்')}</th>
                    <th className="py-3 px-4 text-right">{L('Plot Sale Value', 'மனை மதிப்பு')}</th>
                    <th className="py-3 px-4 text-right">{L('Gross (Rate%)', 'மொத்த கமிஷன்')}</th>
                    <th className="py-3 px-4 text-right">{L('Net Payable (Post TDS)', 'நிகர தொகை')}</th>
                    <th className="py-3 px-4">{L('Payout Status', 'நிலை')}</th>
                    <th className="py-3 px-4">{L('Actions', 'செயல்')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {brokerages.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        {L(
                          'No brokerage payouts calculated yet.',
                          'இதுவரை கமிஷன் பட்டுவாடா கணக்கிடப்படவில்லை.'
                        )}
                      </td>
                    </tr>
                  ) : (
                    brokerages.map((br) => {
                      const bk = bookingById[br.booking_id];
                      const pt = partnerById[br.channel_partner_id];
                      return (
                        <tr key={br.id} className="hover:bg-emerald-50/30">
                          <td className="py-3 px-4">
                            <div className="font-mono font-bold text-slate-900">
                              {bk?.booking_number || br.booking_id.slice(0, 8)}
                            </div>
                            <div className="text-[11px] text-[#065f46] font-semibold">
                              {pt?.agency_name || pt?.partner_code || br.channel_partner_id.slice(0, 8)}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold">
                            {formatINR(Number(br.sale_value))}
                          </td>
                          <td className="py-3 px-4 text-right font-mono">
                            <div>{formatINR(Number(br.gross_brokerage))}</div>
                            <div className="text-[10px] text-slate-500">
                              {br.brokerage_rate_percent}% (-TDS {formatINR(Number(br.tds_amount))})
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-black text-[#064e3b]">
                            {formatINR(Number(br.net_payable))}
                          </td>
                          <td className="py-3 px-4">
                            <Badge variant={getStatusBadgeVariant(br.status)} size="sm">
                              {statusLabel(br.status)}
                            </Badge>
                            {br.payout_reference && (
                              <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                                UTR: {br.payout_reference}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {canVerifyFinance && (
                              <div className="flex gap-1.5">
                                {br.status === 'CALCULATED' && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                      payoutMutation.mutate({ id: br.id, status: 'APPROVED' })
                                    }
                                  >
                                    {L('Approve', 'ஒப்புதல்')}
                                  </Button>
                                )}
                                {(br.status === 'CALCULATED' || br.status === 'APPROVED') && (
                                  <Button
                                    variant="gold"
                                    size="sm"
                                    onClick={() => {
                                      setPayoutTarget(br);
                                      setPayoutRef(`NEFT-${Date.now().toString().slice(-6)}`);
                                    }}
                                  >
                                    {L('Mark Paid', 'பணம் செலுத்து')}
                                  </Button>
                                )}
                              </div>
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

      {/* TAB 2: BUYER KYC & PER-PLOT DOCUMENT VAULT */}
      {activeTab === 'vault' && !isAgentOnly && (
        <div className="space-y-6">
          {/* Buyer KYC Verification Table */}
          <Card className="p-0 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#065f46]" />
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800">
                  {L('Plot Buyer KYC Profiles', 'வாங்குநர் KYC விவரங்கள்')} ({buyers.length})
                </h2>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-black uppercase text-slate-600 bg-slate-50/60">
                    <th className="py-3 px-4">{L('Buyer Code & Name', 'வாங்குநர்')}</th>
                    <th className="py-3 px-4">{L('Mobile & City', 'கைபேசி & ஊர்')}</th>
                    <th className="py-3 px-4">{L('Aadhaar (Masked) & PAN', 'ஆதார் & PAN')}</th>
                    <th className="py-3 px-4">{L('KYC Status', 'நிலை')}</th>
                    <th className="py-3 px-4">{L('Review', 'சரிபார்ப்பு')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {buyers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        {L('No buyer profiles registered yet.', 'வாங்குநர் KYC பதிவுகள் இல்லை.')}
                      </td>
                    </tr>
                  ) : (
                    buyers.map((b) => (
                      <tr key={b.id} className="hover:bg-emerald-50/30">
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-[#065f46]">{b.buyer_code}</div>
                          <div className="font-extrabold text-slate-950">{b.full_name}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold">{b.mobile_number}</div>
                          <div className="text-[11px] text-slate-500">
                            {b.city}, {b.district}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono">
                          <div>{b.aadhaar_number}</div>
                          <div className="text-[11px] text-slate-500">{b.pan_number || 'PAN Pending'}</div>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={getStatusBadgeVariant(b.kyc_status)} size="sm">
                            {statusLabel(b.kyc_status)}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {canVerifyAdmin && b.kyc_status !== 'VERIFIED' && (
                            <div className="flex gap-1.5">
                              <Button
                                variant="gold"
                                size="sm"
                                leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                                onClick={() =>
                                  reviewBuyerKycMutation.mutate({ id: b.id, status: 'VERIFIED' })
                                }
                              >
                                {L('Verify KYC', 'சரிபார்')}
                              </Button>
                              <button
                                type="button"
                                onClick={() =>
                                  reviewBuyerKycMutation.mutate({ id: b.id, status: 'REJECTED' })
                                }
                                className="p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 cursor-pointer"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Document Vault Table */}
          <Card className="p-0 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#065f46]" />
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800">
                  {L('Patta/EC, DTCP, KYC & Sale Agreements Vault', 'பட்டா/EC, DTCP, KYC & பத்திரப் பெட்டகம்')}
                </h2>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-black uppercase text-slate-600 bg-slate-50/60">
                    <th className="py-3 px-4">{L('Document & Type', 'ஆவணம் & வகை')}</th>
                    <th className="py-3 px-4">{L('Linked Plot / Buyer / Ref', 'மனை / வாங்குநர் / எண்')}</th>
                    <th className="py-3 px-4">{L('Authority & Date', 'அதிகாரி & தேதி')}</th>
                    <th className="py-3 px-4">{L('Status', 'நிலை')}</th>
                    <th className="py-3 px-4">{L('View & Verify', 'பார்வை / சரிபார்')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredVaultDocs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        {L('No documents in vault yet.', 'பெட்டகத்தில் ஆவணங்கள் இல்லை.')}
                      </td>
                    </tr>
                  ) : (
                    filteredVaultDocs.map((doc) => {
                      const bk = doc.booking_id ? bookingById[doc.booking_id] : undefined;
                      const plot = bk ? plotById[bk.plot_id] : undefined;
                      const buyer = doc.buyer_id ? buyerById[doc.buyer_id] : undefined;
                      return (
                        <tr key={doc.id} className="hover:bg-emerald-50/30">
                          <td className="py-3 px-4">
                            <div className="font-extrabold text-slate-950">{doc.title}</div>
                            <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-[#065f46]">
                              {docTypeLabel(doc.document_type)}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-mono font-bold text-slate-900">
                              {doc.approval_number}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              {plot
                                ? `${plot.plot_number} (${bk?.booking_number})`
                                : doc.project_name || buyer?.full_name || '-'}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-800">{doc.issuing_authority}</div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {doc.document_date ? formatDate(doc.document_date) : formatDate(doc.created_at)}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <Badge variant={getStatusBadgeVariant(doc.verification_status)} size="sm">
                              {statusLabel(doc.verification_status)}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {doc.file_url.startsWith('http') ? (
                                <a
                                  href={doc.file_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] inline-flex items-center gap-1"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>{L('View File', 'திற')}</span>
                                </a>
                              ) : (
                                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-[11px] inline-flex items-center gap-1">
                                  <FileText className="w-3 h-3" /> {doc.file_url}
                                </span>
                              )}

                              {canVerifyAdmin && doc.verification_status !== 'VERIFIED' && (
                                <Button
                                  variant="gold"
                                  size="sm"
                                  onClick={() =>
                                    verifyDocMutation.mutate({ id: doc.id, status: 'VERIFIED' })
                                  }
                                >
                                  {L('Verify', 'சரிபார்')}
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
        </div>
      )}

      {/* MODAL: Register RERA Channel Partner */}
      <Modal isOpen={showLeaderInvite} onClose={() => setShowLeaderInvite(false)} title={L('Invite a Leader', 'தலைவரை அழை') }>
        <form onSubmit={(e) => { e.preventDefault(); inviteLeaderMutation.mutate(); }} className="space-y-3 text-xs">
          <p className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-emerald-950">{L('The account stays inactive until all required documents are verified and the invited Leader sets a password.', 'தேவையான ஆவணங்கள் சரிபார்க்கப்பட்டு கடவுச்சொல் அமைக்கும் வரை கணக்கு செயலற்றதாக இருக்கும்.')}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label={L('Full name *', 'முழுப் பெயர் *')} value={leaderInviteForm.full_name} onChange={(e) => setLeaderInviteForm({ ...leaderInviteForm, full_name: e.target.value })} required />
            <Input label={L('Email *', 'மின்னஞ்சல் *')} type="email" value={leaderInviteForm.email} onChange={(e) => setLeaderInviteForm({ ...leaderInviteForm, email: e.target.value })} required />
            <Input label={L('Mobile *', 'மொபைல் *')} value={leaderInviteForm.phone} onChange={(e) => setLeaderInviteForm({ ...leaderInviteForm, phone: e.target.value })} required />
            <Input label={L('RERA registration number *', 'RERA பதிவு எண் *')} value={leaderInviteForm.rera_registration_number} onChange={(e) => setLeaderInviteForm({ ...leaderInviteForm, rera_registration_number: e.target.value })} required />
            <Input label={L('PAN *', 'PAN *')} value={leaderInviteForm.pan_number} onChange={(e) => setLeaderInviteForm({ ...leaderInviteForm, pan_number: e.target.value })} required />
            <Input label={L('Agency (optional)', 'நிறுவனம் (விருப்பம்)')} value={leaderInviteForm.agency_name} onChange={(e) => setLeaderInviteForm({ ...leaderInviteForm, agency_name: e.target.value })} />
          </div>
          <div className="flex justify-end"><Button type="submit" variant="primary" isLoading={inviteLeaderMutation.isPending}>{L('Create invitation', 'அழைப்பை உருவாக்கு')}</Button></div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(leaderDocumentTarget)} onClose={() => setLeaderDocumentTarget(null)} title={L('Add Leader application document', 'தலைவர் விண்ணப்ப ஆவணம்')}>
        <form onSubmit={(e) => { e.preventDefault(); leaderDocumentMutation.mutate(); }} className="space-y-3 text-xs">
          <p className="text-slate-600">{leaderDocumentTarget?.rera_registration_number} · {L('Provide a private secure-storage URL or document reference. Verify it in the document vault after submission.', 'தனிப்பட்ட பாதுகாப்பான சேமிப்பு இணைப்பை வழங்கி, சமர்ப்பித்த பின் ஆவணப் பெட்டகத்தில் சரிபார்க்கவும்.')}</p>
          <label className="block font-bold text-slate-800">{L('Document type *', 'ஆவண வகை *')}
            <select className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5" value={leaderDocumentForm.document_type} onChange={(e) => setLeaderDocumentForm({ ...leaderDocumentForm, document_type: e.target.value as typeof leaderDocumentForm.document_type })}>
              <option value="RERA_LICENSE">RERA license</option><option value="IDENTITY_PROOF">Identity proof</option><option value="ADDRESS_PROOF">Address proof</option>
            </select>
          </label>
          <Input label={L('Document title *', 'ஆவணப் பெயர் *')} value={leaderDocumentForm.title} onChange={(e) => setLeaderDocumentForm({ ...leaderDocumentForm, title: e.target.value })} required />
          <Input label={L('Document number *', 'ஆவண எண் *')} value={leaderDocumentForm.approval_number} onChange={(e) => setLeaderDocumentForm({ ...leaderDocumentForm, approval_number: e.target.value })} required />
          <Input label={L('Issuing authority *', 'வழங்கிய அதிகாரம் *')} value={leaderDocumentForm.issuing_authority} onChange={(e) => setLeaderDocumentForm({ ...leaderDocumentForm, issuing_authority: e.target.value })} required />
          <Input label={L('Private storage URL / reference *', 'தனிப்பட்ட சேமிப்பு இணைப்பு *')} value={leaderDocumentForm.file_url} onChange={(e) => setLeaderDocumentForm({ ...leaderDocumentForm, file_url: e.target.value })} required />
          <div className="flex justify-end"><Button type="submit" variant="primary" isLoading={leaderDocumentMutation.isPending}>{L('Submit for verification', 'சரிபார்ப்புக்கு சமர்ப்பி')}</Button></div>
        </form>
      </Modal>

      <Modal
        isOpen={showRegisterPartner}
        onClose={() => setShowRegisterPartner(false)}
        title={L('Register TNRERA Channel Partner', 'புதிய RERA முகவர் பதிவு')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            registerPartnerMutation.mutate();
          }}
          className="space-y-3 text-xs"
        >
          {canVerifyAdmin && usersList.length > 0 && (
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                {L('Link Existing User Account (Optional)', 'பயனர் கணக்கு (விருப்பம்)')}
              </label>
              <select
                value={partnerForm.user_id}
                onChange={(e) => setPartnerForm({ ...partnerForm, user_id: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="">{L('-- Current Logged-in User --', '-- தற்போதைய பயனர் --')}</option>
                {usersList.map((u: any) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={L('Agency / Agent Name', 'நிறுவனம் / முகவர் பெயர்')}
              value={partnerForm.agency_name}
              onChange={(e) => setPartnerForm({ ...partnerForm, agency_name: e.target.value })}
            />
            <Input
              label={L('TNRERA License Number *', 'TNRERA பதிவு எண் *')}
              placeholder="TN/Agent/0142/2025"
              value={partnerForm.rera_registration_number}
              onChange={(e) =>
                setPartnerForm({ ...partnerForm, rera_registration_number: e.target.value })
              }
              required
            />
            <Input
              label={L('PAN Card Number *', 'PAN கார்டு எண் *')}
              placeholder="ABCDE1234F"
              value={partnerForm.pan_number}
              onChange={(e) => setPartnerForm({ ...partnerForm, pan_number: e.target.value })}
              required
            />
            <Input
              label={L('Default Brokerage Rate (2%–5%) *', 'கமிஷன் விகிதம் (2%–5%) *')}
              type="number"
              step="0.25"
              min={2}
              max={5}
              value={partnerForm.default_brokerage_rate}
              onChange={(e) =>
                setPartnerForm({ ...partnerForm, default_brokerage_rate: e.target.value })
              }
              required
            />
            <Input
              label={L('Bank Name', 'வங்கி பெயர்')}
              value={partnerForm.bank_name}
              onChange={(e) => setPartnerForm({ ...partnerForm, bank_name: e.target.value })}
            />
            <Input
              label={L('Bank IFSC Code', 'IFSC குறியீடு')}
              placeholder="SBIN0001234"
              value={partnerForm.bank_ifsc}
              onChange={(e) => setPartnerForm({ ...partnerForm, bank_ifsc: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowRegisterPartner(false)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button type="submit" variant="gold" isLoading={registerPartnerMutation.isPending}>
              {L('Register Partner', 'முகவர் சேர்')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Calculate Single-Level RERA Brokerage */}
      <Modal
        isOpen={showCalcBrokerage}
        onClose={() => setShowCalcBrokerage(false)}
        title={L('Calculate Flat RERA Brokerage (2%–5%)', 'நேரடி RERA கமிஷன் கணக்கீடு (2%–5%)')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            calcBrokerageMutation.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block font-bold text-slate-800 mb-1">
              {L('Verified Attributed Plot Booking *', 'சரிபார்க்கப்பட்ட முகவர் முன்பதிவு *')}
            </label>
            <select
              value={calcForm.booking_id}
              onChange={(e) => setCalcForm({ ...calcForm, booking_id: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              required
            >
              <option value="">{L('-- Select Eligible Booking --', '-- முன்பதிவைத் தேர்ந்தெடு --')}</option>
              {eligibleBookingsForBrokerage.map((bk) => {
                const plot = plotById[bk.plot_id];
                const pt = bk.channel_partner_id ? partnerById[bk.channel_partner_id] : undefined;
                return (
                  <option key={bk.id} value={bk.id}>
                    {bk.booking_number} • {plot?.plot_number || 'Plot'} •{' '}
                    {pt?.agency_name || pt?.partner_code || 'Agent'} (₹
                    {Number(bk.agreed_total_price).toLocaleString('en-IN')})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label={L('Brokerage Rate (2%–5%) *', 'விகிதம் (2%–5%) *')}
              type="number"
              step="0.25"
              min={2}
              max={5}
              value={calcForm.brokerage_rate_percent}
              onChange={(e) =>
                setCalcForm({ ...calcForm, brokerage_rate_percent: e.target.value })
              }
              required
            />
            <Input
              label={L('TDS Deduction % *', 'TDS விகிதம் % *')}
              type="number"
              step="0.5"
              min={0}
              max={20}
              value={calcForm.tds_rate_percent}
              onChange={(e) => setCalcForm({ ...calcForm, tds_rate_percent: e.target.value })}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowCalcBrokerage(false)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button type="submit" variant="gold" isLoading={calcBrokerageMutation.isPending}>
              {L('Calculate Commission', 'கணக்கிடு')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Mark Brokerage Paid */}
      <Modal
        isOpen={!!payoutTarget}
        onClose={() => setPayoutTarget(null)}
        title={L('Mark Brokerage Paid', 'கமிஷன் பட்டுவாடா உறுதி')}
      >
        {payoutTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              payoutMutation.mutate({
                id: payoutTarget.id,
                status: 'PAID',
                payout_reference: payoutRef.trim(),
              });
            }}
            className="space-y-4 text-xs"
          >
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 font-mono font-bold text-[#064e3b]">
              {L('Net Payable Amount:', 'செலுத்த வேண்டிய நிகர தொகை:')}{' '}
              {formatINR(Number(payoutTarget.net_payable))}
            </div>
            <Input
              label={L('Bank Transfer / UTR Reference *', 'வங்கி UTR குறிப்பு எண் *')}
              value={payoutRef}
              onChange={(e) => setPayoutRef(e.target.value)}
              required
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setPayoutTarget(null)}>
                {L('Cancel', 'ரத்து')}
              </Button>
              <Button type="submit" variant="gold" isLoading={payoutMutation.isPending}>
                {L('Confirm Paid', 'செலுத்தியது என சேமி')}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL: Add Buyer KYC */}
      <Modal
        isOpen={showAddBuyer}
        onClose={() => setShowAddBuyer(false)}
        title={L('Add Plot Buyer KYC Profile', 'புதிய வாங்குநர் KYC பதிவு')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createBuyerMutation.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={L('Buyer Full Name *', 'வாங்குநர் முழு பெயர் *')}
              value={buyerForm.full_name}
              onChange={(e) => setBuyerForm({ ...buyerForm, full_name: e.target.value })}
              required
            />
            <Input
              label={L('Father / Spouse Name *', 'தந்தை / கணவர் பெயர் *')}
              value={buyerForm.father_or_spouse_name}
              onChange={(e) =>
                setBuyerForm({ ...buyerForm, father_or_spouse_name: e.target.value })
              }
              required
            />
            <Input
              label={L('10-Digit Mobile *', 'கைபேசி எண் *')}
              value={buyerForm.mobile_number}
              onChange={(e) => setBuyerForm({ ...buyerForm, mobile_number: e.target.value })}
              required
            />
            <Input
              label={L('12-Digit Aadhaar *', 'ஆதார் எண் (12 இலக்கம்) *')}
              value={buyerForm.aadhaar_number}
              onChange={(e) => setBuyerForm({ ...buyerForm, aadhaar_number: e.target.value })}
              required
            />
            <Input
              label={L('PAN Card Number', 'PAN கார்டு எண்')}
              placeholder="ABCDE1234F"
              value={buyerForm.pan_number}
              onChange={(e) => setBuyerForm({ ...buyerForm, pan_number: e.target.value })}
            />
            <Input
              label={L('Email (Optional)', 'மின்னஞ்சல்')}
              type="email"
              value={buyerForm.email}
              onChange={(e) => setBuyerForm({ ...buyerForm, email: e.target.value })}
            />
          </div>
          <Input
            label={L('Permanent Address *', 'முகவரி *')}
            value={buyerForm.address}
            onChange={(e) => setBuyerForm({ ...buyerForm, address: e.target.value })}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowAddBuyer(false)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button type="submit" variant="gold" isLoading={createBuyerMutation.isPending}>
              {L('Save Buyer KYC', 'KYC சேமி')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Upload KYC / Patta / EC / DTCP / Sale Agreement Document */}
      <Modal
        isOpen={showUploadDoc}
        onClose={() => setShowUploadDoc(false)}
        title={L('Upload Plot / Buyer Document to Vault', 'ஆவணப் பெட்டகத்தில் பதிவேற்று')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            uploadDocMutation.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={L('Document Title *', 'ஆவணப் பெயர் *')}
              placeholder={L('e.g. Plot #10 Sale Agreement', 'எ.கா: மனை #10 விற்பனை ஒப்பந்தம்')}
              value={docForm.title}
              onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
              required
            />
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                {L('Document Type *', 'ஆவண வகை *')}
              </label>
              <select
                value={docForm.document_type}
                onChange={(e) => setDocForm({ ...docForm, document_type: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                {VAULT_DOC_TYPES.map((dt) => (
                  <option key={dt} value={dt}>
                    {docTypeLabel(dt)}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label={L('Doc / Approval No *', 'ஆவண / அனுமதி எண் *')}
              placeholder="e.g. PATTA-2026-901"
              value={docForm.approval_number}
              onChange={(e) => setDocForm({ ...docForm, approval_number: e.target.value })}
              required
            />
            <Input
              label={L('Issuing Authority *', 'வழங்கிய அலுவலகம் *')}
              value={docForm.issuing_authority}
              onChange={(e) => setDocForm({ ...docForm, issuing_authority: e.target.value })}
              required
            />
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                {L('Link Plot Booking (Optional)', 'மனை முன்பதிவு (விருப்பம்)')}
              </label>
              <select
                value={docForm.booking_id}
                onChange={(e) => setDocForm({ ...docForm, booking_id: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="">{L('-- None / Project Level --', '-- எதுவுமில்லை --')}</option>
                {bookings.map((bk) => {
                  const plot = plotById[bk.plot_id];
                  return (
                    <option key={bk.id} value={bk.id}>
                      {bk.booking_number} • {plot?.plot_number || 'Plot'}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                {L('Link Buyer (Optional)', 'வாங்குநர் (விருப்பம்)')}
              </label>
              <select
                value={docForm.buyer_id}
                onChange={(e) => setDocForm({ ...docForm, buyer_id: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="">{L('-- Choose Buyer --', '-- வாங்குநர் --')}</option>
                {buyers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.full_name} ({b.buyer_code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                {L('Layout Project (Optional)', 'திட்டம் (விருப்பம்)')}
              </label>
              <select
                value={docForm.layout_project_id}
                onChange={(e) => setDocForm({ ...docForm, layout_project_id: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="">{L('-- Choose Layout --', '-- திட்டம் --')}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label={L('Document Date', 'ஆவண தேதி')}
              type="date"
              value={docForm.document_date}
              onChange={(e) => setDocForm({ ...docForm, document_date: e.target.value })}
            />
          </div>

          <Input
            label={L('Document URL / Scan File Reference *', 'ஆவண இணைப்பு / கோப்பு பெயர் *')}
            placeholder="https://drive.google.com/... or /docs/patta-plot-10.pdf"
            value={docForm.file_url}
            onChange={(e) => setDocForm({ ...docForm, file_url: e.target.value })}
            required
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowUploadDoc(false)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button type="submit" variant="gold" isLoading={uploadDocMutation.isPending}>
              {L('Upload to Vault', 'சேமி')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
