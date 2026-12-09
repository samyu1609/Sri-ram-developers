import { CommissionRecord, CommissionStatus } from '../types';
import { readStoredList, writeStoredList } from '../utils/cleanStorage';

const STORAGE_KEY = 'src_admin_commissions';

const loadCommissions = (): CommissionRecord[] => readStoredList<CommissionRecord>(STORAGE_KEY);
const saveCommissions = (list: CommissionRecord[]) => writeStoredList(STORAGE_KEY, list);

export const commissionService = {
  getAllCommissions: async (filters?: {
    status?: CommissionStatus | 'All';
    search?: string;
    customerId?: string;
  }): Promise<CommissionRecord[]> => {
    let list = loadCommissions();
    if (filters?.customerId) {
      list = list.filter((c) => c.customerId === filters.customerId);
    }
    if (filters?.status && filters.status !== 'All') {
      list = list.filter((c) => c.status === filters.status);
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (c) =>
          c.id.toLowerCase().includes(q) ||
          c.customerName.toLowerCase().includes(q) ||
          c.customerId.toLowerCase().includes(q)
      );
    }
    return list;
  },

  getStats: async () => {
    const list = loadCommissions();
    const totalCommission = list.reduce((sum, c) => sum + c.amount, 0);
    const totalPaid = list
      .filter((c) => c.status === 'Paid')
      .reduce((sum, c) => sum + c.netPayable, 0);
    const totalPending = list
      .filter((c) => c.status === 'Pending')
      .reduce((sum, c) => sum + c.netPayable, 0);
    const totalApproved = list
      .filter((c) => c.status === 'Approved')
      .reduce((sum, c) => sum + c.netPayable, 0);
    const totalTDS = list.reduce((sum, c) => sum + c.tdsDeduction, 0);

    return {
      totalCommission,
      totalPaid,
      totalPending,
      totalApproved,
      totalTDS,
      totalCount: list.length,
      pendingCount: list.filter((c) => c.status === 'Pending').length,
    };
  },

  updateStatus: async (
    id: string,
    status: CommissionStatus,
    paymentRef?: string
  ): Promise<CommissionRecord> => {
    const list = loadCommissions();
    const index = list.findIndex((c) => c.id === id);
    if (index === -1) throw new Error('Commission record not found');

    const updated: CommissionRecord = {
      ...list[index],
      status,
      paidDate: status === 'Paid' ? new Date().toISOString() : undefined,
      paymentRef: paymentRef || (status === 'Paid' ? `TXN-${Date.now()}` : undefined),
    };
    list[index] = updated;
    saveCommissions(list);
    return updated;
  },

  markAllPendingAsPaid: async (): Promise<number> => {
    const list = loadCommissions();
    let count = 0;
    const updated = list.map((c) => {
      if (c.status === 'Pending' || c.status === 'Approved') {
        count++;
        return {
          ...c,
          status: 'Paid' as CommissionStatus,
          paidDate: new Date().toISOString(),
          paymentRef: `BULK-PAY-${Date.now()}`,
        };
      }
      return c;
    });
    saveCommissions(updated);
    return count;
  },
};
