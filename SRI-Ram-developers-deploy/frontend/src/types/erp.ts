export type LeadTemperature = 'HOT' | 'WARM' | 'COLD';

export type ErpEnquiryStatus = 'NEW' | 'CONTACTED' | 'SITE_VISIT_SCHEDULED' | 'CONVERTED' | 'CLOSED';
export type ErpVisitStatus = 'SCHEDULED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type ErpPlotStatus = 'AVAILABLE' | 'BLOCKED' | 'BOOKED' | 'REGISTERED';
export type ErpBookingStatus = 'BLOCKED' | 'BOOKED' | 'AGREEMENT_SIGNED' | 'REGISTERED' | 'CANCELLED';
export type ErpMilestoneStageCode =
  | 'TOKEN_ADVANCE'
  | 'SALE_AGREEMENT_30'
  | 'DEVELOPMENT_REGISTRATION_70'
  | 'COMPLETED';
export type ErpPaymentMethod =
  | 'CASH'
  | 'UPI'
  | 'NEFT'
  | 'RTGS'
  | 'IMPS'
  | 'CHEQUE'
  | 'DD'
  | 'CARD'
  | 'NET_BANKING';

export interface LayoutProjectRecord {
  id: string;
  project_code: string;
  name: string;
  project_type: string;
  dtcp_approval_number: string;
  tnrera_registration_number: string;
  village: string;
  taluk: string;
  district: string;
  state: string;
  survey_numbers: string;
  location: string;
  total_extent_acres?: string | number | null;
  layout_plan_url?: string | null;
  google_maps_url?: string | null;
  description?: string | null;
  is_active: boolean;
  created_at?: string;
}

export interface ErpPlotRecord {
  id: string;
  layout_project_id: string;
  layout_name: string;
  village: string;
  plot_number: string;
  survey_number: string;
  area_sqft: number;
  total_area_sqft?: number;
  facing_direction: string;
  plot_dimensions: string;
  road_width_ft: number;
  price_per_sqft: number;
  total_price: number;
  total_valuation?: number;
  status: ErpPlotStatus | string;
  legal_clearance_status?: string;
  dtcp_approval_number?: string;
  tnrera_registration_number?: string;
  water_facility?: boolean;
  electricity_facility?: boolean;
  nearby_landmarks?: string | null;
  boundaries?: string | null;
  description?: string | null;
}

export interface BuyerProfileRecord {
  id: string;
  user_id?: string | null;
  buyer_code: string;
  full_name: string;
  father_or_spouse_name: string;
  mobile_number: string;
  email?: string | null;
  address: string;
  city: string;
  taluk: string;
  district: string;
  state: string;
  pincode?: string | null;
  aadhaar_number: string;
  pan_number?: string | null;
  bank_name?: string | null;
  bank_ifsc?: string | null;
  kyc_status: 'PENDING' | 'UNDER_REVIEW' | 'VERIFIED' | 'REJECTED' | string;
  kyc_notes?: string | null;
  created_at?: string;
}

export interface BookingMilestoneRecord {
  id: string;
  booking_id: string;
  stage_order: number;
  stage_code: ErpMilestoneStageCode | string;
  milestone_name: string;
  tranche_percent: string | number;
  cumulative_percent: string | number;
  due_amount: string | number;
  paid_amount: string | number;
  pending_amount: string | number;
  status: 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'COMPLETED' | string;
  due_date?: string | null;
  completed_at?: string | null;
  notes?: string | null;
}

export interface PlotBookingRecord {
  id: string;
  booking_number: string;
  plot_id: string;
  buyer_id: string;
  buyer_user_id: string;
  channel_partner_id?: string | null;
  sales_exec_id?: string | null;
  booking_status: ErpBookingStatus | string;
  blocked_until?: string | null;
  booking_date: string;
  agreed_total_price: string | number;
  total_paid_amount: string | number;
  pending_balance: string | number;
  sale_agreement_number?: string | null;
  sale_agreement_date?: string | null;
  patta_number?: string | null;
  chitta_extract_ref?: string | null;
  fmb_sketch_ref?: string | null;
  ec_document_ref?: string | null;
  sale_deed_number?: string | null;
  sub_registrar_office?: string | null;
  registration_date?: string | null;
  legal_clearance_notes?: string | null;
  milestones?: BookingMilestoneRecord[];
  created_at?: string;
}

