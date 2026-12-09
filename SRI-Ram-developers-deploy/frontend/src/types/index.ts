// System & RERA ERP User Roles (Strictly for Access Control)
export type UserRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'DIRECTOR'
  | 'LEADER'
  | 'ACCOUNTS'
  | 'SALES_EXEC'
  | 'RERA_AGENT'
  | 'MEMBER'
  | 'STAFF'
  | 'CUSTOMER'
  /** Account has no recognised role. Never granted anything; never guessed into Member. */
  | 'UNASSIGNED'
  | 'Admin'
  | 'Director'
  | 'Staff'
  | 'Customer';

// 6 Distinct Membership Levels (Investment & Progression tiers only - NOT user roles!)
export type MembershipLevel =
  | 'PRIMARY'
  | 'SILVER'
  | 'GOLD'
  | 'DIAMOND'
  | 'V'
  | 'VI'
  | 'Primary'
  | 'Silver'
  | 'Gold'
  | 'Diamond';

export type CustomerProfileStatus = 'PENDING' | 'KYC_VERIFIED' | 'ACTIVE' | 'BOOKED' | 'COMPLETED';

export type CustomerStatus =
  | CustomerProfileStatus
  | 'Active'
  | 'Pending'
  | 'Inactive'
  | 'Verified';

export type InvestmentStatus = 'Pending' | 'Approved' | 'Rejected' | 'Completed';

export type CommissionStatus = 'Pending' | 'Approved' | 'Paid';

export type LandAllocationStatus = 'Allocated' | 'Reserved' | 'Available' | 'Pending Allocation';

export type PaymentStatus = 'Pending' | 'Approved' | 'Rejected';

// Centralized System Permissions
export type SystemPermission =
  | 'view_dashboard'
  | 'view_users'
  | 'manage_users'
  | 'view_customers'
  | 'manage_customers'
  | 'view_investments'
  | 'manage_investments'
  | 'view_team'
  | 'manage_team'
  | 'view_levels'
  | 'manage_levels'
  | 'view_commission'
  | 'manage_commission'
  | 'view_land'
  | 'manage_land'
  | 'view_payments'
  | 'manage_payments'
  | 'view_reports'
  | 'export_reports'
  | 'view_settings'
  | 'manage_settings'
  | 'view_audit'
  // Customer personal permissions
  | 'view_own_profile'
  | 'view_own_investment'
  | 'view_own_team'
  | 'view_own_level'
  | 'view_own_commission'
  | 'view_own_land'
  | 'view_own_payments';

export interface User {
  id: string;
  name: string;
  /** Server-resolved public portal for THIS session (Phase 17). */
  portal?: 'ADMIN' | 'LEADER' | 'MEMBER' | 'STAFF';
  /** Assigned Login ID (partner/buyer/employee code), when the account has one. */
  loginId?: string;
  username?: string;
  empCode?: string;
  email: string;
  phone: string;
  role: UserRole;
  roleLabel?: string;
  status: 'Active' | 'Inactive' | 'Suspended';
  department?: string;
  branchAccess?: string;
  customPermissions?: SystemPermission[];
  createdDate: string;
  lastLogin: string;
  avatarUrl?: string;
  membershipLevel?: MembershipLevel;
  customerId?: string;
}

export interface ModuleDefinition {
  id: string;
  name: string;
  slug: string;
  category: 'Core' | 'Administration' | 'Operations' | 'Finance' | 'Compliance';
  permissions: SystemPermission[];
}

export interface RoleDefinition {
  id: string;
  name: string;
  description: string;
  isSystemRole: boolean;
  portalRole: 'ADMIN' | 'DIRECTOR' | 'STAFF' | 'CUSTOMER';
  modules: string[];
  permissions: SystemPermission[];
  createdAt: string;
}

export interface BankDetails {
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branch: string;
}

export interface Customer {
  id: string;
  userId?: string;
  buyerCode?: string;
  referralReferenceId?: string;
  name: string;
  phone: string;
  email: string;
  panNumber: string;
  aadhaarNumber: string;
  membershipLevel: MembershipLevel;
  status: CustomerStatus;
  profileStatus?: CustomerProfileStatus;
  kycStatus?: string;
  joinedDate: string;
  totalInvestment: number;
  totalCommission: number;
  allocatedPlotsCount: number;
  allocatedPlotLabel?: string;
  allocatedStage?: string;
  assignedAgentId?: string;
  assignedAgentName?: string;
  assignedAgentCode?: string;
  sponsorId?: string;
  sponsorName?: string;
  sponsorCode?: string;
  placementSide?: 'LEFT' | 'RIGHT';
  treeStage?: number;
  leftLegMembers: number;
  rightLegMembers: number;
  plots?: Array<{
    booking_id: string;
    booking_number: string;
    booking_status: string;
    plot_id: string;
    plot_number: string;
    layout_name: string;
    area_sqft: number;
    agreed_total_price: number;
    total_paid_amount: number;
    pending_balance: number;
    current_stage: string;
  }>;
  /** Present (current residential) address */
  address: {
    street: string;
    city: string;
    state: string;
    pincode: string;
  };
  /** Permanent address (as per Aadhaar / records) */
  permanentAddress?: {
    street: string;
    city: string;
    state: string;
    pincode: string;
  };
  nominee: {
    name: string;
    relationship: string;
    phone: string;
    dateOfBirth?: string;
    age?: number | string;
  };
  bankDetails: BankDetails;
}

