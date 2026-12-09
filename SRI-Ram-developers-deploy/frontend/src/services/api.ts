import axios, { AxiosError } from 'axios';
import type {
  BrokerageEligibility,
  CompanyBankAccount,
  EvidenceItem,
  PaymentEvidenceDetail,
  PendingReconciliationItem,
  RefundRequestItem,
  StatementUploadSummary,
} from '../types/accounts';
import { clearSession, emitSessionExpired, getAccessToken, hasSessionHint, scheduleRefresh, setAccessToken } from './session';

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data: T;
  meta?: Record<string, any>;
}

export interface DatabaseHealth {
  connected: boolean;
  database: string;
  version?: string;
  timestamp?: string;
  error?: string;
}

export interface HealthStatus {
  status: string;
  project_name: string;
  environment: string;
  version: string;
  current_time: string;
  database: DatabaseHealth;
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  headers: {
    'Content-Type': 'application/json',
    // Opt in to the HttpOnly refresh-cookie transport. A custom header cannot be sent
    // cross-site without a CORS preflight, which is also the CSRF guard for /auth/refresh.
    'X-Auth-Transport': 'cookie',
  },
  withCredentials: true,
  timeout: 15000,
});

// Request Interceptor: attach the in-memory access token (never read from browser storage)
api.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token && config.headers && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

const formatApiErrorMessage = (rawData: any, fallback: string): string => {
  if (typeof rawData?.error?.message === 'string' && rawData.error.message.trim()) {
    return rawData.error.message;
  }
  const detail = rawData?.detail;
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail)) {
    const parts = detail
      .map((item) => (typeof item === 'string' ? item : item?.msg || JSON.stringify(item)))
      .filter(Boolean);
    if (parts.length > 0) return parts.join('; ');
  }
  return fallback || 'An unexpected error occurred';
};

export type ApiError = Error & {
  status?: number;
  code?: string;
  details?: any;
  isApiJson?: boolean;
  isSriRamApi?: boolean;
};

export interface SessionPayload {
  access_token: string;
  expires_in?: number;
  portal?: string;
  dashboard_path?: string;
  permissions?: string[];
  user: any;
}

// A bare client (no interceptors) so a failing refresh can never trigger another refresh.
const bare = axios.create({
  baseURL: api.defaults.baseURL,
  headers: { 'Content-Type': 'application/json', 'X-Auth-Transport': 'cookie' },
  withCredentials: true,
  timeout: 15000,
});

let refreshInFlight: Promise<SessionPayload | null> | null = null;

const doRefresh = async (): Promise<SessionPayload | null> => {
  try {
    const res = await bare.post<ApiResponse<SessionPayload>>('/auth/refresh');
    const payload = res.data?.data;
    if (!payload?.access_token) return null;
    setAccessToken(payload.access_token, payload.expires_in);
    scheduleRefresh(() => { void refreshAccessToken(); });
    return payload;
  } catch (err) {
    const status = (err as AxiosError).response?.status;
    if (status === 401 || status === 403) clearSession();   // dead session: stop trying
    return null;                                            // network blip: keep the hint, caller decides
  }
};

/**
 * Rotate the session. Single-flight inside this tab, and serialised across tabs with the Web
 * Locks API. This matters: the server treats a replayed (already-rotated) refresh token as theft
 * and revokes the whole session, so two concurrent refreshes must never both send the same cookie.
 */
export const refreshAccessToken = (): Promise<SessionPayload | null> => {
  if (refreshInFlight) return refreshInFlight;
  const locks = (typeof navigator !== 'undefined' ? (navigator as any).locks : undefined) as
    | { request: <T>(name: string, cb: () => Promise<T>) => Promise<T> }
    | undefined;
  const run = locks ? locks.request('sr-auth-refresh', doRefresh) : doRefresh();
  refreshInFlight = run.finally(() => { refreshInFlight = null; });
  return refreshInFlight;
};

const isAuthEndpoint = (url?: string): boolean => /\/auth\/(login|refresh|logout|forgot-password|reset-password)/.test(url || '');

// Response Interceptor: one silent refresh + retry on 401, then centralized error mapping
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<any>) => {
    const original = error.config as (typeof error.config & { _retried?: boolean }) | undefined;
    if (error.response?.status === 401 && original && !original._retried && !isAuthEndpoint(original.url) && hasSessionHint()) {
      original._retried = true;
      const renewed = await refreshAccessToken();
      if (renewed) {
        original.headers.Authorization = `Bearer ${renewed.access_token}`;
        return api.request(original);
      }
      clearSession();
      emitSessionExpired();
    } else if (error.response?.status === 401 && !isAuthEndpoint(original?.url)) {
      clearSession();
      emitSessionExpired();
    }
    const rawData = error.response?.data as any;
    const message = formatApiErrorMessage(rawData, error.message);
    const enrichedError = new Error(message) as ApiError;
    enrichedError.status = error.response?.status;
    enrichedError.code = rawData?.error?.code;
    enrichedError.details = rawData?.error?.details;
    enrichedError.isApiJson = Boolean(rawData && typeof rawData === 'object');
    enrichedError.isSriRamApi = Boolean(
      rawData &&
        typeof rawData === 'object' &&
        rawData.error &&
        typeof rawData.error.code === 'string'
    );
    return Promise.reject(enrichedError);
  }
);

