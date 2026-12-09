import {
  customersApi,
  financialApi,
  landAllocationApi,
  landApi,
  partnersApi,
  soilApi,
} from './api';

export type ReportType =
  | 'land'
  | 'soil'
  | 'financial'
  | 'payouts'
  | 'customer'
  | 'investment'
  | 'commission'
  | 'payment';

export interface ReportFilter {
  type: ReportType;
  startDate: string;
  endDate: string;
}

const inDateRange = (rawDate: string | undefined | null, startDate: string, endDate: string): boolean => {
  if (!rawDate) return true;
  const iso = String(rawDate).slice(0, 10);
  if (startDate && iso < startDate) return false;
  if (endDate && iso > endDate) return false;
  return true;
};

export const reportService = {
  generateReportData: async (filter: ReportFilter): Promise<Record<string, unknown>[]> => {
    const { startDate, endDate } = filter;

    switch (filter.type) {
      case 'land': {
        const [plotsRes, bookingsRes, buyersRes] = await Promise.all([
          landApi.getLands({ limit: 200 }).catch(() => ({ data: [] })),
          landAllocationApi.listAllAllocations({ limit: 200 }).catch(() => ({ data: [] })),
          customersApi.listCustomers({ limit: 200 }).catch(() => ({ data: [] })),
        ]);
        const plots: any[] = plotsRes?.data || [];
        const bookings: any[] = bookingsRes?.data || [];
        const buyers: any[] = buyersRes?.data || [];
        const buyerMap = new Map(buyers.map((b) => [b.id, b]));
        const activeBookingByPlot = new Map(
          bookings
            .filter((b) => b.booking_status !== 'CANCELLED')
            .map((b) => [b.plot_id, b])
        );

        return plots.map((p) => {
          const bk = activeBookingByPlot.get(p.id);
          const buyer = bk ? buyerMap.get(bk.buyer_id) : undefined;
          return {
            LayoutName: p.layout_name || 'Sri Ram City Layout',
            PlotNumber: p.plot_number,
            SurveyNumber: p.survey_number,
            Facing: p.facing_direction,
            AreaSqFt: Number(p.area_sqft || 0),
            RatePerSqFt: Number(p.price_per_sqft || 0),
            TotalValuation: Number(p.total_price || p.total_valuation || 0),
            Status: p.status,
            BookingRef: bk?.booking_number || 'Unallocated',
            Allottee: buyer?.full_name || 'Available Inventory',
          };
        });
      }

      case 'soil': {
        const [soilsRes, addonsRes, plotsRes] = await Promise.all([
          soilApi.listSoilTests({ limit: 200 }).catch(() => ({ data: [] })),
          soilApi.listEstateAddons().catch(() => ({ data: [] })),
          landApi.getLands({ limit: 200 }).catch(() => ({ data: [] })),
        ]);
        const soils: any[] = soilsRes?.data || [];
        const addons: any[] = addonsRes?.data || [];
        const plotMap = new Map((plotsRes?.data || []).map((p: any) => [p.id, p]));

        const rows: Record<string, unknown>[] = [
          ...addons.map((a) => {
            const pl: any = a.plot_id ? plotMap.get(a.plot_id) : undefined;
            return {
              RecordType: 'Estate Add-on',
              Code: a.addon_code,
              PlotOrSite: pl?.plot_number || 'Estate Plot',
              Category: a.addon_type,
              PackageOrMetric: a.package_title,
              CompletionOrGrade: `${a.completion_percent || 0}%`,
              EstimatedValue: Number(a.estimated_cost || 0),
              Status: a.milestone_status,
              Date: String(a.created_at || '').slice(0, 10),
            };
          }),
          ...soils.map((s) => ({
            RecordType: 'Soil Test Report',
            Code: String(s.id).slice(0, 8).toUpperCase(),
            PlotOrSite: `${s.site_location} (${s.survey_number || '-'})`,
            Category: s.test_category,
            PackageOrMetric: `pH ${s.ph_level ?? '-'} • ${s.bearing_capacity_measured || 'Pending'}`,
            CompletionOrGrade: s.soil_health_grade || 'Pending Lab',
            EstimatedValue: 0,
            Status: s.status,
            Date: String(s.created_at || '').slice(0, 10),
          })),
        ];
        return rows.filter((r) => inDateRange(String(r.Date), startDate, endDate));
      }

      case 'financial':
      case 'payment':
      case 'investment': {
        const [paymentsRes, bookingsRes, customersRes] = await Promise.all([
          financialApi.listPayments({ limit: 200 }).catch(() => ({ data: [] })),
          landAllocationApi.listAllAllocations({ limit: 200 }).catch(() => ({ data: [] })),
          customersApi.listCustomers({ limit: 200 }).catch(() => ({ data: [] })),
        ]);
        const payments: any[] = paymentsRes?.data || [];
        const bookings: any[] = bookingsRes?.data || [];
        const custMap = new Map((customersRes?.data || []).map((c: any) => [c.id, c]));
        const bookingMap = new Map(bookings.map((b) => [b.id, b]));

        return payments
          .filter((p) => inDateRange(p.payment_date || p.created_at, startDate, endDate))
          .map((p) => {
            const bk: any = bookingMap.get(p.booking_id);
            const buyer: any = bk ? custMap.get(bk.buyer_id) : undefined;
            return {
              ReceiptNo: p.receipt_number || '(not issued - pending verification)',
              BookingNo: bk?.booking_number || '-',
              Customer: buyer?.full_name || 'Buyer',
              Stage: p.payment_stage,
              Method: p.payment_method,
              AmountPaid: Number(p.amount || 0),
              BookingPendingBalance: bk ? Number(bk.pending_balance || 0) : 0,
              Status: p.status,
              Reference: p.transaction_reference,
              Date: String(p.payment_date || p.created_at || '').slice(0, 10),
            };
          });
      }

      case 'payouts':
      case 'commission': {
        const [brokRes, partnersRes, bookingsRes] = await Promise.all([
          partnersApi.listBrokerage().catch(() => ({ data: [] })),
          partnersApi.listPartners().catch(() => ({ data: [] })),
          landAllocationApi.listAllAllocations({ limit: 200 }).catch(() => ({ data: [] })),
        ]);
        const brokerages: any[] = brokRes?.data || [];
        const partnerMap = new Map((partnersRes?.data || []).map((p: any) => [p.id, p]));
        const bookingMap = new Map((bookingsRes?.data || []).map((b: any) => [b.id, b]));

        return brokerages
          .filter((br) => inDateRange(br.payout_date || br.created_at, startDate, endDate))
          .map((br) => {
            const cp: any = partnerMap.get(br.channel_partner_id);
            const bk: any = bookingMap.get(br.booking_id);
            return {
              PartnerCode: cp?.partner_code || '-',
              AgencyName: cp?.agency_name || 'RERA Partner',
              BookingNo: bk?.booking_number || '-',
              SaleValue: Number(br.sale_value || 0),
              RatePercent: `${br.brokerage_rate_percent}%`,
              GrossBrokerage: Number(br.gross_brokerage || 0),
              TDSDeduction: Number(br.tds_amount || 0),
              NetPayable: Number(br.net_payable || 0),
              Status: br.status,
              PayoutRef: br.payout_reference || 'Pending',
              Date: String(br.payout_date || br.created_at || '').slice(0, 10),
            };
          });
      }

      case 'customer': {
        const customersRes = await customersApi.listCustomers({ limit: 200 }).catch(() => ({ data: [] }));
        const customers: any[] = customersRes?.data || [];
        return customers
          .filter((c) => inDateRange(c.joined_date || c.created_at, startDate, endDate))
          .map((c) => ({
            BuyerCode: c.buyer_code || c.id,
            FullName: c.full_name,
            Phone: c.mobile_number,
            AssignedAgentOrSponsor: c.assigned_agent_name || c.sponsor_name || 'Head Office',
            AllocatedPlot: c.allocated_plot_label || 'Not Booked',
            TotalPaid: Number(c.total_invested || 0),
            ProfileStatus: c.profile_status,
            KYCStatus: c.kyc_status,
            JoinedDate: String(c.joined_date || c.created_at || '').slice(0, 10),
          }));
      }

      default:
        return [];
    }
  },

  exportReportCSV: async (filter: ReportFilter) => {
    const data = await reportService.generateReportData(filter);
    if (!data || data.length === 0) return '';
    const headers = Object.keys(data[0]).join(',');
    const rows = data.map((row) =>
      Object.values(row)
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(',')
    );
    return [headers, ...rows].join('\n');
  },
};
