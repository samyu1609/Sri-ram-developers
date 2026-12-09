import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarCheck,
  CheckCircle2,
  Flame,
  LayoutGrid,
  List,
  Phone,
  PhoneCall,
  Plus,
  Search,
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
import { authApi, enquiryApi, landApi, siteVisitsApi } from '@/services/api';
import { isAdminRole, normalizeRole } from '@/services/permissionService';
import { extractLeadTemp, formatNotesWithTemp, useErpLang } from '@/utils/erpI18n';
import { formatDateTime, formatINR } from '@/utils/formatters';
import type { EnquiryRecord, LeadTemperature, SiteVisitRecord } from '@/types/erp';
import { getAccessToken } from '../../services/session';

type CrmTab = 'enquiries' | 'visits';
type ViewStyle = 'table' | 'board';

interface LeadsSiteVisitsCrmPageProps {
  defaultTab?: CrmTab;
}

export const LeadsSiteVisitsCrmPage: React.FC<LeadsSiteVisitsCrmPageProps> = ({
  defaultTab = 'enquiries',
}) => {
  const { user, role } = useAuth();
  const { L, statusLabel } = useErpLang();
  const toast = useToast();
  const queryClient = useQueryClient();
  const currentRole = normalizeRole(role || user?.role);
  const canAssignStaff = isAdminRole(currentRole);
  const hasToken = Boolean(getAccessToken());

  const [activeTab, setActiveTab] = useState<CrmTab>(defaultTab);
  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);
  const [viewStyle, setViewStyle] = useState<ViewStyle>('table');
  const [search, setSearch] = useState('');
  const [tempFilter, setTempFilter] = useState<'ALL' | LeadTemperature>('ALL');
  const [visitStatusFilter, setVisitStatusFilter] = useState<string>('ALL');

  // Add Lead Modal
  const [showAddLead, setShowAddLead] = useState(false);
  const [leadForm, setLeadForm] = useState({
    prospect_name: '',
    prospect_phone: '',
    prospect_email: '',
    interested_project: 'Sri Ram City - Royal Enclave',
    preferred_budget: '1500000',
    temp: 'HOT' as LeadTemperature,
    notes: '',
  });

  // Add Site Visit Modal
  const [showAddVisit, setShowAddVisit] = useState(false);
  const defaultVisitDate = `${new Date(Date.now() + 86400000).toISOString().split('T')[0]}T10:30`;
  const [visitForm, setVisitForm] = useState({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    project_name: 'Sri Ram City - Royal Enclave',
    scheduled_datetime: defaultVisitDate,
    pickup_required: true,
    pickup_location: 'Perundurai Bus Stand',
  });

  // Fetch Leads, Site Visits, Projects & Staff
  const { data: enquiriesRes, isLoading: enquiriesLoading } = useQuery({
    queryKey: ['erpCrmEnquiries'],
    queryFn: () => enquiryApi.listEnquiries({ limit: 100 }),
    enabled: hasToken,
  });

  const { data: visitsRes, isLoading: visitsLoading } = useQuery({
    queryKey: ['erpCrmVisits'],
    queryFn: () => siteVisitsApi.listSiteVisits({ limit: 100 }),
    enabled: hasToken,
  });

  const { data: projectsRes } = useQuery({
    queryKey: ['erpProjectsSelect'],
    queryFn: () => landApi.getProjects({ active_only: true }),
    retry: 0,
  });

  const { data: usersRes } = useQuery({
    queryKey: ['erpStaffUsers'],
    queryFn: () => authApi.listUsers({ limit: 100 }),
    enabled: hasToken && canAssignStaff,
    retry: 0,
  });

  const enquiries: EnquiryRecord[] = enquiriesRes?.data || [];
  const visits: SiteVisitRecord[] = visitsRes?.data || [];
  const projects: any[] = projectsRes?.data || [];
  const staffList: any[] = (usersRes?.data || []).filter((u: any) => {
    const names = (u.roles || []).map((r: any) => String(typeof r === 'string' ? r : r.name).toUpperCase());
    return !names.includes('CUSTOMER') && !names.includes('RERA_AGENT');
  });

  const staffNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of usersRes?.data || []) {
      map[String(s.id)] = s.full_name || s.email;
    }
    return map;
  }, [usersRes]);

  const createLeadMutation = useMutation({
    mutationFn: () =>
      enquiryApi.submitEnquiry({
        prospect_name: leadForm.prospect_name.trim(),
        prospect_phone: leadForm.prospect_phone.trim(),
        prospect_email: leadForm.prospect_email.trim() || undefined,
        interested_project: leadForm.interested_project,
        preferred_budget: Number(leadForm.preferred_budget || 0) || undefined,
        notes: formatNotesWithTemp(leadForm.temp, leadForm.notes),
      }),
    onSuccess: () => {
      toast.success(L('Walk-in Lead Added', 'புதிய வாடிக்கையாளர் சேர்க்கப்பட்டார்'));
      setShowAddLead(false);
      setLeadForm({
        prospect_name: '',
        prospect_phone: '',
        prospect_email: '',
        interested_project: projects[0]?.name || 'Sri Ram City - Royal Enclave',
        preferred_budget: '1500000',
        temp: 'HOT',
        notes: '',
      });
      queryClient.invalidateQueries({ queryKey: ['erpCrmEnquiries'] });
      queryClient.invalidateQueries({ queryKey: ['erpEnquiriesSummary'] });
    },
    onError: (err: any) => {
      toast.error(L('Lead Creation Failed', 'பதிவு தோல்வி'), err?.message);
    },
  });

  const updateLeadMutation = useMutation({
    mutationFn: ({
      id,
      status,
      assigned_staff_id,
      notes,
    }: {
      id: string;
      status?: string;
      assigned_staff_id?: string;
      notes?: string;
    }) => enquiryApi.updateEnquiry(id, { status, assigned_staff_id, notes }),
    onSuccess: () => {
      toast.success(L('Lead Updated', 'விசாரணை புதுப்பிக்கப்பட்டது'));
      queryClient.invalidateQueries({ queryKey: ['erpCrmEnquiries'] });
      queryClient.invalidateQueries({ queryKey: ['erpEnquiriesSummary'] });
    },
    onError: (err: any) => {
      toast.error(L('Update Failed', 'புதுப்பிப்பு தோல்வி'), err?.message);
    },
  });

  const createVisitMutation = useMutation({
    mutationFn: () => {
      const dt =
        visitForm.scheduled_datetime.length === 16
          ? `${visitForm.scheduled_datetime}:00`
          : visitForm.scheduled_datetime;
      return siteVisitsApi.bookSiteVisit({
        customer_name: visitForm.customer_name.trim(),
        customer_phone: visitForm.customer_phone.trim(),
        customer_email: visitForm.customer_email.trim() || undefined,
        project_name: visitForm.project_name,
        scheduled_datetime: dt,
        pickup_required: visitForm.pickup_required,
        pickup_location: visitForm.pickup_required ? visitForm.pickup_location : undefined,
      });
    },
    onSuccess: () => {
      toast.success(L('Site Visit Scheduled', 'தளப்பார்வை திட்டமிடப்பட்டது'));
      setShowAddVisit(false);
      queryClient.invalidateQueries({ queryKey: ['erpCrmVisits'] });
      queryClient.invalidateQueries({ queryKey: ['erpSiteVisitsSummary'] });
    },
    onError: (err: any) => {
      toast.error(L('Visit Booking Failed', 'தளப்பார்வை பிழை'), err?.message);
    },
  });

  const updateVisitMutation = useMutation({
    mutationFn: ({
      id,
      statusUpdate,
      feedback,
      assignedStaffId,
    }: {
      id: string;
      statusUpdate: string;
      feedback?: string;
      assignedStaffId?: string;
    }) => siteVisitsApi.updateSiteVisit(id, statusUpdate, feedback, assignedStaffId),
    onSuccess: () => {
      toast.success(L('Site Visit Updated', 'தளப்பார்வை நிலை மாற்றப்பட்டது'));
      queryClient.invalidateQueries({ queryKey: ['erpCrmVisits'] });
      queryClient.invalidateQueries({ queryKey: ['erpSiteVisitsSummary'] });
    },
    onError: (err: any) => {
      toast.error(L('Update Failed', 'பிழை'), err?.message);
    },
  });

  const filteredEnquiries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries
      .map((e) => ({
        ...e,
        ...extractLeadTemp(e.notes),
      }))
      .filter((e) => {
        const matchSearch =
          !q ||
          e.prospect_name.toLowerCase().includes(q) ||
          e.prospect_phone.includes(q) ||
          (e.interested_project || '').toLowerCase().includes(q);
        const matchTemp = tempFilter === 'ALL' || e.temp === tempFilter;
        return matchSearch && matchTemp;
      });
  }, [enquiries, search, tempFilter]);

  const filteredVisits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visits.filter((v) => {
      const matchSearch =
        !q ||
        v.customer_name.toLowerCase().includes(q) ||
        v.customer_phone.includes(q) ||
        v.project_name.toLowerCase().includes(q);
      const matchStatus = visitStatusFilter === 'ALL' || v.status === visitStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [visits, search, visitStatusFilter]);

  const tempPillClass = (t: LeadTemperature) => {
    if (t === 'HOT') return 'bg-rose-100 text-rose-900 border-rose-300';
    if (t === 'WARM') return 'bg-amber-100 text-amber-900 border-amber-300';
    return 'bg-slate-100 text-slate-700 border-slate-300';
  };

  return (
    <div className="space-y-6 page-transition">
      <ErpSessionNotice />

      <ModuleBanner
        icon={<PhoneCall className="w-6 h-6" />}
        title={L('Leads & Site Visits CRM', 'வாடிக்கையாளர் விசாரணை & தளப்பார்வை CRM')}
        subtitle={L(
          'Manage walk-in/phone leads, set Hot/Warm/Cold priority, assign staff, and track site visits.',
          'அலுவலக மற்றும் தொலைபேசி விசாரணைகளை நிர்வகிக்கவும், முன்னுரிமை அமைக்கவும், தளப்பார்வைகளை முடிக்கவும்.'
        )}
        primaryAction={{
          label:
            activeTab === 'enquiries'
              ? L('Add Walk-in Lead', 'புதிய விசாரணை சேர்')
              : L('Schedule Site Visit', 'தளப்பார்வை சேர்'),
          icon: <Plus className="w-4 h-4" />,
          onClick: () => (activeTab === 'enquiries' ? setShowAddLead(true) : setShowAddVisit(true)),
        }}
      />

      {/* Tabs & View Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('enquiries')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === 'enquiries'
                ? 'bg-[#064e3b] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {L('Walk-in / Phone Leads', 'விசாரணைகள்')} ({enquiries.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('visits')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === 'visits'
                ? 'bg-[#064e3b] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {L('Site Visits', 'தளப்பார்வைகள்')} ({visits.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-full sm:w-64">
            <Input
              placeholder={L('Search name, mobile, layout...', 'பெயர், எண் தேடுக...')}
              leftIcon={<Search className="w-4 h-4" />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {activeTab === 'enquiries' ? (
            <>
              <div className="flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setViewStyle('table')}
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    viewStyle === 'table' ? 'bg-white text-[#064e3b] shadow-xs' : 'text-slate-600'
                  }`}
                  title={L('Table View', 'பட்டியல்')}
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewStyle('board')}
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    viewStyle === 'board' ? 'bg-white text-[#064e3b] shadow-xs' : 'text-slate-600'
                  }`}
                  title={L('Priority Board', 'முன்னுரிமைப் பலகை')}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>

              {(['ALL', 'HOT', 'WARM', 'COLD'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTempFilter(t)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    tempFilter === t
                      ? 'bg-[#065f46] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t === 'ALL' ? L('All', 'அனைத்தும்') : statusLabel(t)}
                </button>
              ))}
            </>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'SCHEDULED', 'CONFIRMED', 'COMPLETED', 'NO_SHOW'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setVisitStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    visitStatusFilter === st
                      ? 'bg-[#065f46] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {st === 'ALL' ? L('All Visits', 'அனைத்தும்') : statusLabel(st)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* TAB 1: ENQUIRIES / LEADS */}
      {activeTab === 'enquiries' && viewStyle === 'board' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {(['HOT', 'WARM', 'COLD'] as const).map((bucket) => {
            const bucketLeads = filteredEnquiries.filter((e) => e.temp === bucket);
            return (
              <Card key={bucket} className="p-4 space-y-3 bg-slate-50/70">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-black border ${tempPillClass(bucket)}`}>
                    <Flame className="w-3.5 h-3.5 inline mr-1" />
                    {statusLabel(bucket)}
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-600">{bucketLeads.length}</span>
                </div>

                <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                  {bucketLeads.length === 0 ? (
                    <div className="text-xs text-slate-500 text-center py-6">
                      {L('No leads in this priority.', 'இதில் விசாரணைகள் இல்லை.')}
                    </div>
                  ) : (
                    bucketLeads.map((lead) => (
                      <div
                        key={lead.id}
                        className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-extrabold text-slate-950">{lead.prospect_name}</div>
                            <a
                              href={`tel:${lead.prospect_phone}`}
                              className="font-mono text-[#065f46] font-bold inline-flex items-center gap-1 hover:underline"
                            >
                              <Phone className="w-3 h-3" /> {lead.prospect_phone}
                            </a>
                          </div>
                          <Badge variant={getStatusBadgeVariant(lead.status)} size="sm">
                            {statusLabel(lead.status)}
                          </Badge>
                        </div>

                        <div className="text-[11px] text-slate-600">
                          {lead.interested_project || 'General Inquiry'}
                          {lead.preferred_budget ? ` • ${formatINR(Number(lead.preferred_budget))}` : ''}
                        </div>
                        {lead.cleanNotes && (
                          <div className="text-[11px] text-slate-500 italic line-clamp-2">{lead.cleanNotes}</div>
                        )}

                        <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-100">
                          {(['HOT', 'WARM', 'COLD'] as const).map((tOpt) => (
                            <button
                              key={tOpt}
                              type="button"
                              onClick={() =>
                                updateLeadMutation.mutate({
                                  id: lead.id,
                                  notes: formatNotesWithTemp(tOpt, lead.cleanNotes),
                                })
                              }
                              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer border ${
                                lead.temp === tOpt
                                  ? tempPillClass(tOpt)
                                  : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {tOpt}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              setVisitForm((prev) => ({
                                ...prev,
                                customer_name: lead.prospect_name,
                                customer_phone: lead.prospect_phone,
                                customer_email: lead.prospect_email || '',
                                project_name: lead.interested_project || prev.project_name,
                              }));
                              setShowAddVisit(true);
                            }}
                            className="ml-auto px-2 py-0.5 rounded bg-emerald-50 text-[#065f46] border border-emerald-200 font-bold text-[10px] cursor-pointer hover:bg-emerald-100"
                          >
                            + {L('Visit', 'பார்வை')}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {activeTab === 'enquiries' && viewStyle === 'table' && (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-black uppercase text-slate-600">
                  <th className="py-3 px-4">{L('Buyer / Mobile', 'பெயர் / கைபேசி')}</th>
                  <th className="py-3 px-4">{L('Interested Layout & Budget', 'திட்டம் & பட்ஜெட்')}</th>
                  <th className="py-3 px-4">{L('Priority', 'முன்னுரிமை')}</th>
                  <th className="py-3 px-4">{L('Stage Status', 'நிலை')}</th>
                  <th className="py-3 px-4">{L('Assigned Staff', 'பணியாளர்')}</th>
                  <th className="py-3 px-4">{L('Quick Actions', 'செயல்')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {enquiriesLoading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      {L('Loading enquiries...', 'விசாரணைகள் ஏற்றப்படுகிறது...')}
                    </td>
                  </tr>
                ) : filteredEnquiries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      {L('No matching leads found.', 'பொருத்தமான விசாரணைகள் இல்லை.')}
                    </td>
                  </tr>
                ) : (
                  filteredEnquiries.map((lead) => (
                    <tr key={lead.id} className="hover:bg-emerald-50/35">
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-slate-950">{lead.prospect_name}</div>
                        <a
                          href={`tel:${lead.prospect_phone}`}
                          className="text-xs font-mono font-bold text-[#065f46] hover:underline"
                        >
                          {lead.prospect_phone}
                        </a>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{lead.interested_project || '-'}</div>
                        <div className="text-[11px] text-slate-500">
                          {lead.preferred_budget ? formatINR(Number(lead.preferred_budget)) : '-'}
                          {lead.cleanNotes ? ` • ${lead.cleanNotes}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1">
                          {(['HOT', 'WARM', 'COLD'] as const).map((tOpt) => (
                            <button
                              key={tOpt}
                              type="button"
                              onClick={() =>
                                updateLeadMutation.mutate({
                                  id: lead.id,
                                  notes: formatNotesWithTemp(tOpt, lead.cleanNotes),
                                })
                              }
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border cursor-pointer ${
                                lead.temp === tOpt
                                  ? tempPillClass(tOpt)
                                  : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {tOpt}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label="Lead stage status"
                          value={lead.status}
                          onChange={(e) => updateLeadMutation.mutate({ id: lead.id, status: e.target.value })}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white text-slate-900 focus:border-[#065f46] outline-none"
                        >
                          {(['NEW', 'CONTACTED', 'SITE_VISIT_SCHEDULED', 'CONVERTED', 'CLOSED'] as const).map(
                            (st) => (
                              <option key={st} value={st}>
                                {statusLabel(st)}
                              </option>
                            )
                          )}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        {canAssignStaff ? (
                          <select
                            aria-label="Assign staff"
                            value={lead.assigned_staff_id || ''}
                            onChange={(e) => {
                              if (!e.target.value) return;
                              updateLeadMutation.mutate({
                                id: lead.id,
                                assigned_staff_id: e.target.value,
                              });
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white text-slate-900 max-w-[160px]"
                          >
                            <option value="">{L('-- Assign Staff --', '-- பணியாளர் தேர்வு --')}</option>
                            {staffList.map((st: any) => (
                              <option key={st.id} value={st.id}>
                                {st.full_name || st.email}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1">
                            <UserCheck className="w-3.5 h-3.5 text-[#065f46]" />
                            {lead.assigned_staff_id
                              ? staffNameById[lead.assigned_staff_id] || L('Assigned to Me', 'எனக்கு ஒதுக்கப்பட்டது')
                              : L('Unassigned', 'ஒதுக்கப்படவில்லை')}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setVisitForm((prev) => ({
                              ...prev,
                              customer_name: lead.prospect_name,
                              customer_phone: lead.prospect_phone,
                              customer_email: lead.prospect_email || '',
                              project_name: lead.interested_project || prev.project_name,
                            }));
                            setShowAddVisit(true);
                          }}
                        >
                          {L('Book Site Visit', 'தளப்பார்வை பதிவு')}
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 2: SITE VISITS */}
      {activeTab === 'visits' && (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-black uppercase text-slate-600">
                  <th className="py-3 px-4">{L('Customer & Phone', 'வாடிக்கையாளர்')}</th>
                  <th className="py-3 px-4">{L('Layout Project', 'திட்டம்')}</th>
                  <th className="py-3 px-4">{L('Visit Date & Pickup', 'தேதி & பிக்கப்')}</th>
                  <th className="py-3 px-4">{L('Status', 'நிலை')}</th>
                  <th className="py-3 px-4">{L('Actions', 'செயல்')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {visitsLoading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      {L('Loading site visits...', 'தளப்பார்வைகள் ஏற்றப்படுகிறது...')}
                    </td>
                  </tr>
                ) : filteredVisits.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      {L('No scheduled site visits found.', 'தளப்பார்வை பதிவுகள் இல்லை.')}
                    </td>
                  </tr>
                ) : (
                  filteredVisits.map((visit) => (
                    <tr key={visit.id} className="hover:bg-emerald-50/35">
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-slate-950">{visit.customer_name}</div>
                        <a
                          href={`tel:${visit.customer_phone}`}
                          className="font-mono text-[#065f46] font-bold hover:underline"
                        >
                          {visit.customer_phone}
                        </a>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">{visit.project_name}</td>
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-slate-900">
                          {formatDateTime(visit.scheduled_datetime)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {visit.pickup_required
                            ? `${L('Pickup:', 'வாகனம்:')} ${visit.pickup_location || 'Perundurai'}`
                            : L('Self Visit', 'நேரடி வருகை')}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={getStatusBadgeVariant(visit.status)} size="sm">
                          {statusLabel(visit.status)}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {visit.status !== 'COMPLETED' && (
                            <Button
                              variant="gold"
                              size="sm"
                              leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                              onClick={() =>
                                updateVisitMutation.mutate({
                                  id: visit.id,
                                  statusUpdate: 'COMPLETED',
                                  feedback: 'Completed via CRM Desk',
                                })
                              }
                            >
                              {L('Mark Done', 'முடிந்தது')}
                            </Button>
                          )}
                          {visit.status === 'SCHEDULED' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                updateVisitMutation.mutate({
                                  id: visit.id,
                                  statusUpdate: 'CONFIRMED',
                                })
                              }
                            >
                              {L('Confirm', 'உறுதி')}
                            </Button>
                          )}
                          {visit.status !== 'CANCELLED' && visit.status !== 'COMPLETED' && (
                            <button
                              type="button"
                              onClick={() =>
                                updateVisitMutation.mutate({
                                  id: visit.id,
                                  statusUpdate: 'NO_SHOW',
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-800 font-bold text-[11px] hover:bg-rose-100 cursor-pointer inline-flex items-center gap-1"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              {L('No Show', 'வரவில்லை')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* MODAL: Add Walk-in / Phone Lead */}
      <Modal
        isOpen={showAddLead}
        onClose={() => setShowAddLead(false)}
        title={L('Add Walk-in / Phone Lead', 'புதிய வாடிக்கையாளர் விசாரணை')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createLeadMutation.mutate();
          }}
          className="space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={L('Customer Name *', 'வாடிக்கையாளர் பெயர் *')}
              value={leadForm.prospect_name}
              onChange={(e) => setLeadForm({ ...leadForm, prospect_name: e.target.value })}
              required
            />
            <Input
              label={L('10-Digit Mobile *', 'கைபேசி எண் *')}
              placeholder="9791666137"
              value={leadForm.prospect_phone}
              onChange={(e) => setLeadForm({ ...leadForm, prospect_phone: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                {L('Interested Layout', 'விருப்பமான திட்டம்')}
              </label>
              <select
                value={leadForm.interested_project}
                onChange={(e) => setLeadForm({ ...leadForm, interested_project: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
              >
                <option value="Sri Ram City - Royal Enclave">Sri Ram City - Royal Enclave</option>
                <option value="Kaveri Green Farmland Orchards">Kaveri Green Farmland Orchards</option>
                {projects.map((p: any) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label={L('Approx Budget (₹)', 'தோராய பட்ஜெட் (₹)')}
              type="number"
              value={leadForm.preferred_budget}
              onChange={(e) => setLeadForm({ ...leadForm, preferred_budget: e.target.value })}
            />
          </div>

          <div>
            <label className="block font-bold text-slate-800 mb-1.5">
              {L('Lead Temperature', 'முன்னுரிமை நிலை')}
            </label>
            <div className="flex gap-2">
              {(['HOT', 'WARM', 'COLD'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setLeadForm({ ...leadForm, temp: t })}
                  className={`flex-1 py-2 rounded-xl font-extrabold border cursor-pointer ${
                    leadForm.temp === t
                      ? tempPillClass(t)
                      : 'bg-white border-slate-300 text-slate-600'
                  }`}
                >
                  {statusLabel(t)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-800 mb-1">
              {L('Requirement Notes', 'தேவை குறிப்புகள்')}
            </label>
            <textarea
              rows={3}
              value={leadForm.notes}
              onChange={(e) => setLeadForm({ ...leadForm, notes: e.target.value })}
              placeholder={L('e.g. Wants East-facing 1500 Sq.Ft plot...', 'எ.கா: கிழக்கு பார்த்த 1500 ச.அடி மனை')}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowAddLead(false)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button type="submit" variant="gold" isLoading={createLeadMutation.isPending}>
              {L('Save Lead', 'சேமி')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Schedule Site Visit */}
      <Modal
        isOpen={showAddVisit}
        onClose={() => setShowAddVisit(false)}
        title={L('Schedule Customer Site Visit', 'தளப்பார்வை முன்பதிவு')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createVisitMutation.mutate();
          }}
          className="space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={L('Customer Name *', 'வாடிக்கையாளர் பெயர் *')}
              value={visitForm.customer_name}
              onChange={(e) => setVisitForm({ ...visitForm, customer_name: e.target.value })}
              required
            />
            <Input
              label={L('Mobile Number *', 'கைபேசி எண் *')}
              value={visitForm.customer_phone}
              onChange={(e) => setVisitForm({ ...visitForm, customer_phone: e.target.value })}
              required
            />
          </div>

          <Input
            label={L('Layout Project *', 'திட்டம் *')}
            value={visitForm.project_name}
            onChange={(e) => setVisitForm({ ...visitForm, project_name: e.target.value })}
            required
          />

          <Input
            label={L('Date & Time *', 'தேதி & நேரம் *')}
            type="datetime-local"
            value={visitForm.scheduled_datetime}
            onChange={(e) => setVisitForm({ ...visitForm, scheduled_datetime: e.target.value })}
            required
          />

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={visitForm.pickup_required}
                onChange={(e) => setVisitForm({ ...visitForm, pickup_required: e.target.checked })}
              />
              <span>{L('Arrange Free Pickup Car', 'இலவச கார் பிக்கப் தேவை')}</span>
            </label>
            {visitForm.pickup_required && (
              <Input
                label={L('Pickup Point', 'பிக்கப் இடம்')}
                value={visitForm.pickup_location}
                onChange={(e) => setVisitForm({ ...visitForm, pickup_location: e.target.value })}
                required
              />
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowAddVisit(false)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button
              type="submit"
              variant="gold"
              leftIcon={<CalendarCheck className="w-4 h-4" />}
              isLoading={createVisitMutation.isPending}
            >
              {L('Confirm Visit', 'உறுதி செய்')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
