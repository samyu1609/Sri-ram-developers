import { Customer, CustomerProfileStatus, MembershipLevel } from '../types';
import { customersApi } from './api';

const normalizeProfileStatus = (status?: string, kycStatus?: string): CustomerProfileStatus => {
  const s = String(status || '').trim().toUpperCase();
  if (s === 'PENDING' || s === 'PENDING_VERIFICATION' || s === 'SUBMITTED') return 'PENDING';
  if (s === 'KYC_VERIFIED' || s === 'VERIFIED' || s === 'APPROVED_ACTIVE' || s === 'APPROVED') return 'KYC_VERIFIED';
  if (s === 'BOOKED' || s === 'BLOCKED' || s === 'AGREEMENT_SIGNED') return 'BOOKED';
  if (s === 'COMPLETED' || s === 'REGISTERED') return 'COMPLETED';
  if (s === 'ACTIVE') return 'ACTIVE';
  if (String(kycStatus || '').toUpperCase() === 'VERIFIED') return 'KYC_VERIFIED';
  return 'PENDING';
};

export const mapApiCustomer = (raw: any): Customer => {
  const profileStatus = normalizeProfileStatus(raw.profile_status || raw.status, raw.kyc_status);
  const fullAddress = String(raw.address || '');
  const parts = fullAddress.split(',').map((s: string) => s.trim()).filter(Boolean);

  return {
    id: String(raw.id),
    userId: raw.user_id ? String(raw.user_id) : undefined,
    buyerCode: raw.buyer_code || raw.application_number || String(raw.id),
    referralReferenceId: raw.referral_reference_id || undefined,
    name: raw.full_name || raw.name || 'Buyer',
    phone: raw.mobile_number || raw.phone || '',
    email: raw.email || (raw.mobile_number ? `buyer_${raw.mobile_number}@sriramcity.com` : ''),
    panNumber: raw.pan_number || 'Pending KYC',
    aadhaarNumber: raw.aadhaar_number || '',
    membershipLevel: (raw.allocated_stage || 'Primary') as MembershipLevel,
    status: profileStatus,
    profileStatus,
    kycStatus: raw.kyc_status || 'PENDING',
    joinedDate: (raw.joined_date || raw.created_at)
      ? String(raw.joined_date || raw.created_at).slice(0, 10)
      : new Date().toISOString().slice(0, 10),
    totalInvestment: Number(raw.total_invested ?? raw.selected_tier_amount ?? 0),
    totalCommission: Number(raw.total_commission ?? 0),
    allocatedPlotsCount: Number(raw.allocated_plots_count ?? (Array.isArray(raw.plots) ? raw.plots.length : 0)),
    allocatedPlotLabel: raw.allocated_plot_label || undefined,
    allocatedStage: raw.allocated_stage || 'Onboarding',
    assignedAgentId: raw.assigned_agent_id ? String(raw.assigned_agent_id) : undefined,
    assignedAgentName: raw.assigned_agent_name || undefined,
    assignedAgentCode: raw.assigned_agent_code || undefined,
    sponsorId: raw.sponsor_code || raw.assigned_agent_code || (raw.sponsor_buyer_id ? String(raw.sponsor_buyer_id) : 'SRC-HEAD-OFFICE'),
    sponsorName: raw.sponsor_name || raw.assigned_agent_name || 'Sri Ram City Head Office',
    sponsorCode: raw.sponsor_code || undefined,
    placementSide: (raw.placement_side === 'RIGHT' ? 'RIGHT' : 'LEFT'),
    treeStage: Number(raw.tree_stage || 1),
    leftLegMembers: Number(raw.left_branch_count ?? 0),
    rightLegMembers: Number(raw.right_branch_count ?? 0),
    plots: Array.isArray(raw.plots) ? raw.plots : [],
    address: {
      street: parts[0] || fullAddress || 'Perundurai Main Road',
      city: raw.city || parts[1] || 'Perundurai',
      state: raw.state || 'Tamil Nadu',
      pincode: raw.pincode || parts[2] || '638052',
    },
    nominee: {
      name: raw.nominee_name || '',
      relationship: raw.nominee_relationship || 'Family',
      phone: raw.mobile_number || '',
    },
    bankDetails: {
      bankName: raw.bank_name || '',
      accountNumber: raw.bank_account_number || '',
      ifscCode: raw.bank_ifsc || '',
      branch: raw.bank_branch || 'Perundurai Branch',
    },
  };
};

