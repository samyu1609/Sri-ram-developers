import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Map,
  MapPin,
} from 'lucide-react';
import {
  PageShell,
  ModuleBanner,
  KpiGrid,
  FilterBar,
  FilterSelect,
  BulkActionBar,
  DataTable,
  DataColumn,
  RowActions,
  Pagination,
  StatusBadge,
  usePt,
} from '@/components/portal';
import {
  exportRowsToExcel,
  FullScreenReportPreview,
  printCorporateReport,
} from '@/components/enterprise';
import { useToast } from '@/context/ToastContext';
import { auditService } from '@/services/auditService';
import { customerService } from '@/services/customerService';
import { landService } from '@/services/landService';
import { Customer, LandRecord } from '@/types';
import { formatINR, formatNumber } from '@/utils/formatters';
import { AllocateLandModal } from './AllocateLandModal';

type ViewMode = 'list' | 'allocate' | 'report';

export const LandPage: React.FC = () => {
  const { pt, tx } = usePt();
  const [plots, setPlots] = useState<LandRecord[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [stats, setStats] = useState({
    totalLandInvestment: 0,
    allocatedPlots: 0,
    reservedPlots: 0,
    availablePlots: 0,
    pendingPlots: 0,
    totalPlots: 0,
    totalAcreageAcquired: '0 Acres',
  });
  const [search, setSearch] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [allocatingPlot, setAllocatingPlot] = useState<LandRecord | null>(null);

  const toast = useToast();

  const loadData = async () => {
    setLoading(true);
    const [plotList, s, custList] = await Promise.all([
      landService.getAllPlots(),
      landService.getStats(),
      customerService.getAllCustomers(),
    ]);
    setPlots(plotList);
    setStats(s);
    setCustomers(custList);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, pageSize]);

  const handleAllocate = async (
    plotId: string,
    customer: { id: string; name: string; phone: string }
  ) => {
    await landService.allocatePlot(plotId, customer);
    await auditService.logAction('APPROVE', 'Land', `Allocated plot ${plotId} to member ${customer.name} (${customer.id})`);
    toast.success(`Plot allocated to ${customer.name}`);
    await loadData();
    setAllocatingPlot(null);
    setViewMode('list');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plots.filter((p) => {
      const matchesSearch =
        !q ||
        p.plotNo.toLowerCase().includes(q) ||
        p.layoutName.toLowerCase().includes(q) ||
        (p.customerName && p.customerName.toLowerCase().includes(q)) ||
        p.surveyNumber.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All' || p.allocationStatus === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [plots, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const exportList = useMemo(
    () => (selectedIds.length > 0 ? filtered.filter((p) => selectedIds.includes(p.id)) : filtered),
    [filtered, selectedIds]
  );

  const reportHeaders = [tx('Plot ID'), tx('Plot No'), tx('Layout'), tx('Assigned Member'), tx('Area (Sq.Ft)'), tx('Cents'), tx('Valuation'), tx('Status'), tx('Survey No')];
  const reportRows = exportList.map((p) => [
    p.id,
    p.plotNo,
    p.layoutName,
    p.customerName || 'Unallocated',
    formatNumber(p.landAreaSqFt),
    p.areaCents,
    formatINR(p.marketValuation, true),
    p.allocationStatus,
    p.surveyNumber,
  ]);

  const kpiCards = [
    {
      id: 'all',
      label: pt('portal.land.kpi.total', 'Total Inventory'),
      value: plots.length,
      sub: stats.totalAcreageAcquired,
      icon: Map,
      accent: 'brand' as const,
      isActive: statusFilter === 'All',
      onClick: () => setStatusFilter('All'),
    },
    {
      id: 'Allocated',
      label: pt('portal.land.kpi.allocated', 'Allocated Plots'),
      value: stats.allocatedPlots,
      sub: 'Registered to members',
      icon: CheckCircle2,
      accent: 'teal' as const,
      isActive: statusFilter === 'Allocated',
      onClick: () => setStatusFilter((p) => (p === 'Allocated' ? 'All' : 'Allocated')),
    },
    {
      id: 'Available',
      label: pt('portal.land.kpi.available', 'Available Plots'),
      value: stats.availablePlots,
      sub: 'Ready for assignment',
      icon: MapPin,
      accent: 'blue' as const,
      isActive: statusFilter === 'Available',
      onClick: () => setStatusFilter((p) => (p === 'Available' ? 'All' : 'Available')),
    },
    {
      id: 'Reserved',
      label: pt('portal.land.kpi.reserved', 'Pending / Reserved'),
      value: stats.reservedPlots + stats.pendingPlots,
      sub: 'Verification queue',
      icon: Clock,
      accent: 'amber' as const,
      isActive: statusFilter === 'Reserved',
      onClick: () => setStatusFilter((p) => (p === 'Reserved' ? 'All' : 'Reserved')),
    },
  ];

  const columns: DataColumn<LandRecord>[] = [
    {
      key: 'plotNo',
      header: pt('portal.land.th.plotId', 'Plot No. & ID'),
      width: '150px',
      render: (p) => (
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-md bg-brand-50 border border-brand-200 font-mono font-bold text-[11px] text-brand-800">
            {p.plotNo}
          </span>
          <div className="font-mono text-[10.5px] font-medium text-slate-500 mt-1">{p.id}</div>
        </div>
      ),
    },
    {
      key: 'layoutName',
      header: pt('portal.land.th.layout', 'Layout Scheme & Survey'),
      render: (p) => (
        <div>
          <div className="font-bold text-slate-950 text-[13px]">{p.layoutName}</div>
          <div className="text-[11px] font-mono text-slate-600">{tx('Survey:')} {p.surveyNumber}</div>
        </div>
      ),
    },
    {
      key: 'customerName',
      header: pt('portal.land.th.member', 'Assigned Member'),
      render: (p) =>
        p.customerName ? (
          <div>
            <div className="font-bold text-slate-900">{p.customerName}</div>
            <div className="text-[11px] font-mono text-slate-500">{p.customerId}</div>
          </div>
        ) : (
          <span className="text-xs italic text-slate-400">{tx('Unallocated')}</span>
        ),
    },
    {
      key: 'landAreaSqFt',
      header: pt('portal.land.th.area', 'Area & Cents'),
      align: 'right',
      width: '130px',
      render: (p) => (
        <div className="text-right">
          <div className="font-bold text-slate-900">{formatNumber(p.landAreaSqFt)} {tx('Sq.Ft')}</div>
          <div className="text-[11px] text-slate-500">{p.areaCents} {tx('Cents')}</div>
        </div>
      ),
    },
    {
      key: 'marketValuation',
      header: pt('portal.land.th.valuation', 'Valuation'),
      align: 'right',
      width: '120px',
      render: (p) => <span className="font-extrabold text-brand-800">{formatINR(p.marketValuation, true)}</span>,
    },
    {
      key: 'allocationStatus',
      header: pt('portal.land.th.status', 'Status'),
      align: 'center',
      width: '130px',
      render: (p) => <StatusBadge status={p.allocationStatus} />,
    },
  ];

  if (viewMode === 'allocate') {
    return (
      <AllocateLandModal
        plot={allocatingPlot}
        customers={customers}
        onClose={() => {
          setAllocatingPlot(null);
          setViewMode('list');
        }}
        onAllocate={handleAllocate}
      />
    );
  }

  if (viewMode === 'report') {
    return (
      <FullScreenReportPreview
        title={tx('Land Bank & Plot Inventory Report')}
        reportCode={`RPT-LND-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        filtersSummary={`Status: ${statusFilter}`}
        kpis={kpiCards.map((k) => ({ label: k.label, value: k.value, accentClass: k.accent }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="land_inventory"
        onBack={() => setViewMode('list')}
      />
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<Map className="w-5 h-5" />}
        title={pt('portal.land.title', 'Land & Real-Estate Layout Management')}
        subtitle={pt('portal.land.subtitle', 'Manage DTCP land banks, survey records & membership plot allocations.')}
        searchOpen={showSearchBar}
        onToggleSearch={() => setShowSearchBar((p) => !p)}
        onPdfReport={() => setViewMode('report')}
        onExcelExport={() => {
          exportRowsToExcel(reportHeaders, reportRows, 'land_inventory');
          toast.success(`Exported ${reportRows.length} plot record(s) to Excel CSV`);
        }}
        onPrintReport={() =>
          printCorporateReport({
            title: tx('Land Bank & Plot Inventory'),
            filtersSummary: `Status=${statusFilter}`,
            kpis: kpiCards.map((k) => ({ label: k.label, value: k.value })),
            headers: reportHeaders,
            rows: reportRows,
          })
        }
      />

      <KpiGrid items={kpiCards} />

      <FilterBar
        open={showSearchBar}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={pt('portal.land.search', 'Search layout, plot number, survey number, or assigned member...')}
        onClear={() => {
          setSearch('');
          setStatusFilter('All');
          setSelectedIds([]);
        }}
        hasActiveFilters={Boolean(search || statusFilter !== 'All')}
      >
        <FilterSelect
          label={pt('portal.common.status', 'Status')}
          value={statusFilter}
          onChange={setStatusFilter}
          allLabel={tx('All Statuses')}
          options={[
            { value: 'Allocated', label: tx('Allocated') },
            { value: 'Reserved', label: tx('Reserved') },
            { value: 'Available', label: tx('Available') },
            { value: 'Pending Allocation', label: tx('Pending Allocation') },
          ]}
        />
      </FilterBar>

      <BulkActionBar count={selectedIds.length} onClear={() => setSelectedIds([])} />

      <DataTable<LandRecord>
        columns={columns}
        rows={paginated}
        rowKey={(p) => p.id}
        selectable
        selectedKeys={selectedIds}
        onSelectionChange={setSelectedIds}
        loading={loading}
        emptyTitle="No matching plots found"
        actions={(p) => (
          <RowActions
            onApprove={
              p.allocationStatus === 'Available' || p.allocationStatus === 'Pending Allocation'
                ? () => {
                    setAllocatingPlot(p);
                    setViewMode('allocate');
                  }
                : undefined
            }
          />
        )}
        footer={
          <Pagination
            currentPage={safePage}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        }
      />
    </PageShell>
  );
};
