import React, { useState, useEffect } from 'react';
import { BinaryTeamTree } from '../../components/tree/BinaryTeamTree';
import { teamService } from '../../services/teamService';
import { customerService } from '../../services/customerService';
import { useAuth } from '../../context/AuthContext';
import { TeamMemberNode, Customer } from '../../types';
import {
  ModuleBanner,
  KpiGrid,
  KpiItem,
  LoadingState,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '../../components/enterprise';
import { GitFork, Users, UserPlus, CheckCircle2 } from 'lucide-react';

export const CustomerTeamPage: React.FC = () => {
  const { user } = useAuth();
  const [treeNode, setTreeNode] = useState<TeamMemberNode | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [reportMode, setReportMode] = useState(false);

  useEffect(() => {
    const loadTeam = async () => {
      setLoading(true);
      const list = await customerService.getAllCustomers();
      let matched = list.find((c) => c.id === user?.customerId);
      if (!matched && user?.email) {
        matched = list.find((c) => c.email.toLowerCase() === user.email.toLowerCase());
      }
      if (!matched) matched = list.find((c) => c.id === 'SRC-MEM-1004') || list[0];
      setCustomer(matched);

      if (matched) {
        const found = await teamService.searchMemberTree(matched.id);
        setTreeNode(found);
      }
      setLoading(false);
    };

    loadTeam();
  }, [user]);

  if (loading || !treeNode) {
    return <LoadingState />;
  }

  const leftCount = customer?.leftLegMembers || 0;
  const rightCount = customer?.rightLegMembers || 0;
  const pairsMatched = Math.min(leftCount, rightCount);

  const kpiItems: KpiItem[] = [
    {
      id: 'left',
      label: 'Left Leg Members (1)',
      value: `${leftCount} Members`,
      sub: 'Primary left branch',
      icon: UserPlus,
      borderL: 'border-l-brand-800',
      iconWrap: 'bg-emerald-50 text-brand-800',
    },
    {
      id: 'right',
      label: 'Right Leg Members (2)',
      value: `${rightCount} Members`,
      sub: 'Secondary right branch',
      icon: Users,
      borderL: 'border-l-emerald-600',
      iconWrap: 'bg-emerald-50 text-emerald-700',
    },
    {
      id: 'pairs',
      label: 'Binary Matching Pairs',
      value: `${pairsMatched} Pairs`,
      sub: 'Balanced leg pairs',
      icon: CheckCircle2,
      borderL: 'border-l-brand-500',
      iconWrap: 'bg-emerald-50 text-emerald-600',
    },
  ];

  const reportHeaders = ['Summary Metric', 'Member Value'];
  const reportRows: Array<Array<string | number>> = [
    ['Root Member', `${customer?.name || treeNode.name} (${customer?.id || treeNode.id})`],
    ['Left Leg Members', leftCount],
    ['Right Leg Members', rightCount],
    ['Matched Pairs', pairsMatched],
  ];

  const handlePrint = () => {
    printCorporateReport({
      title: `My Binary Referral Network — ${customer?.name || treeNode.name}`,
      subtitle: 'Personal 1:2 Referral Matrix Summary',
      headers: reportHeaders,
      rows: reportRows,
    });
  };

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title="Personal Binary Referral Tree Summary"
        subtitle={`Member Focus: ${customer?.name || treeNode.name} (${customer?.id || treeNode.id})`}
        reportCode={`MEM-TEAM-${customer?.id || treeNode.id}`}
        kpis={kpiItems.map((k) => ({ label: k.label, value: k.value }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="SriRamCity_My_Binary_Team"
        onBack={() => setReportMode(false)}
      />
    );
  }

  return (
    <div className="space-y-6 page-transition">
      <ModuleBanner
        icon={<GitFork className="w-6 h-6" />}
        title="My Binary Referral Network (1:2 Matrix)"
        subtitle="Inspect your personal left/right downline positions and explore member placement hierarchy."
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => exportRowsToExcel(reportHeaders, reportRows, 'SriRamCity_My_Binary_Team')}
        onPrintReport={handlePrint}
      />

      <KpiGrid items={kpiItems} />

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h3 className="text-sm font-bold text-slate-900">My Referral Hierarchy</h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Personal network tree centered on your member position ({treeNode.id})
          </p>
        </div>
        <BinaryTeamTree rootNode={treeNode} />
      </div>
    </div>
  );
};