export const customerService = {
  getAllCustomers: async (): Promise<Customer[]> => {
    try {
      const res = await customersApi.listCustomers({ limit: 200 });
      if (Array.isArray(res?.data)) {
        return res.data.map(mapApiCustomer);
      }
    } catch {
      // Unauthenticated or empty context
    }
    return [];
  },

  getCustomerById: async (id: string): Promise<Customer | undefined> => {
    try {
      const res = await customersApi.getCustomer(id);
      if (res?.data) return mapApiCustomer(res.data);
    } catch {
      // Fallback lookup by code/id in list
    }
    const customers = await customerService.getAllCustomers();
    return customers.find((c) => c.id === id || c.buyerCode === id || c.userId === id);
  },

  createCustomer: async (
    data: Omit<Customer, 'id' | 'joinedDate' | 'totalInvestment' | 'totalCommission' | 'allocatedPlotsCount' | 'leftLegMembers' | 'rightLegMembers'>
  ): Promise<Customer> => {
    const addressStr = [data.address?.street, data.address?.city, data.address?.state, data.address?.pincode]
      .filter(Boolean)
      .join(', ');

    const payload = {
      full_name: data.name,
      father_or_spouse_name: data.nominee?.name || 'Family Head',
      mobile_number: String(data.phone || '').replace(/\D/g, '').slice(-10),
      email: data.email || undefined,
      address: addressStr || 'Perundurai, Erode District',
      city: data.address?.city || 'Perundurai',
      state: data.address?.state || 'Tamil Nadu',
      pincode: data.address?.pincode || '638052',
      aadhaar_number: String(data.aadhaarNumber || '000000000000').replace(/\D/g, '') || '000000000000',
      pan_number: data.panNumber ? data.panNumber.toUpperCase() : undefined,
      bank_name: data.bankDetails?.bankName || undefined,
      bank_account_number: data.bankDetails?.accountNumber || undefined,
      bank_ifsc: data.bankDetails?.ifscCode ? data.bankDetails.ifscCode.toUpperCase() : undefined,
      bank_branch: data.bankDetails?.branch || undefined,
      nominee_name: data.nominee?.name || undefined,
      nominee_relationship: data.nominee?.relationship || undefined,
      profile_status: normalizeProfileStatus(data.profileStatus || data.status),
      assigned_agent_id: data.assignedAgentId || undefined,
      sponsor_code: data.sponsorCode || data.sponsorName || undefined,
      placement_side: data.placementSide || 'LEFT',
      tree_stage: data.treeStage || 1,
    };

    const res = await customersApi.createCustomer(payload);
    return mapApiCustomer(res.data);
  },

  updateCustomer: async (id: string, updates: Partial<Customer>): Promise<Customer> => {
    const payload: Record<string, any> = {};
    if (updates.name !== undefined) payload.full_name = updates.name;
    if (updates.phone !== undefined) {
      payload.mobile_number = String(updates.phone).replace(/\D/g, '').slice(-10);
    }
    if (updates.email !== undefined) payload.email = updates.email || undefined;
    if (updates.address !== undefined) {
      payload.address = [updates.address.street, updates.address.city, updates.address.state, updates.address.pincode]
        .filter(Boolean)
        .join(', ');
      if (updates.address.city) payload.city = updates.address.city;
      if (updates.address.state) payload.state = updates.address.state;
      if (updates.address.pincode) payload.pincode = updates.address.pincode;
    }
    if (updates.panNumber !== undefined) payload.pan_number = updates.panNumber.toUpperCase();
    if (updates.bankDetails !== undefined) {
      payload.bank_name = updates.bankDetails.bankName || undefined;
      payload.bank_account_number = updates.bankDetails.accountNumber || undefined;
      payload.bank_ifsc = updates.bankDetails.ifscCode ? updates.bankDetails.ifscCode.toUpperCase() : undefined;
      payload.bank_branch = updates.bankDetails.branch || undefined;
    }
    if (updates.nominee !== undefined) {
      payload.nominee_name = updates.nominee.name || undefined;
      payload.nominee_relationship = updates.nominee.relationship || undefined;
    }
    if (updates.sponsorCode !== undefined || updates.sponsorName !== undefined) {
      payload.sponsor_code = updates.sponsorCode || updates.sponsorName || undefined;
    }
    if (updates.assignedAgentId !== undefined) payload.assigned_agent_id = updates.assignedAgentId;
    if (updates.placementSide !== undefined) payload.placement_side = updates.placementSide;
    if (updates.treeStage !== undefined) payload.tree_stage = updates.treeStage;
    if (updates.profileStatus !== undefined || updates.status !== undefined) {
      payload.profile_status = normalizeProfileStatus(updates.profileStatus || updates.status);
    }

    const res = await customersApi.updateCustomer(id, payload);
    return mapApiCustomer(res.data);
  },

  updateCustomerStatus: async (
    id: string,
    profileStatus: CustomerProfileStatus,
    kycNotes?: string
  ): Promise<Customer> => {
    const res = await customersApi.updateCustomerStatus(id, {
      profile_status: profileStatus,
      kyc_notes: kycNotes,
    });
    return mapApiCustomer(res.data);
  },

  verifyCustomer: async (id: string): Promise<Customer> => {
    return customerService.updateCustomerStatus(id, 'KYC_VERIFIED', 'KYC Documents Verified by Administration');
  },

  upgradeMembership: async (id: string, newLevel: MembershipLevel): Promise<Customer> => {
    const stageMap: Record<string, number> = {
      Primary: 1,
      PRIMARY: 1,
      Silver: 2,
      SILVER: 2,
      Gold: 3,
      GOLD: 3,
      Diamond: 4,
      DIAMOND: 4,
      V: 5,
      VI: 6,
    };
    return customerService.updateCustomer(id, {
      membershipLevel: newLevel,
      treeStage: stageMap[String(newLevel)] || 1,
    });
  },

  deleteCustomer: async (id: string): Promise<void> => {
    await customersApi.updateCustomerStatus(id, {
      profile_status: 'PENDING',
      kyc_notes: 'Archived by Administration',
    });
  },
};
