import { LandAllocationStatus, LandRecord } from '../types';
import { landApi, landAllocationApi } from './api';
import { readStoredList, writeStoredList } from '../utils/cleanStorage';
import { getAccessToken } from '../services/session';

const STORAGE_KEY = 'src_admin_land';

const loadLocalPlots = (): LandRecord[] => readStoredList<LandRecord>(STORAGE_KEY);
const saveLocalPlots = (list: LandRecord[]) => writeStoredList(STORAGE_KEY, list);

const mapLandStatus = (raw?: string): LandAllocationStatus => {
  const s = (raw || '').toLowerCase();
  if (s === 'booked' || s === 'registered' || s === 'allocated') return 'Allocated';
  if (s === 'blocked' || s === 'reserved') return 'Reserved';
  if (s === 'available') return 'Available';
  return 'Pending Allocation';
};

const mapApiPlot = (p: any): LandRecord => {
  const sqFt = Number(p.area_sqft || p.total_area_sqft || 0);
  const valuation = Number(p.total_price || p.total_valuation || 0);
  return {
    id: String(p.id),
    layoutName: p.layout_name || p.project_name || 'Main Layout',
    plotNo: p.plot_number || `Plot-${p.id}`,
    investmentAmount: valuation,
    landAreaSqFt: sqFt,
    areaCents: sqFt > 0 ? Number((sqFt / 435.6).toFixed(2)) : 0,
    allocationStatus: mapLandStatus(p.status),
    surveyNumber: p.survey_number || '',
    marketValuation: valuation,
    location: [p.location, p.village || p.city].filter(Boolean).join(', '),
  };
};

const loadCombinedPlots = async (): Promise<LandRecord[]> => {
  const local = loadLocalPlots();
  try {
    const res = await landApi.getLands({ limit: 100 });
    const rows = Array.isArray(res?.data) ? res.data : [];
    const apiPlots = rows.map(mapApiPlot);

    // /land-allocation/all is back-office/staff/leader only; members would just get a 403.
    let canListAllocations = false;
    try {
      const stored = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('src_auth_user') || 'null') : null;
      const r = String(stored?.role || '').toUpperCase();
      canListAllocations = !!getAccessToken() && !['', 'MEMBER', 'CUSTOMER', 'BUYER'].includes(r);
    } catch { canListAllocations = false; }
    if (canListAllocations) {
      try {
        const allocRes = await landAllocationApi.listAllAllocations({ limit: 100 });
        const allocations = Array.isArray(allocRes?.data) ? allocRes.data : [];
        for (const plot of apiPlots) {
          const match = allocations.find((a) => String(a.land_record_id) === plot.id);
          if (match) {
            plot.customerId = String(match.user_id);
            plot.registrationDate = match.allocation_date?.slice(0, 10);
          }
        }
      } catch {
        // Admin allocations endpoint only available for authorized roles
      }
    }

    const merged = new Map<string, LandRecord>();
    for (const p of apiPlots) merged.set(p.id, p);
    for (const p of local) merged.set(p.id, p);
    return Array.from(merged.values());
  } catch {
    return local;
  }
};

export const landService = {
  getAllPlots: async (filters?: {
    status?: LandAllocationStatus | 'All';
    layout?: string;
    search?: string;
    customerId?: string;
  }): Promise<LandRecord[]> => {
    let list = await loadCombinedPlots();
    if (filters?.customerId) {
      list = list.filter((p) => p.customerId === filters.customerId);
    }
    if (filters?.status && filters.status !== 'All') {
      list = list.filter((p) => p.allocationStatus === filters.status);
    }
    if (filters?.layout && filters.layout !== 'All') {
      list = list.filter((p) => p.layoutName === filters.layout);
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (p) =>
          p.plotNo.toLowerCase().includes(q) ||
          p.layoutName.toLowerCase().includes(q) ||
          p.surveyNumber.toLowerCase().includes(q) ||
          (p.customerName && p.customerName.toLowerCase().includes(q)) ||
          p.id.toLowerCase().includes(q)
      );
    }
    return list;
  },

  getStats: async () => {
    const plots = await loadCombinedPlots();
    const totalLandInvestment = plots
      .filter((p) => p.allocationStatus === 'Allocated')
      .reduce((sum, p) => sum + p.investmentAmount, 0);
    const totalSqFt = plots.reduce((sum, p) => sum + p.landAreaSqFt, 0);

    return {
      totalLandInvestment,
      availablePlots: plots.filter((p) => p.allocationStatus === 'Available').length,
      allocatedPlots: plots.filter((p) => p.allocationStatus === 'Allocated').length,
      reservedPlots: plots.filter((p) => p.allocationStatus === 'Reserved').length,
      pendingPlots: plots.filter((p) => p.allocationStatus === 'Pending Allocation').length,
      totalPlots: plots.length,
      totalAcreageAcquired: totalSqFt > 0 ? `${(totalSqFt / 43560).toFixed(2)} Acres` : '0 Acres',
    };
  },

  allocatePlot: async (
    plotId: string,
    customer: { id: string; name: string; phone: string }
  ): Promise<LandRecord> => {
    const allPlots = await loadCombinedPlots();
    const target = allPlots.find((p) => p.id === plotId);
    if (!target) throw new Error('Plot not found');

    const updated: LandRecord = {
      ...target,
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      allocationStatus: 'Allocated',
      registrationDate: new Date().toISOString().slice(0, 10),
    };

    const local = loadLocalPlots();
    const idx = local.findIndex((p) => p.id === plotId);
    if (idx !== -1) local[idx] = updated;
    else local.unshift(updated);
    saveLocalPlots(local);
    return updated;
  },

  createPlot: async (plot: Omit<LandRecord, 'id'>): Promise<LandRecord> => {
    const local = loadLocalPlots();
    const existingCount = (await loadCombinedPlots()).length;
    const newPlot: LandRecord = {
      ...plot,
      id: `LND-PLT-${100 + existingCount + 1}`,
    };
    local.unshift(newPlot);
    saveLocalPlots(local);
    return newPlot;
  },

  getAllLandRecords: async (): Promise<LandRecord[]> => {
    return loadCombinedPlots();
  },
};
