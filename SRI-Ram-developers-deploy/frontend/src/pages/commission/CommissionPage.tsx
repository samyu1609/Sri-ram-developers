import React, { useEffect, useState, useMemo } from 'react';
import {
  Coins,
  ShieldAlert,
  Clock,
  CheckCircle2,
  Landmark,
  Wallet,
  Lock,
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
  FormHeader,
  FormSection,
  Button,
  usePt,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '@/components/enterprise';
import { commissionService } from '@/services/commissionService';
import { CommissionRecord, CommissionStatus } from '@/types';
import { formatDate, formatINR } from '@/utils/formatters';
import { ReferralCommissionPreview } from '@/components/commission/ReferralCommissionPreview';
import { FullNetworkCommissionPreview } from '@/components/commission/FullNetworkCommissionPreview';
import {
  REFERRAL_LEVEL_LIMIT,
  calculateFullNetworkCommission,
} from '@/services/referralCommission';
import { useToast } from '@/context/ToastContext';

export const CommissionPage: React.FC = () => {
  const { pt } = usePt();
  const toast = useToast();
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [allCommissions, setAllCommissions] = useState<CommissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'All' | CommissionStatus>('All');
  const [monthFilter, setMonthFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inspectRecord, setInspectRecord] = useState<CommissionRecord | null>(null);
  const [reportMode, setReportMode] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadData = async () => {
    setLoading(true);
    const [list, all] = await Promise.all([
      commissionService.getAllCommissions({
        status: statusFilter,
        search: searchQuery,
      }),
      commissionService.getAllCommissions(),
    ]);
    setCommissions(list);
    setAllCommissions(all);
    setSelectedIds([]);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, searchQuery, monthFilter]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, searchQuery, monthFilter, pageSize]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    allCommissions.forEach((c) => {
      if (c.date) set.add(c.date.slice(0, 7));
    });
    return Array.from(set).sort().reverse();
  }, [allCommissions]);

  const fullProjection = calculateFullNetworkCommission(REFERRAL_LEVEL_LIMIT);

  const ledgerGrossTotal = commissions.reduce((sum, item) => sum + item.amount, 0);
  const ledgerTdsTotal = commissions.reduce((sum, item) => sum + item.tdsDeduction, 0);
  const ledgerNetTotal = commissions.reduce((sum, item) => sum + item.netPayable, 0);
  const paidCount = commissions.filter((item) => item.status === 'Paid').length;
  const pendingCount = commissions.filter(
    (item) => item.status === 'Pending' || item.status === 'Approved'
  ).length;

  const totalPages = Math.max(1, Math.ceil(commissions.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = commissions.slice((safePage - 1) * pageSize, safePage * pageSize);

  const selectedList = selectedIds.length > 0
    ? commissions.filter((c) => selectedIds.includes(c.id))
    : commissions;

  const reportHeaders = [
    'Commission ID',
    'Member ID',
    'Member Name',
    'Commission Type',
    'Date',
    'Gross Amount (INR)',
    'TDS Deduction (INR)',
    'Net Payable (INR)',
    'Status',
    'Reference / UTR',
  ];

  const reportRows: Array<Array<string | number>> = selectedList.map((c) => [
    c.id,
    c.customerId,
    c.customerName,
    c.type || 'Referral Bonus',
    formatDate(c.date),
    c.amount,
    c.tdsDeduction,
    c.netPayable,
    c.status,
    c.paymentRef || 'Pending Review',
  ]);

  const kpiItems = [
    {
      id: 'records',
      label: pt('portal.commission.kpi.entries', 'Sample Ledger Entries'),
      value: commissions.length,
      sub: `${paidCount} settled · ${pendingCount} awaiting`,
      icon: Coins,
      accent: 'brand' as const,
      isActive: statusFilter === 'All',
      onClick: () => setStatusFilter('All'),
    },
    {
      id: 'net',
      label: pt('portal.commission.kpi.net', 'Sample Net Total'),
      value: formatINR(ledgerNetTotal),
      sub: `Gross ${formatINR(ledgerGrossTotal)}`,
      icon: Wallet,
      accent: 'teal' as const,
    },
    {
      id: 'pending',
      label: pt('portal.commission.kpi.pending', 'Pending / Approved'),
      value: pendingCount,
      sub: 'Payouts paused (legal review)',
      icon: Clock,
      accent: 'amber' as const,
      isActive: statusFilter === 'Pending',
      onClick: () => setStatusFilter(statusFilter === 'Pending' ? 'All' : 'Pending'),
    },
    {
      id: 'paid',
      label: pt('portal.commission.kpi.paid', 'Settled Records'),
      value: paidCount,
      sub: 'Verified UTR entries',
      icon: CheckCircle2,
      accent: 'slate' as const,
      isActive: statusFilter === 'Paid',
      onClick: () => setStatusFilter(statusFilter === 'Paid' ? 'All' : 'Paid'),
    },
    {
      id: 'landReserve',
      label: pt('portal.commission.kpi.landPool', 'Model 35% Land Pool'),
      value: formatINR(fullProjection.landReserve),
      sub: 'Full 7-level illustrative matrix',
      icon: Landmark,
      accent: 'blue' as const,
    },
  ];

  const columns: DataColumn<CommissionRecord>[] = [
    {
      key: 'id',
      header: pt('portal.commission.th.idDate', 'Commission ID & Date'),
      width: '160px',
      render: (c) => (
        <div>
          <span className="inline-block px-2 py-0.5 rounded bg-brand-50 border border-brand-200 font-mono font-bold text-[11px] text-brand-800">
            {c.id}
          </span>
          <div className="text-[10.5px] font-mono text-slate-500 mt-0.5">{formatDate(c.date)}</div>
        </div>
      ),
    },
    {
      key: 'customerName',
      header: pt('portal.commission.th.member', 'Member & ID'),
      render: (c) => (
        <div>
          <div className="font-bold text-slate-900 text-[13px]">{c.customerName}</div>
          <div className="text-[11px] font-mono text-slate-500">{c.customerId}</div>
        </div>
      ),
    },
    {
      key: 'type',
      header: pt('portal.commission.th.type', 'Commission Type'),
      render: (c) => <span className="font-medium text-slate-700">{c.type || 'Referral Bonus'}</span>,
    },
    {
      key: 'amount',
      header: pt('portal.commission.th.gross', 'Gross'),
      align: 'right',
      width: '110px',
      render: (c) => <span className="font-semibold text-slate-800">{formatINR(c.amount)}</span>,
    },
    {
      key: 'tdsDeduction',
      header: pt('portal.commission.th.tds', 'TDS'),
      align: 'right',
      width: '100px',
      render: (c) => <span className="font-semibold text-rose-700">{formatINR(c.tdsDeduction)}</span>,
    },
    {
      key: 'netPayable',
      header: pt('portal.commission.th.net', 'Net Payable'),
      align: 'right',
      width: '120px',
      render: (c) => <span className="font-extrabold text-brand-800">{formatINR(c.netPayable)}</span>,
    },
    {
      key: 'status',
      header: pt('portal.commission.th.status', 'Status'),
      align: 'center',
      width: '120px',
      render: (c) => <StatusBadge status={c.status} />,
    },
  ];

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title="Commission & Referral Compensation Statement"
        subtitle="Sample Ledger Entries & Legal Review Hold Register — Sri Ram City Home Developers"
        reportCode={`COM-LED-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        filtersSummary={`Status: ${statusFilter} | Exported Entries: ${selectedList.length} | Automated payouts disabled`}
        kpis={kpiItems.map((k) => ({ label: k.label, value: k.value }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="SriRamCity_Commission_Ledger"
        onBack={() => setReportMode(false)}
      />
    );
  }

  if (inspectRecord) {
    return (
      <PageShell>
        <FormHeader
          icon={<Coins />}
          title={`Commission Ledger Voucher — ${inspectRecord.id}`}
          subtitle={`Member: ${inspectRecord.customerName} (${inspectRecord.customerId})`}
          refNo={inspectRecord.id}
          onBack={() => setInspectRecord(null)}
          actions={<StatusBadge status={inspectRecord.status} />}
        />

        <FormSection title="Voucher Summary" icon={<Coins />} columns={4}>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold uppercase text-slate-500">Commission Type</div>
            <div className="text-sm font-bold text-slate-900 mt-1">{inspectRecord.type || 'Referral Bonus'}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold uppercase text-slate-500">Gross Entitlement</div>
            <div className="text-base font-extrabold text-slate-900 mt-1">{formatINR(inspectRecord.amount)}</div>
          </div>
          <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200">
            <div className="text-[11px] font-bold uppercase text-rose-700">Statutory TDS</div>
            <div className="text-base font-extrabold text-rose-800 mt-1">- {formatINR(inspectRecord.tdsDeduction)}</div>
          </div>
          <div className="p-3 rounded-xl bg-brand-50 border border-brand-200">
            <div className="text-[11px] font-bold uppercase text-brand-800">Sample Net Payable</div>
            <div className="text-base font-extrabold text-brand-800 mt-1">{formatINR(inspectRecord.netPayable)}</div>
          </div>
        </FormSection>

        <FormSection title="Settlement & Compliance" icon={<ShieldAlert />} columns={3}>
          <div>
            <span className="text-slate-500 font-bold uppercase text-[10px] block">Record Date</span>
            <span className="font-semibold text-slate-900 mt-0.5 block">{formatDate(inspectRecord.date)}</span>
          </div>
          <div>
            <span className="text-slate-500 font-bold uppercase text-[10px] block">Payment Ref / UTR</span>
            <span className="font-mono font-bold text-brand-800 mt-0.5 block">
              {inspectRecord.paymentRef || 'Pending Settlement Release'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 font-bold uppercase text-[10px] block">Team Leg / Tier</span>
            <span className="font-semibold text-slate-900 mt-0.5 block">{inspectRecord.teamLeg || inspectRecord.level}</span>
          </div>
          <div className="md:col-span-3 flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <Button variant="outline" onClick={() => setInspectRecord(null)}>
              Back to Ledger
            </Button>
            <Button
              variant="outline"
              disabled
              leftIcon={<Lock className="w-3.5 h-3.5" />}
              title="Membership-fee-based payouts are disabled pending legal review"
            >
              Release Payout (Locked Pending Review)
            </Button>
          </div>
        </FormSection>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<Coins className="w-5 h-5" />}
        title={pt('portal.commission.title', 'Commission & Referral Compensation')}
        subtitle={pt('portal.commission.subtitle', 'Sample referral ledger entries paired with full 7-level compensation and 35% land split calculators.')}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((prev) => !prev)}
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => {
          exportRowsToExcel(reportHeaders, reportRows, 'SriRamCity_Commission_Ledger');
          toast.success(`Exported ${reportRows.length} commission record(s)`);
        }}
        onPrintReport={() =>
          printCorporateReport({
            title: 'Commission & Referral Earnings Ledger',
            subtitle: 'Sample member commission statement & 35% land split model',
            filtersSummary: `Status Filter: ${statusFilter} | Records: ${selectedList.length}`,
            kpis: kpiItems.map((k) => ({ label: k.label, value: k.value })),
            headers: reportHeaders,
            rows: reportRows,
          })
        }
        extraActions={
          <Button
            variant="secondary"
            size="sm"
            disabled
            leftIcon={<Lock className="w-3.5 h-3.5" />}
            title="Membership-fee-based payouts are disabled pending legal review"
          >
            Payouts Locked
          </Button>
        }
      />

      <KpiGrid items={kpiItems} />

      <div
        role="note"
        className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-3 text-xs text-amber-950"
      >
        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Legal Compliance Notice:</span> Membership-fee-based payouts are disabled pending legal review of the compensation model. Ledger entries below are sample reference records only; illustrative calculators reflect theoretical matrix rules.
        </div>
      </div>

      <FilterBar
        open={searchOpen}
        search={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={pt('portal.commission.search', 'Search commission ID, Member ID, or Member Name...')}
        onClear={() => {
          setSearchQuery('');
          setStatusFilter('All');
          setMonthFilter('All');
          setSelectedIds([]);
        }}
        hasActiveFilters={Boolean(searchQuery || statusFilter !== 'All' || monthFilter !== 'All')}
      >
        <FilterSelect
          label={pt('portal.common.month', 'Month')}
          value={monthFilter}
          onChange={setMonthFilter}
          allLabel="All Months"
          options={availableMonths.map((m) => ({ value: m, label: m }))}
        />
        <FilterSelect
          label={pt('portal.common.status', 'Status')}
          value={statusFilter}
          onChange={(v) => setStatusFilter(v as any)}
          allLabel="All Statuses"
          options={[
            { value: 'Pending', label: 'Pending' },
            { value: 'Approved', label: 'Approved' },
            { value: 'Paid', label: 'Paid' },
          ]}
        />
      </FilterBar>

      <BulkActionBar count={selectedIds.length} onClear={() => setSelectedIds([])} />

      <DataTable<CommissionRecord>
        columns={columns}
        rows={paginated}
        rowKey={(c) => c.id}
        selectable
        selectedKeys={selectedIds}
        onSelectionChange={setSelectedIds}
        loading={loading}
        emptyTitle="No commission ledger entries found"
        totals={{
          label: 'Filtered Totals',
          cells: {
            amount: formatINR(ledgerGrossTotal),
            tdsDeduction: formatINR(ledgerTdsTotal),
            netPayable: formatINR(ledgerNetTotal),
          },
        }}
        actions={(c) => <RowActions onView={() => setInspectRecord(c)} />}
        footer={
          <Pagination
            currentPage={safePage}
            totalItems={commissions.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        }
      />

      <FullNetworkCommissionPreview />
      <ReferralCommissionPreview referralLevels={REFERRAL_LEVEL_LIMIT} />
    </PageShell>
  );
};
