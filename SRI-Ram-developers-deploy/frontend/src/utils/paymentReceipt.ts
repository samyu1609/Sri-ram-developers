/**
 * Phase 21 part 2 - a receipt exists ONLY for a verified (or later refunded) payment.
 * The backend issues the number on verification and refuses the PDF otherwise; these helpers keep the UI in step so a
 * pending or rejected payment is never presented as a receipt.
 */
export interface ReceiptFields {
  receipt_number?: string | null;
  status?: string;
  transaction_reference?: string;
}

const ISSUED_STATUSES = ['VERIFIED', 'REFUNDED'];

/** True only when a receipt number has really been issued for a verified/refunded payment. */
export const receiptIssued = (p: ReceiptFields): boolean =>
  Boolean(p.receipt_number) && ISSUED_STATUSES.includes(String(p.status || '').toUpperCase());

/** What to show in a "Receipt" column: the receipt number, or the customer's own reference until one is issued. */
export const receiptOrReference = (p: ReceiptFields): string =>
  receiptIssued(p) ? String(p.receipt_number) : `Ref: ${p.transaction_reference || '-'}`;