export const healthApi = {
  getHealth: async (): Promise<HealthStatus> => {
    const response = await api.get<HealthStatus>('/health');
    return response.data;
  },
};

export type { PortalId } from '../utils/portalRoles';
import type { PortalId } from '../utils/portalRoles';

export const authApi = {
  login: async (credentials: { identifier: string; password: string; portal?: PortalId }) => {
    const response = await api.post<ApiResponse<SessionPayload>>('/auth/login', credentials);
    return response.data;
  },
  logout: async (accessToken?: string | null) => {
    const response = await api.post<ApiResponse>('/auth/logout', null, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    });
    return response.data;
  },
  forgotPassword: async (identifier: string) => {
    const response = await api.post<ApiResponse>('/auth/forgot-password', { identifier });
    return response.data;
  },
  resetPassword: async (token: string, newPassword: string) => {
    const response = await api.post<ApiResponse>('/auth/reset-password', { token, new_password: newPassword });
    return response.data;
  },
  register: async (payload: { email: string; password: string; full_name: string; phone?: string }) => {
    const response = await api.post<ApiResponse>('/auth/register', payload);
    return response.data;
  },
  getMe: async () => {
    const response = await api.get<ApiResponse>('/auth/me');
    return response.data;
  },
  getNotifications: async () => {
    const response = await api.get<ApiResponse>('/auth/notifications');
    return response.data;
  },
  markNotificationRead: async (notificationId: string) => {
    const response = await api.patch<ApiResponse>(`/auth/notifications/${notificationId}/read`);
    return response.data;
  },
  listUsers: async (params?: { role_filter?: string; is_active?: boolean; skip?: number; limit?: number }) => {
    const response = await api.get<ApiResponse>('/auth/users', { params });
    return response.data;
  },
  updateUserRole: async (userId: string, roleName: string) => {
    const response = await api.patch<ApiResponse>(`/auth/users/${userId}/role?role_name=${roleName}`);
    return response.data;
  },
};

export const normalizePlotRecord = (raw: any) => {
  if (!raw || typeof raw !== 'object') return raw;
  const areaSqft = Number(raw.area_sqft ?? raw.total_area_sqft ?? 0);
  const pricePerSqft = Number(raw.price_per_sqft ?? 0);
  const totalPrice = Number(raw.total_price ?? raw.total_valuation ?? raw.price_inr ?? areaSqft * pricePerSqft);
  const tnrera = raw.tnrera_registration_number || raw.rera_approval_number || undefined;
  const dtcp = raw.dtcp_approval_number || undefined;
  const village = raw.village || raw.city || 'Perundurai';
  const layoutName = raw.layout_name || raw.project_name || 'Sri Ram City Enclave';

  return {
    ...raw,
    area_sqft: areaSqft,
    total_area_sqft: areaSqft,
    price_per_sqft: pricePerSqft,
    total_price: totalPrice,
    total_valuation: totalPrice,
    facing_direction: raw.facing_direction || 'EAST',
    road_width_ft: Number(raw.road_width_ft ?? raw.road_access_width_ft ?? 30),
    layout_name: layoutName,
    project_name: raw.project_name || layoutName,
    village,
    location: raw.location || raw.nearby_landmarks || `${village}, Perundurai`,
    city: raw.city || village,
    dtcp_approval_number: dtcp,
    tnrera_registration_number: tnrera,
    rera_approval_number: tnrera,
    status: String(raw.status || 'AVAILABLE').toUpperCase(),
  };
};

export const landApi = {
  getProjects: async (params?: { active_only?: boolean; village?: string }) => {
    const response = await api.get<ApiResponse>('/land/projects', { params });
    return response.data;
  },
  createProject: async (payload: {
    project_code: string;
    name: string;
    project_type?: string;
    dtcp_approval_number: string;
    tnrera_registration_number: string;
    village: string;
    taluk?: string;
    district?: string;
    state?: string;
    survey_numbers: string;
    location: string;
    total_extent_acres?: number;
    description?: string;
  }) => {
    const response = await api.post<ApiResponse>('/land/projects', payload);
    return response.data;
  },
  updateProject: async (id: string, payload: Record<string, any>) => {
    const response = await api.patch<ApiResponse>(`/land/projects/${id}`, payload);
    return response.data;
  },
  getLands: async (params?: {
    status?: string;
    facing_direction?: string;
    layout_project_id?: string;
    village?: string;
    featured_only?: boolean;
    skip?: number;
    limit?: number;
  }) => {
    const response = await api.get<ApiResponse>('/land', { params });
    const rows = Array.isArray(response.data?.data) ? response.data.data.map(normalizePlotRecord) : [];
    return { ...response.data, data: rows };
  },
  getLandById: async (id: string) => {
    const response = await api.get<ApiResponse>(`/land/${id}`);
    return { ...response.data, data: normalizePlotRecord(response.data?.data) };
  },
  createLand: async (payload: any) => {
    const response = await api.post<ApiResponse>('/land', payload);
    return response.data;
  },
  updateLand: async (id: string, payload: any) => {
    const response = await api.patch<ApiResponse>(`/land/${id}`, payload);
    return response.data;
  },
  updateLandStatus: async (id: string, status: string) => {
    const response = await api.patch<ApiResponse>(`/land/${id}/status`, { status });
    return response.data;
  },
  reservePlot: async (id: string, buyerId?: string) => {
    const response = await api.post<ApiResponse>('/land-allocation/block', {
      plot_id: id,
      buyer_id: buyerId,
      hold_hours: 48,
    });
    return response.data;
  },
};