export interface Investment {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  amount: number;
  investmentType: 'Company Share (₹50,000)' | 'Customer Joining (₹10,000)' | 'Plot Booking' | 'Additional Share' | 'Land Investment';
  paymentStatus: InvestmentStatus;
  paymentMode: 'UPI' | 'RTGS/NEFT' | 'Net Banking' | 'Cheque' | 'Cash';
  referenceNo: string;
  date: string;
  approvedBy?: string;
  approvalDate?: string;
  notes?: string;
}

export interface TeamMemberNode {
  id: string;
  buyerId?: string;
  memberCode?: string;
  name: string;
  phone?: string;
  /** Tree depth with the selected root node at 1. */
  binaryLevel?: number;
  level: MembershipLevel | string;
  planName?: string;
  status: CustomerStatus;
  profileStatus?: string;
  kycStatus?: string;
  nodeType?: 'COMPANY' | 'RERA_AGENT' | 'BUYER';
  joinedDate: string;
  totalInvestment: number;
  teamSize: number;
  leftCount?: number;
  rightCount?: number;
  sponsorId?: string;
  sponsorName?: string;
  assignedAgentName?: string;
  allocatedPlot?: string;
  allocatedStage?: string;
  left?: TeamMemberNode | null;
  right?: TeamMemberNode | null;
  children?: TeamMemberNode[];
}

export interface CommissionRecord {
  id: string;
  customerId: string;
  customerName: string;
  type?: 'Direct Referral' | 'Binary Matching Pair' | 'Level Completion Royalty' | 'Land Acquisition Bonus' | string;
  teamLeg?: string;
  amount: number;
  tdsDeduction: number;
  netPayable: number;
  level: MembershipLevel;
  status: CommissionStatus;
  date: string;
  paidDate?: string;
  paymentRef?: string;
}

export interface LandRecord {
  id: string;
  layoutName: string;
  plotNo: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  investmentAmount: number;
  landAreaSqFt: number;
  areaCents: number;
  allocationStatus: LandAllocationStatus;
  registrationDate?: string;
  surveyNumber: string;
  marketValuation: number;
  location: string;
}

export interface PaymentRecord {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  amount: number;
  paymentType: 'Joining Fee' | 'Company Share' | 'Plot Installment' | 'Commission Payout';
  mode: 'UPI' | 'RTGS/NEFT' | 'Bank Transfer' | 'Cheque' | 'Cash';
  status: PaymentStatus;
  date: string;
  referenceNo: string;
  verifiedBy?: string;
  notes?: string;
}

export interface AuditLog {
  id: string;
  date: string;
  user: string;
  userId?: string;
  userRole: UserRole;
  action: 'CREATE' | 'UPDATE' | 'APPROVE' | 'REJECT' | 'DELETE' | 'LOGIN';
  module: 'Auth' | 'Users' | 'Roles' | 'Customers' | 'Investments' | 'Levels' | 'Commission' | 'Land' | 'Payments' | 'Verification' | 'Settings';
  page?: string;
  description: string;
  ipAddress: string;
  device: string;
  status: 'Success' | 'Warning' | 'Failed';
}

export type VerificationStatus = 'Not Started' | 'Pending Review' | 'Needs Update' | 'Verified';
export type VerificationDocumentStatus = 'Missing' | 'Received' | 'Needs Update' | 'Verified';

export interface VerificationDocument {
  type: 'PAN Card' | 'Address Proof' | 'Member Photo';
  reference: string;
  status: VerificationDocumentStatus;
}

export interface VerificationCase {
  id: string;
  customerId: string;
  customerName: string;
  membershipLevel: MembershipLevel;
  status: VerificationStatus;
  submittedAt?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewNote?: string;
  documents: VerificationDocument[];
}

export interface CompanySettings {
  companyName: string;
  registrationNumber: string;
  gstin: string;
  registeredOffice: string;
  contactEmail: string;
  contactPhone: string;
  companyShareBasePrice: number;
  customerJoiningFee: number;
  binaryReferralRatio: string;
  tdsRatePercent: number;
  supportHours: string;
  twoFactorAuthRequired: boolean;
  autoApprovePayoutsUnder: number;
}
