import React, { useState, useEffect } from 'react';
import { DollarSign, ShieldAlert, Wallet, Percent } from 'lucide-react';
import {
  PageShell,
  ModuleBanner,
  KpiGrid,
  DataTable,
  DataColumn,
  Pagination,
  StatusBadge,
  usePt,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '@/components/enterprise';
import { formatINR, formatDate } from '@/utils/formatters';
import { useAuth } from '@/context/AuthContext';
import { commissionService } from '@/services/commissionService';
import { customerService } from '@/services/customerService';
import { ReferralCommissionPreview } from '@/components/commission/ReferralCommissionPreview';
import { MAX_BINARY_LEVEL, teamService } from '@/services/teamService';
import { CommissionRecord, Customer } from '@/types';
import { useToast } from '@/context/ToastContext';

export const CustomerCommissionPage: React.FC = () => {
  const { pt } = usePt();
  const toast = useToast();
  const { user } = useAuth();
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [remainingReferralLevels, setRemainingReferralLevels] = useState(MAX_BINARY_LEVEL);
  const [reportMode, setReportMode] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setLoading(true);
    customerService.getAllCustomers().then((list) => {
      let matched = list.find((c) => c.id === user?.customerId);
      if (!matched && user?.email) {
        matched = list.find((c) => c.email.toLowerCase() === user.email.toLowerCase());
      }
      if (!matched) matched = list.find((c) => c.id === 'SRC-MEM-1004') || list[0];
      setCustomer(matched);

      if (matched) {
        teamService.getMemberBinaryLevel(matched.id).then((binaryLevel) => {
          if (binaryLevel === null) {
            setRemainingReferralLevels(0);
            return;
          }
          const usedLevels = Math.max(0, binaryLevel - 1);
          setRemainingReferralLevels(Math.max(0, MAX_BINARY_LEVEL - usedLevels));
        });
        commissionService.getAllCommissions().then((comms) => {
          setCommissions(comms.filter((c) => c.customerId === matched!.id));
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });
  }, [user]);

  const totalGross = commissions.reduce((sum, c) => sum + c.amount, 0);
  const totalTds = commissions.reduce((sum, c) => sum + c.tdsDeduction, 0);
  const totalNet = commissions.reduce((sum, c) => sum + c.netPayable, 0);

  const totalPages = Math.max(1, Math.ceil(commissions.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = commissions.slice((safePage - 1) * pageSize, safePage * pageSize);

  const kpiItems = [
    {
      id: 'gross',
      label: pt('portal.customer.commission.kpi.gross', 'Sample Gross Commission'),
      value: formatINR(totalGross),
      sub: 'Illustrative sample ledger',
      icon: DollarSign,
      accent: 'slate' as const,
    },
    {
      id: 'tds',
      label: pt('portal.customer.commission.kpi.tds', 'Sample Tax Withholding'),
      value: formatINR(totalTds),
      sub: 'Statutory TDS estimate',
      icon: Percent,
      accent: 'rose' as const,
    },
    {
      id: 'net',
      label: pt('portal.customer.commission.kpi.net', 'Sample Net Payable'),
      value: formatINR(totalNet),
      sub: 'Payouts paused (legal review)',
      icon: Wallet,
      accent: 'brand' as const,
    },
  ];

  const reportHeaders = ['Commission ID', 'Type', 'Date', 'Gross (INR)', 'TDS (INR)', 'Net Payable (INR)', 'Status'];
  const reportRows: Array<Array<string | number>> = commissions.map((c) => [
    c.id,
    c.type || 'Referral Bonus',
    formatDate(c.date),
    c.amount,
    c.tdsDeduction,
    c.netPayable,
    c.status,
  ]);

  const columns: DataColumn<CommissionRecord>[] = [
    {
      key: 'id',
      header: 'Commission ID',
      width: '140px',
      render: (c) => (
        <span className="inline-block px-2 py-0.5 rounded bg-brand-50 border border-brand-200 font-mono font-bold text-[11px] text-brand-800">
          {c.id}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (c) => <span className="font-bold text-slate-900">{c.type || 'Referral Bonus'}</span>,
    },
    {
      key: 'date',
      header: 'Date',
      width: '120px',
      render: (c) => <span className="font-mono text-xs text-slate-600">{formatDate(c.date)}</span>,
    },
    {
      key: 'amount',
      header: 'Gross',
      align: 'right',
      width: '110px',
      render: (c) => <span className="font-semibold text-slate-800">{formatINR(c.amount)}</span>,
    },
    {
      key: 'tdsDeduction',
      header: 'TDS',
      align: 'right',
      width: '100px',
      render: (c) => <span className="font-semibold text-rose-700">{formatINR(c.tdsDeduction)}</span>,
    },
    {
      key: 'netPayable',
      header: 'Net Payable',
      align: 'right',
      width: '120px',
      render: (c) => <span className="font-extrabold text-brand-800">{formatINR(c.netPayable)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      width: '120px',
      render: (c) => <StatusBadge status={c.status} />,
    },
  ];

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title="My Commission & Referral Earnings Statement"
        subtitle={`${customer?.name || 'Member'} (${customer?.id || ''})`}
        reportCode={`MY-COM-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        kpis={kpiItems.map((k) => ({ label: k.label, value: k.value }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="My_Commissions"
        onBack={() => setReportMode(false)}
      />
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<DollarSign className="w-5 h-5" />}
        title={pt('portal.customer.commission.title', 'My Commission & Earnings')}
        subtitle={pt('portal.customer.commission.subtitle', 'Sample referral earnings statement and remaining level matrix projection.')}
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => {
          exportRowsToExcel(reportHeaders, reportRows, 'My_Commissions');
          toast.success('Exported your commission ledger');
        }}
        onPrintReport={() =>
          printCorporateReport({
            title: 'My Commission & Earnings Statement',
            kpis: kpiItems.map((k) => ({ label: k.label, value: k.value })),
            headers: reportHeaders,
            rows: reportRows,
          })
        }
      />

      <KpiGrid items={kpiItems} />

      <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-3 text-xs text-amber-950">
        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Legal Compliance Notice:</span> Automated membership-fee payouts remain paused pending legal review. Entries shown below are sample reference records.
        </div>
      </div>

      <DataTable<CommissionRecord>
        columns={columns}
        rows={paginated}
        rowKey={(c) => c.id}
        loading={loading}
        emptyTitle="No commission records found"
        totals={{
          label: 'Total',
          cells: {
            amount: formatINR(totalGross),
            tdsDeduction: formatINR(totalTds),
            netPayable: formatINR(totalNet),
          },
        }}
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

      <ReferralCommissionPreview referralLevels={remainingReferralLevels} memberName={customer?.name} />
    </PageShell>
  );
};