export interface PaymentRecordApi {
  id: string;
  user_id: string;
  booking_id: string;
  milestone_id?: string | null;
  /** null until the payment is VERIFIED - a receipt number is issued only after verification (Phase 21). */
  receipt_number: string | null;
  /** server-computed: true only for a verified/refunded payment with an issued receipt number */
  receipt_available?: boolean;
  transaction_reference: string;
  payment_stage: ErpMilestoneStageCode | string;
  amount: string | number;
  currency: string;
  payment_method: ErpPaymentMethod | string;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REFUNDED' | string;
  payment_date?: string | null;
  verified_at?: string | null;
  notes?: string | null;
  created_at: string;
}

export interface ChannelPartnerRecord {
  id: string;
  user_id: string;
  partner_code?: string | null;
  referral_reference_id?: string | null;
  rera_registration_number: string;
  rera_valid_until?: string | null;
  agency_name?: string | null;
  pan_number: string;
  default_brokerage_rate: string | number;
  verification_status: 'PENDING' | 'VERIFIED' | 'SUSPENDED' | string;
  is_active: boolean;
  created_at: string;
}

export interface BrokerageRecordApi {
  id: string;
  channel_partner_id: string;
  booking_id: string;
  verified_payment_id?: string | null;
  sale_value: string | number;
  brokerage_rate_percent: string | number;
  gross_brokerage: string | number;
  tds_rate_percent: string | number;
  tds_amount: string | number;
  net_payable: string | number;
  status: 'CALCULATED' | 'APPROVED' | 'PAID' | 'REVERSED' | string;
  payout_reference?: string | null;
  payout_date?: string | null;
  notes?: string | null;
  created_at: string;
}

export interface VaultDocumentRecord {
  id: string;
  title: string;
  document_type: string;
  layout_project_id?: string | null;
  buyer_id?: string | null;
  booking_id?: string | null;
  project_name?: string | null;
  approval_number: string;
  issuing_authority: string;
  document_date?: string | null;
  file_url: string;
  file_size_bytes?: number;
  is_public: boolean;
  verification_status: 'PENDING' | 'VERIFIED' | 'REJECTED' | string;
  is_verified: boolean;
  description?: string | null;
  created_at: string;
}

export interface EnquiryRecord {
  id: string;
  prospect_name: string;
  prospect_phone: string;
  prospect_email?: string | null;
  interested_project?: string | null;
  preferred_budget?: string | number | null;
  status: ErpEnquiryStatus | string;
  assigned_staff_id?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SiteVisitRecord {
  id: string;
  user_id?: string | null;
  enquiry_id?: string | null;
  plot_id?: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  project_name: string;
  scheduled_datetime: string;
  pickup_required: boolean;
  pickup_location?: string | null;
  status: ErpVisitStatus | string;
  assigned_staff_id?: string | null;
  feedback?: string | null;
  staff_notes?: string | null;
  created_at: string;
}

export interface SoilTestRequestRecord {
  id: string;
  plot_id?: string | null;
  booking_id?: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  site_location: string;
  survey_number?: string | null;
  district: string;
  test_category: 'GEOTECHNICAL' | 'AGRO_SOIL_HEALTH' | 'COMBINED' | string;
  status: string;
  bearing_capacity_measured?: string | null;
  ph_level?: string | number | null;
  organic_carbon_percent?: string | number | null;
  nitrogen_kg_ha?: string | number | null;
  phosphorus_kg_ha?: string | number | null;
  potassium_kg_ha?: string | number | null;
  electrical_conductivity?: string | number | null;
  soil_health_grade?: string | null;
  recommended_crops?: string | null;
  report_pdf_url?: string | null;
  engineer_recommendations?: string | null;
  created_at: string;
}

export interface EstateAddonRecord {
  id: string;
  addon_code: string;
  booking_id?: string | null;
  plot_id?: string | null;
  buyer_user_id?: string | null;
  latest_soil_report_id?: string | null;
  addon_type:
    | 'FARMHOUSE_CONSTRUCTION'
    | 'FRUIT_AGRO_PLANTATION'
    | 'DRIP_IRRIGATION'
    | 'SOLAR_SETUP'
    | string;
  package_title: string;
  scope_details?: Record<string, any> | null;
  estimated_cost: string | number;
  milestone_status: 'PLANNED' | 'SOIL_PREP' | 'IN_PROGRESS' | 'INSPECTION' | 'COMPLETED' | 'ON_HOLD' | string;
  completion_percent: number;
  target_completion_date?: string | null;
  maintenance_notes?: string | null;
  created_at: string;
}