export const enquiryApi = {
  submitEnquiry: async (payload: {
    prospect_name: string;
    prospect_phone: string;
    prospect_email?: string;
    interested_project?: string;
    preferred_budget?: number;
    notes?: string;
  }) => {
    const response = await api.post<ApiResponse>('/enquiries', payload);
    return response.data;
  },
  listEnquiries: async (params?: { status?: string; skip?: number; limit?: number }) => {
    const response = await api.get<ApiResponse>('/enquiries', { params });
    return response.data;
  },
  updateEnquiry: async (id: string, payload: { status?: string; notes?: string; assigned_staff_id?: string }) => {
    const response = await api.patch<ApiResponse>(`/enquiries/${id}`, payload);
    return response.data;
  },
};

export const membershipApi = {
  getSchemes: async () => {
    const response = await api.get<ApiResponse>('/membership/schemes');
    return response.data;
  },
  submitApplication: async (payload: any) => {
    const response = await api.post<ApiResponse>('/membership/apply', payload);
    return response.data;
  },
  activateAccount: async (payload: { token: string; password: string }) => {
    const response = await api.post<ApiResponse>('/membership/activate', payload);
    return response.data;
  },
  reviewLeaderApplication: async (appId: string, payload: { decision: 'APPROVED' | 'REJECTED'; reason?: string }) => {
    const response = await api.patch<ApiResponse>(`/membership/applications/${appId}/leader-review`, payload);
    return response.data;
  },
  reviewMemberKyc: async (buyerId: string, payload: { kyc_status: 'VERIFIED' | 'REJECTED'; kyc_notes?: string }) => {
    const response = await api.patch<ApiResponse>(`/membership/buyers/${buyerId}/kyc-status`, payload);
    return response.data;
  },
  listApplications: async (params?: { status?: string; skip?: number; limit?: number }) => {
    const response = await api.get<ApiResponse>('/membership/applications', { params });
    return response.data;
  },
  reviewApplication: async (appId: string, statusUpdate: string, notes?: string) => {
    const response = await api.patch<ApiResponse>(`/membership/applications/${appId}/status?status_update=${statusUpdate}`, null, {
      params: { notes },
    });
    return response.data;
  },
  getMyMembership: async () => {
    const response = await api.get<ApiResponse>('/membership/my-membership');
    return response.data;
  },
};

export const buyersApi = {
  createBuyer: async (payload: {
    full_name: string;
    father_or_spouse_name: string;
    mobile_number: string;
    email?: string;
    address: string;
    city?: string;
    taluk?: string;
    district?: string;
    state?: string;
    pincode?: string;
    aadhaar_number: string;
    pan_number?: string;
    bank_name?: string;
    bank_ifsc?: string;
    nominee_name?: string;
    nominee_relationship?: string;
  }) => {
    const response = await api.post<ApiResponse>('/membership/buyers', payload);
    return response.data;
  },
  listBuyers: async (params?: { kyc_status?: string; skip?: number; limit?: number }) => {
    const response = await api.get<ApiResponse>('/membership/buyers', { params });
    return response.data;
  },
  getMyProfile: async () => {
    const response = await api.get<ApiResponse>('/membership/buyers/my-profile');
    return response.data;
  },
  reviewBuyerKyc: async (
    buyerId: string,
    payload: { kyc_status: 'UNDER_REVIEW' | 'VERIFIED' | 'REJECTED'; kyc_notes?: string }
  ) => {
    const response = await api.patch<ApiResponse>(`/membership/buyers/${buyerId}/kyc-status`, payload);
    return response.data;
  },
};

