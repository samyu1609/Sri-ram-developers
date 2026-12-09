/** Phase 21 part 3: Accounts Desk API shapes. Money arrives from the API as decimal STRINGS (never floats). */

export interface DeskPayment {
  id: string;
  user_id: string;
  booking_id?: string | null;
  receipt_number?: string | null;
  transaction_reference: string;
  payment_stage?: string | null;
  amount: string;
  refunded_amount: string;
  payment_method: string;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REFUNDED' | string;
  created_at: string;
  verified_at?: string | null;
  notes?: string | null;
}

export interface PendingReconciliationItem {
  id: string;
  booking_id: string;
  transaction_reference: string;
  amount: string;
  payment_method: string;
  payment_stage?: string | null;
  submitted_at: string | null;
  evidence_matches: boolean;
  evidence_source: 'GATEWAY' | 'BANK_STATEMENT' | null;
  evidence_id: string | null;
}

export interface EvidenceItem {
  id: string;
  source: 'GATEWAY' | 'BANK_STATEMENT';
  provider: string | null;
  event_type: string | null;
  evidence_status: 'CAPTURED' | 'FAILED' | 'REFUNDED' | string;
  gateway_payment_id: string | null;
  gateway_order_id: string | null;
  bank_reference: string | null;
  upi_reference: string | null;
  amount: string;
  currency: string;
  method: string | null;
  occurred_at: string | null;
  received_at: string | null;
  matched_payment_id: string | null;
  match_note: string | null;
  narration: string | null;
  batch_id: string | null;
}

export interface PaymentEvidenceDetail {
  payment_id: string;
  transaction_reference: string;
  amount: string;
  evidence_matches: boolean;
  matching_evidence_id: string | null;
  items: EvidenceItem[];
}

export interface StatementUploadSummary {
  batch_id: string;
  filename: string;
  credits_found: number;
  new_evidence: number;
  duplicates_skipped: number;
  matched_pending_payments: number;
  debits_skipped?: number;
  invalid_rows?: number;
  [key: string]: unknown;
}

export interface RefundRequestItem {
  id: string;
  payment_id: string;
  booking_id: string;
  receipt_number: string | null;
  amount: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  payment_amount: string | null;
  refunded_total: string | null;
  is_partial: boolean;
  requested_by: string;
  requested_at: string | null;
  decided_by: string | null;
  decided_at: string | null;
  decision_note: string | null;
  approval_reference: string | null;
  ledger_reference: string | null;
}

export interface CompanyBankAccount {
  id: string;
  label: string;
  account_name: string;
  bank_name: string;
  branch_name?: string | null;
  account_number: string;
  ifsc: string;
  account_type: 'CURRENT' | 'SAVINGS' | 'ESCROW' | string;
  upi_id?: string | null;
  purpose?: string | null;
  is_active: boolean;
  is_primary: boolean;
  updated_at?: string | null;
}

export interface BrokerageEligibility {
  booking_id: string;
  has_channel_partner: boolean;
  eligible: boolean;
  paid_percent: string;
  required_percent: string;
  paid_amount: string;
  required_amount: string;
  shortfall: string;
}
