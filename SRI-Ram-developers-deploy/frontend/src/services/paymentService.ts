import { PaymentRecord, PaymentStatus } from '../types';
import { financialApi } from './api';
import { getActiveActor, readStoredList, writeStoredList } from '../utils/cleanStorage';
import { getAccessToken } from '../services/session';

const STORAGE_KEY = 'src_admin_payments';

const loadLocalPayments = (): PaymentRecord[] => readStoredList<PaymentRecord>(STORAGE_KEY);
const saveLocalPayments = (list: PaymentRecord[]) => writeStoredList(STORAGE_KEY, list);

const mapBackendStatus = (status: string): PaymentStatus => {
  const s = (status || '').toUpperCase();
  if (s === 'SUCCESS' || s === 'APPROVED') return 'Approved';
  if (s === 'FAILED' || s === 'REFUNDED' || s === 'REJECTED') return 'Rejected';
  return 'Pending';
};

const mapPaymentMethod = (method?: string): PaymentRecord['mode'] => {
  const m = (method || '').toUpperCase();
  if (m.includes('UPI')) return 'UPI';
  if (m.includes('RTGS') || m.includes('NEFT')) return 'RTGS/NEFT';
  if (m.includes('CHEQUE')) return 'Cheque';
  if (m.includes('CASH')) return 'Cash';
  return 'Bank Transfer';
};

const mapApiPayment = (p: any): PaymentRecord => ({
  id: p.transaction_reference || `PAY-${p.id}`,
  customerId: String(p.user_id),
  customerName: `Member #${p.user_id}`,
  customerPhone: '',
  amount: Number(p.amount || 0),
  paymentType: 'Plot Installment',   // Phase 21: every API payment is a property payment; there is no joining fee
  mode: mapPaymentMethod(p.payment_method),
  status: mapBackendStatus(p.status),
  date: p.created_at || new Date().toISOString(),
  referenceNo: p.transaction_reference || '',
  notes: p.notes,
});

const loadCombinedPayments = async (): Promise<PaymentRecord[]> => {
  const local = loadLocalPayments();
  const hasToken = typeof window !== 'undefined' && Boolean(getAccessToken());
  if (!hasToken) return local;

  try {
    const res = await financialApi.listPayments({ limit: 100 });
    const rows = Array.isArray(res?.data) ? res.data : [];
    const apiPayments = rows.map(mapApiPayment);

    const merged = new Map<string, PaymentRecord>();
    for (const item of apiPayments) merged.set(item.id, item);
    for (const item of local) merged.set(item.id, item);
    return Array.from(merged.values());
  } catch {
    return local;
  }
};

export const paymentService = {
  getAllPayments: async (filters?: {
    status?: PaymentStatus | 'All';
    mode?: string;
    search?: string;
    customerId?: string;
  }): Promise<PaymentRecord[]> => {
    let list = await loadCombinedPayments();
    if (filters?.customerId) {
      list = list.filter((p) => p.customerId === filters.customerId);
    }
    if (filters?.status && filters.status !== 'All') {
      list = list.filter((p) => p.status === filters.status);
    }
    if (filters?.mode && filters.mode !== 'All') {
      list = list.filter((p) => p.mode === filters.mode);
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (p) =>
          p.id.toLowerCase().includes(q) ||
          p.customerName.toLowerCase().includes(q) ||
          p.referenceNo.toLowerCase().includes(q) ||
          p.customerId.toLowerCase().includes(q)
      );
    }
    return list;
  },

  getStats: async () => {
    const list = await loadCombinedPayments();
    const totalReceived = list
      .filter((p) => p.status === 'Approved')
      .reduce((sum, p) => sum + p.amount, 0);
    const pendingAmount = list
      .filter((p) => p.status === 'Pending')
      .reduce((sum, p) => sum + p.amount, 0);
    const rejectedAmount = list
      .filter((p) => p.status === 'Rejected')
      .reduce((sum, p) => sum + p.amount, 0);

    return {
      totalReceived,
      pendingAmount,
      rejectedAmount,
      totalTransactions: list.length,
      pendingCount: list.filter((p) => p.status === 'Pending').length,
    };
  },

  updateStatus: async (
    id: string,
    status: PaymentStatus,
    verifiedBy: string = getActiveActor().name,
    notes?: string
  ): Promise<PaymentRecord> => {
    const list = await loadCombinedPayments();
    const target = list.find((p) => p.id === id);
    if (!target) throw new Error('Payment record not found');

    const rawId = id.replace('PAY-', '');
    if (/^\d+$/.test(rawId) && getAccessToken()) {
      try {
        await financialApi.verifyPayment(
          rawId,
          status === 'Approved' ? 'VERIFIED' : 'REJECTED'
        );
      } catch {
        // Local persistence still updates
      }
    }

    const updated: PaymentRecord = {
      ...target,
      status,
      verifiedBy: status === 'Approved' ? verifiedBy : undefined,
      notes: notes || target.notes,
    };

    const local = loadLocalPayments();
    const idx = local.findIndex((p) => p.id === id);
    if (idx !== -1) local[idx] = updated;
    else local.unshift(updated);
    saveLocalPayments(local);
    return updated;
  },
};