export const customersApi = {
  listCustomers: async (params?: {
    status?: string;
    profile_status?: string;
    kyc_status?: string;
    search?: string;
    skip?: number;
    limit?: number;
  }) => {
    const response = await api.get<ApiResponse>('/customers', { params });
    return response.data;
  },
  getMyCustomer: async () => {
    const response = await api.get<ApiResponse>('/customers/me');
    return response.data;
  },
  getCustomer: async (customerId: string) => {
    const response = await api.get<ApiResponse>(`/customers/${customerId}`);
    return response.data;
  },
  createCustomer: async (payload: Record<string, any>) => {
    const response = await api.post<ApiResponse>('/customers', payload);
    return response.data;
  },
  updateCustomer: async (customerId: string, payload: Record<string, any>) => {
    const response = await api.patch<ApiResponse>(`/customers/${customerId}`, payload);
    return response.data;
  },
  updateCustomerStatus: async (
    customerId: string,
    payload: {
      profile_status: 'PENDING' | 'KYC_VERIFIED' | 'ACTIVE' | 'BOOKED' | 'COMPLETED';
      kyc_notes?: string;
    }
  ) => {
    const response = await api.patch<ApiResponse>(`/customers/${customerId}/status`, payload);
    return response.data;
  },
};

export const partnersApi = {
  listPartners: async (params?: { verification_status?: string }) => {
    const response = await api.get<ApiResponse>('/referrals/partners', { params });
    return response.data;
  },
  registerPartner: async (payload: {
    rera_registration_number: string;
    rera_valid_until?: string;
    agency_name?: string;
    pan_number: string;
    gst_number?: string;
    bank_name?: string;
    bank_account_number?: string;
    bank_ifsc?: string;
    default_brokerage_rate?: number;
    user_id?: string;
  }) => {
    const response = await api.post<ApiResponse>('/referrals/partners/register', payload);
    return response.data;
  },
  inviteLeader: async (payload: {
    email: string; full_name: string; phone: string; rera_registration_number: string;
    rera_valid_until?: string; agency_name?: string; pan_number: string; default_brokerage_rate?: number;
  }) => {
    const response = await api.post<ApiResponse>('/referrals/partners/invite', payload);
    return response.data;
  },
  addLeaderApplicationDocument: async (partnerId: string, payload: {
    document_type: 'RERA_LICENSE' | 'IDENTITY_PROOF' | 'ADDRESS_PROOF'; title: string;
    approval_number: string; issuing_authority: string; file_url: string; document_date?: string;
  }) => {
    const response = await api.post<ApiResponse>(`/referrals/partners/${partnerId}/application-documents`, payload);
    return response.data;
  },
  getMyPartnerDashboard: async () => {
    const response = await api.get<ApiResponse>('/referrals/partners/me');
    return response.data;
  },
  verifyPartner: async (
    partnerId: string,
    payload: { verification_status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED'; default_brokerage_rate?: number; rejection_reason?: string }
  ) => {
    const response = await api.patch<ApiResponse>(`/referrals/partners/${partnerId}/verify`, payload);
    return response.data;
  },
  listBrokerage: async (params?: { booking_id?: string; status?: string }) => {
    const response = await api.get<ApiResponse>('/referrals/brokerage', { params });
    return response.data;
  },
  calculateBrokerage: async (payload: {
    booking_id: string;
    brokerage_rate_percent?: number;
    tds_rate_percent?: number;
    notes?: string;
  }) => {
    const response = await api.post<ApiResponse>('/referrals/brokerage/calculate', payload);
    return response.data;
  },
  payoutBrokerage: async (
    brokerageId: string,
    payload: { status: 'APPROVED' | 'PAID' | 'REVERSED'; payout_reference?: string; notes?: string }
  ) => {
    const response = await api.patch<ApiResponse>(`/referrals/brokerage/${brokerageId}/payout`, payload);
    return response.data;
  },
};

export const referralsApi = {
  getNetwork: async (params?: { search?: string; leader_id?: string; member_id?: string; reference_id?: string; status?: string; parent_id?: string; skip?: number; limit?: number }) => {
    const response = await api.get<ApiResponse>('/referrals/network', { params });
    return response.data;
  },
  getNetworkHistory: async (identifier: string) => {
    const response = await api.get<ApiResponse>(`/referrals/network/${encodeURIComponent(identifier)}/history`);
    return response.data;
  },
  getTree: async (params?: any) => {
    const query = params && typeof params.depth === 'number' ? { depth: params.depth } : undefined;
    const response = await api.get<ApiResponse>('/referrals/tree', { params: query });
    return response.data;
  },
  getAdminTree: async (params?: { root_user_id?: string; depth?: number }) => {
    const response = await api.get<ApiResponse>('/referrals/admin/tree', { params });
    return response.data;
  },
  getMemberDetail: async (userId: string) => {
    const response = await api.get<ApiResponse>(`/referrals/member-detail/${userId}`);
    return response.data;
  },
  checkSponsor: async (code: string) => {
    const response = await api.get<ApiResponse>(`/referrals/sponsor-check/${encodeURIComponent(code)}`);
    return response.data;
  },
};

export const stagesApi = {
  getMatrix: async (_tierCode?: string) => {
    const response = await api.get<ApiResponse>('/stages/milestones/template');
    return response.data;
  },
  getBookingMilestones: async (bookingId: string) => {
    const response = await api.get<ApiResponse>(`/stages/bookings/${bookingId}/milestones`);
    return response.data;
  },
  getMyProgress: async () => {
    const response = await api.get<ApiResponse>('/stages/my-milestones');
    return response.data;
  },
};

export const soilApi = {
  getSoilTypes: async () => {
    const response = await api.get<ApiResponse>('/soil/types');
    return response.data;
  },
  submitSoilTest: async (payload: any) => {
    const response = await api.post<ApiResponse>('/soil/test-request', payload);
    return response.data;
  },
  getMySoilTests: async () => {
    const response = await api.get<ApiResponse>('/soil/my-test-requests');
    return response.data;
  },
  listSoilTests: async (params?: { skip?: number; limit?: number }) => {
    const response = await api.get<ApiResponse>('/soil/test-requests', { params });
    return response.data;
  },
  updateSoilTest: async (id: string, bodyOrStatus: any, bearingCapacity?: string, recommendations?: string) => {
    const body =
      typeof bodyOrStatus === 'string'
        ? {
            status_update: bodyOrStatus,
            bearing_capacity: bearingCapacity,
            recommendations,
          }
        : bodyOrStatus;
    const response = await api.patch<ApiResponse>(`/soil/test-requests/${id}`, body);
    return response.data;
  },
  listEstateAddons: async (params?: { addon_type?: string; booking_id?: string; milestone_status?: string }) => {
    const response = await api.get<ApiResponse>('/soil/estate-addons', { params });
    return response.data;
  },
  createEstateAddon: async (payload: {
    booking_id?: string;
    plot_id?: string;
    latest_soil_report_id?: string;
    addon_type: string;
    package_title: string;
    scope_details?: Record<string, any>;
    estimated_cost?: number;
    target_completion_date?: string;
    maintenance_notes?: string;
  }) => {
    const response = await api.post<ApiResponse>('/soil/estate-addons', payload);
    return response.data;
  },
  updateEstateAddon: async (id: string, payload: Record<string, any>) => {
    const response = await api.patch<ApiResponse>(`/soil/estate-addons/${id}`, payload);
    return response.data;
  },
};

export const siteVisitsApi = {
  bookSiteVisit: async (payload: any) => {
    const response = await api.post<ApiResponse>('/site-visits', payload);
    return response.data;
  },
  listSiteVisits: async (params?: { status?: string; skip?: number; limit?: number }) => {
    const response = await api.get<ApiResponse>('/site-visits', { params });
    return response.data;
  },
  updateSiteVisit: async (
    id: string,
    statusUpdate: string,
    feedback?: string,
    assignedStaffId?: string
  ) => {
    const response = await api.patch<ApiResponse>(
      `/site-visits/${id}?status_update=${statusUpdate}`,
      null,
      {
        params: {
          feedback: feedback || undefined,
          assigned_staff_id: assignedStaffId || undefined,
        },
      }
    );
    return response.data;
  },
};

export const documentsApi = {
  getPublicApprovals: async (docType?: string) => {
    const response = await api.get<ApiResponse>('/documents/public-approvals', { params: { doc_type: docType } });
    return response.data;
  },
  listVault: async (params?: {
    buyer_id?: string;
    booking_id?: string;
    layout_project_id?: string;
    document_type?: string;
  }) => {
    const response = await api.get<ApiResponse>('/documents/vault', { params });
    return response.data;
  },
  uploadVault: async (payload: {
    title: string;
    document_type: string;
    layout_project_id?: string;
    buyer_id?: string;
    booking_id?: string;
    project_name?: string;
    approval_number: string;
    issuing_authority: string;
    document_date?: string;
    file_url: string;
    is_public?: boolean;
    description?: string;
  }) => {
    const response = await api.post<ApiResponse>('/documents/vault', payload);
    return response.data;
  },
  verifyVault: async (
    docId: string,
    payload: { verification_status: 'VERIFIED' | 'REJECTED'; description?: string }
  ) => {
    const response = await api.patch<ApiResponse>(`/documents/vault/${docId}/verify`, payload);
    return response.data;
  },
};

export const financialApi = {
  submitPayment: async (payload: {
    booking_id?: string;
    milestone_id?: string;
    payment_stage?: string;
    amount: number;
    payment_method: string;
    transaction_reference: string;
    bank_name?: string;
    branch_name?: string;
    notes?: string;
  }) => {
    const response = await api.post<ApiResponse>('/financial/payments', payload);
    return response.data;
  },
  listPayments: async (params?: {
    booking_id?: string;
    payment_stage?: string;
    status?: string;
    skip?: number;
    limit?: number;
  }) => {
    const response = await api.get<ApiResponse>('/financial/payments', { params });
    return response.data;
  },
  /**
   * Accounts/Admin verification. `statusUpdate` is VERIFIED or REJECTED (refunds go through requestRefund + a second
   * Admin's decision). `evidenceOverrideReason` (>= 10 chars) is needed only when the server requires matching
   * evidence and none exists (cheque / DD / offline payments); it is written to the audit trail.
   */
  verifyPayment: async (
    paymentId: string,
    statusUpdate: 'VERIFIED' | 'REJECTED',
    notes?: string,
    evidenceOverrideReason?: string
  ) => {
    const response = await api.patch<ApiResponse>(`/financial/payments/${paymentId}/verify`, null, {
      params: {
        status_update: statusUpdate,
        notes: notes || undefined,
        evidence_override_reason: evidenceOverrideReason || undefined,
      },
    });
    return response.data;
  },
  // ---- Phase 21 part 3: evidence, reconciliation, bank statements
  getPaymentEvidence: async (paymentId: string) => {
    const response = await api.get<ApiResponse<PaymentEvidenceDetail>>(`/financial/payments/${paymentId}/evidence`);
    return response.data;
  },
  listEvidence: async (params?: {
    only_unmatched?: boolean;
    source?: 'GATEWAY' | 'BANK_STATEMENT';
    evidence_status?: 'CAPTURED' | 'FAILED' | 'REFUNDED';
    page?: number;
    page_size?: number;
  }) => {
    const response = await api.get<ApiResponse<EvidenceItem[]>>('/financial/gateway/evidence', { params });
    return response.data;
  },
  getReconciliationWorklist: async (limit = 100) => {
    const response = await api.get<ApiResponse<PendingReconciliationItem[]>>('/financial/reconciliation/pending', {
      params: { limit },
    });
    return response.data;
  },
  /** .csv / .xlsx, 2 MB cap enforced by the server. Credits become evidence; nothing is verified. */
  uploadBankStatement: async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    const response = await api.post<ApiResponse<StatementUploadSummary>>('/financial/bank-statements/upload', form, {
      // let the browser set multipart/form-data with its boundary instead of the JSON default
      headers: { 'Content-Type': undefined as unknown as string },
      timeout: 60000,
    });
    return response.data;
  },
  // ---- Phase 21: refunds (maker / checker)
  requestRefund: async (paymentId: string, payload: { reason: string; amount?: string }) => {
    const response = await api.post<ApiResponse<RefundRequestItem>>(
      `/financial/payments/${paymentId}/refund-requests`,
      payload
    );
    return response.data;
  },
  listRefundRequests: async (params?: { status?: 'PENDING' | 'APPROVED' | 'REJECTED'; page?: number; page_size?: number }) => {
    const response = await api.get<ApiResponse<RefundRequestItem[]>>('/financial/refund-requests', { params });
    return response.data;
  },
  decideRefund: async (
    requestId: string,
    payload: { decision: 'APPROVE' | 'REJECT'; note: string; approval_reference?: string }
  ) => {
    const response = await api.post<ApiResponse<RefundRequestItem>>(
      `/financial/refund-requests/${requestId}/decision`,
      payload
    );
    return response.data;
  },
  listTransactions: async (params?: { booking_id?: string; skip?: number; limit?: number }) => {
    const response = await api.get<ApiResponse>('/financial/transactions', { params });
    return response.data;
  },
  getBookingSummary: async (bookingId: string) => {
    const response = await api.get<ApiResponse>(`/financial/bookings/${bookingId}/summary`);
    return response.data;
  },
  /**
   * Official receipt PDF generated by the server. It exists only for a VERIFIED payment (the API answers 409
   * otherwise). 'download' saves the file, 'print' opens it in a new tab so the browser's print dialog can be used.
   */
  openReceiptPdf: async (paymentId: string, mode: 'download' | 'print' = 'download', fileName = 'receipt') => {
    try {
      const response = await api.get<Blob>(`/financial/payments/${paymentId}/receipt`, {
        params: { disposition: mode === 'print' ? 'inline' : 'attachment' },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const opened = mode === 'print' ? window.open(url, '_blank') : null;
      if (!opened) {
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fileName.replace(/[^A-Za-z0-9_-]/g, '') || 'receipt'}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err: any) {
      if (err?.status === 409) throw new Error('A receipt is issued only after the payment is verified.');
      if (err?.status === 403) throw new Error('You do not have access to this receipt.');
      throw err;
    }
  },
};

export interface CompanyBankPayload {
  label: string;
  account_name: string;
  bank_name: string;
  branch_name?: string;
  account_number: string;
  ifsc: string;
  account_type?: 'CURRENT' | 'SAVINGS' | 'ESCROW';
  upi_id?: string;
  purpose?: string;
  make_primary?: boolean;
  change_reason: string;
}

/** Account number and IFSC are deliberately not editable: add a new account instead. */
export interface CompanyBankUpdatePayload {
  label?: string;
  account_name?: string;
  bank_name?: string;
  branch_name?: string;
  upi_id?: string;
  purpose?: string;
  is_active?: boolean;
  is_primary?: boolean;
  change_reason: string;
}

export const companyBankApi = {
  /** Anyone signed in sees active accounts (to pay); Accounts/Admin also see inactive ones. */
  list: async () => {
    const response = await api.get<ApiResponse<CompanyBankAccount[]>>('/financial/company-bank-accounts');
    return response.data;
  },
  add: async (payload: CompanyBankPayload) => {
    const response = await api.post<ApiResponse<CompanyBankAccount>>('/financial/company-bank-accounts', payload);
    return response.data;
  },
  update: async (accountId: string, payload: CompanyBankUpdatePayload) => {
    const response = await api.patch<ApiResponse<CompanyBankAccount>>(
      `/financial/company-bank-accounts/${accountId}`,
      payload
    );
    return response.data;
  },
};

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  notification_type: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string | null;
}

/** Phase 22 notification centre. A user only ever sees their own notifications. `date_to` is inclusive (YYYY-MM-DD). */
export const notificationsApi = {
  list: async (params?: {
    unread_only?: boolean;
    notification_type?: string;
    date_from?: string;
    date_to?: string;
    page?: number;
    page_size?: number;
  }) => {
    const response = await api.get<ApiResponse<NotificationItem[]>>('/notifications', { params });
    return response.data;
  },
  unreadCount: async () => {
    const response = await api.get<ApiResponse<{ unread_count: number }>>('/notifications/unread-count');
    return response.data;
  },
  markRead: async (id: string) => {
    const response = await api.patch<ApiResponse<NotificationItem>>(`/notifications/${id}/read`);
    return response.data;
  },
  markAllRead: async () => {
    const response = await api.post<ApiResponse<{ marked: number; unread_count: number }>>('/notifications/read-all');
    return response.data;
  },
};

export const brokerageApi = {
  getEligibility: async (bookingId: string) => {
    const response = await api.get<ApiResponse<BrokerageEligibility>>(`/referrals/brokerage-eligibility/${bookingId}`);
    return response.data;
  },
};

export const landAllocationApi = {
  blockPlot: async (payload: {
    plot_id: string;
    buyer_id?: string;
    channel_partner_id?: string;
    hold_hours?: number;
    notes?: string;
  }) => {
    const response = await api.post<ApiResponse>('/land-allocation/block', payload);
    return response.data;
  },
  bookPlot: async (payload: {
    plot_id: string;
    buyer_id?: string;
    channel_partner_id?: string;
    token_due_percent?: number;
    notes?: string;
  }) => {
    const response = await api.post<ApiResponse>('/land-allocation/book', payload);
    return response.data;
  },
  getMyAllocations: async () => {
    const response = await api.get<ApiResponse>('/land-allocation/my-bookings');
    return response.data;
  },
  listAllAllocations: async (params?: { booking_status?: string; skip?: number; limit?: number }) => {
    const response = await api.get<ApiResponse>('/land-allocation/all', { params });
    return response.data;
  },
  updateAllocationStatus: async (
    allocationId: string,
    payload: {
      booking_status: string;
      sale_agreement_number?: string;
      sale_agreement_date?: string;
      patta_number?: string;
      chitta_extract_ref?: string;
      fmb_sketch_ref?: string;
      ec_document_ref?: string;
      sale_deed_number?: string;
      sub_registrar_office?: string;
      registration_date?: string;
      legal_clearance_notes?: string;
      cancellation_reason?: string;
    }
  ) => {
    const response = await api.patch<ApiResponse>(`/land-allocation/${allocationId}/status`, payload);
    return response.data;
  },
};

export const employeesApi = {
  listEmployees: async () => {
    const response = await api.get<ApiResponse>('/employees');
    return response.data;
  },
  registerEmployee: async (payload: any) => {
    const response = await api.post<ApiResponse>('/employees', payload);
    return response.data;
  },
  getMyAssignments: async () => {
    const response = await api.get<ApiResponse>('/employees/my-assignments');
    return response.data;
  },
};

export const auditApi = {
  getLogs: async (params?: { action?: string; entity_name?: string; limit?: number; offset?: number }): Promise<any> => {
    const response = await api.get<any>('/audit/', { params });
    return response.data;
  },
};

export default api;

export const constructionApi = {
  listProjects: (limit = 100) =>
    api.get<ApiResponse<any[]>>(`/construction/projects?limit=${limit}`).then((r) => r.data),
  createRequest: (payload: {
    buyer_id: string;
    plot_id: string;
    booking_id?: string;
    requirements: string;
    supporting_doc_url?: string;
  }) =>
    api.post<ApiResponse<any>>('/construction/projects', payload).then((r) => r.data),
  updateStage: (projectId: string, payload: Record<string, any>) =>
    api.patch<ApiResponse<any>>(`/construction/projects/${projectId}/stage`, payload).then((r) => r.data),
  addMilestone: (projectId: string, payload: Record<string, any>) =>
    api.post<ApiResponse<any>>(`/construction/projects/${projectId}/milestones`, payload).then((r) => r.data),
  updateMilestone: (milestoneId: string, payload: Record<string, any>) =>
    api.patch<ApiResponse<any>>(`/construction/milestones/${milestoneId}`, payload).then((r) => r.data),
  addExpense: (projectId: string, payload: Record<string, any>) =>
    api.post<ApiResponse<any>>(`/construction/projects/${projectId}/expenses`, payload).then((r) => r.data),
  addProgress: (projectId: string, payload: Record<string, any>) =>
    api.post<ApiResponse<any>>(`/construction/projects/${projectId}/progress`, payload).then((r) => r.data),
};


/** Phase 22 role dashboards (real database aggregates). Dates are IST calendar days, `date_to` inclusive. */
export interface DashboardRangeParams { date_from?: string; date_to?: string }
export const dashboardApi = {
  admin: async (params?: DashboardRangeParams & { leader_page?: number; leader_page_size?: number; leader_q?: string; leader_status?: string }) =>
    (await api.get<ApiResponse<Record<string, any>>>('/dashboard/admin', { params })).data,
  leader: async (params?: DashboardRangeParams) =>
    (await api.get<ApiResponse<Record<string, any>>>('/dashboard/leader', { params })).data,
  member: async (params?: DashboardRangeParams) =>
    (await api.get<ApiResponse<Record<string, any>>>('/dashboard/member', { params })).data,
  staff: async (params?: DashboardRangeParams) =>
    (await api.get<ApiResponse<Record<string, any>>>('/dashboard/staff', { params })).data,
};

/** Phase 22 part 2 - Leader meetings, attendance and absence follow-up. Absence never affects commission or account status. */
export interface MeetingInput {
  title: string; agenda?: string; location?: string; first_starts_at: string; duration_minutes?: number;
  recurrence?: 'NONE' | 'WEEKLY'; repeat_until?: string; audience?: 'ALL_ACTIVE' | 'SELECTED'; leader_account_ids?: string[];
}
export interface AttendanceEntry { leader_account_id: string; status: 'PRESENT' | 'ABSENT' | 'EXCUSED'; note?: string }
export const meetingsApi = {
  create: async (body: MeetingInput) => (await api.post<ApiResponse<Record<string, any>>>('/admin/meetings', body)).data,
  list: async (params?: { status?: 'ACTIVE' | 'CANCELLED'; page?: number; page_size?: number }) =>
    (await api.get<ApiResponse<Record<string, any>[]>>('/admin/meetings', { params })).data,
  get: async (id: string) => (await api.get<ApiResponse<Record<string, any>>>(`/admin/meetings/${id}`)).data,
  cancel: async (id: string) => (await api.post<ApiResponse<Record<string, any>>>(`/admin/meetings/${id}/cancel`)).data,
  cancelSession: async (sessionId: string) => (await api.post<ApiResponse<Record<string, any>>>(`/admin/meetings/sessions/${sessionId}/cancel`)).data,
  session: async (sessionId: string) => (await api.get<ApiResponse<Record<string, any>>>(`/admin/meetings/sessions/${sessionId}`)).data,
  markAttendance: async (sessionId: string, entries: AttendanceEntry[]) =>
    (await api.put<ApiResponse<Record<string, any>>>(`/admin/meetings/sessions/${sessionId}/attendance`, { entries })).data,
  followups: async (params?: { followup_status?: 'OPEN' | 'CONTACTED' | 'CLOSED'; page?: number; page_size?: number }) =>
    (await api.get<ApiResponse<Record<string, any>[]>>('/admin/meetings/followups', { params })).data,
  updateFollowup: async (attendanceId: string, followup_status: 'OPEN' | 'CONTACTED' | 'CLOSED', note?: string) =>
    (await api.patch<ApiResponse<Record<string, any>>>(`/admin/meetings/attendance/${attendanceId}/followup`, { followup_status, note })).data,
  saveMinutes: async (sessionId: string, minutes: string) =>
    (await api.put<ApiResponse<Record<string, any>>>(`/admin/meetings/sessions/${sessionId}/minutes`, { minutes })).data,
  mine: async () => (await api.get<ApiResponse<Record<string, any>>>('/leader/meetings')).data,
};

/** Phase 22 part 2 - server-side report export. The server applies the role check, masking, row cap and audit. */
export type ReportFormat = 'csv' | 'xlsx' | 'pdf' | 'html';
export const reportsApi = {
  available: async () => (await api.get<ApiResponse<{ name: string; title: string; formats: ReportFormat[] }[]>>('/reports')).data,
  /** Returns the file as a Blob plus the server-chosen file name (letters, digits, space . _ - only). */
  download: async (name: string, format: ReportFormat, range?: DashboardRangeParams) => {
    const res = await api.get<Blob>(`/reports/${name}/export`, { params: { format, ...range }, responseType: 'blob' });
    const m = /filename="([^"]+)"/.exec(String(res.headers['content-disposition'] ?? ''));
    return { blob: res.data, filename: m ? m[1] : `${name}.${format}` };
  },
};
