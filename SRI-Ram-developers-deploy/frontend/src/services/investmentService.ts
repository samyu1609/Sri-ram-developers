import { Investment, InvestmentStatus } from '../types';
import { getActiveActor, readStoredList, writeStoredList } from '../utils/cleanStorage';

const STORAGE_KEY = 'src_admin_investments';

export const investmentService = {
  getAllInvestments: async (filters?: {
    status?: InvestmentStatus | 'All';
    search?: string;
    customerId?: string;
  }): Promise<Investment[]> => {
    let investments = readStoredList<Investment>(STORAGE_KEY);
    if (filters?.customerId) {
      investments = investments.filter((i) => i.customerId === filters.customerId);
    }
    if (filters?.status && filters.status !== 'All') {
      investments = investments.filter((i) => i.paymentStatus === filters.status);
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      investments = investments.filter(
        (i) =>
          i.id.toLowerCase().includes(q) ||
          i.customerName.toLowerCase().includes(q) ||
          i.referenceNo.toLowerCase().includes(q)
      );
    }
    return investments;
  },

  getStats: async () => {
    const investments = readStoredList<Investment>(STORAGE_KEY);
    const totalVolume = investments.reduce((sum, item) => sum + item.amount, 0);
    const approvedVolume = investments
      .filter((i) => i.paymentStatus === 'Approved')
      .reduce((sum, item) => sum + item.amount, 0);
    const pendingVolume = investments
      .filter((i) => i.paymentStatus === 'Pending')
      .reduce((sum, item) => sum + item.amount, 0);

    return {
      totalVolume,
      approvedVolume,
      pendingVolume,
      totalCount: investments.length,
      pendingCount: investments.filter((i) => i.paymentStatus === 'Pending').length,
      approvedCount: investments.filter((i) => i.paymentStatus === 'Approved').length,
    };
  },

  createInvestment: async (inv: Omit<Investment, 'id' | 'date'>): Promise<Investment> => {
    const investments = readStoredList<Investment>(STORAGE_KEY);
    const newInv: Investment = {
      ...inv,
      id: `INV-${new Date().getFullYear()}-${String(investments.length + 1).padStart(4, '0')}`,
      date: new Date().toISOString(),
    };
    writeStoredList(STORAGE_KEY, [newInv, ...investments]);
    return newInv;
  },

  updateStatus: async (
    id: string,
    status: InvestmentStatus,
    approvedBy?: string
  ): Promise<Investment> => {
    const investments = readStoredList<Investment>(STORAGE_KEY);
    const index = investments.findIndex((i) => i.id === id);
    if (index === -1) throw new Error('Investment record not found');
    const actorName = approvedBy || getActiveActor().name;
    const updated: Investment = {
      ...investments[index],
      paymentStatus: status,
      approvedBy: status === 'Approved' ? actorName : undefined,
      approvalDate: status === 'Approved' ? new Date().toISOString() : undefined,
    };
    investments[index] = updated;
    writeStoredList(STORAGE_KEY, investments);
    return updated;
  },
};
