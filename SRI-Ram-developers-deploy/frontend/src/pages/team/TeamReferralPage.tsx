import React, { useState, useEffect } from 'react';
import {
  GitFork,
  RefreshCw,
  Layers,
  Users,
  UserCheck,
  TrendingUp,
} from 'lucide-react';
import {
  PageShell,
  ModuleBanner,
  KpiGrid,
  FilterBar,
  Button,
  LoadingState,
  usePt,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '@/components/enterprise';
import { BinaryTeamTree } from '@/components/tree/BinaryTeamTree';
import { ReferralCommissionPreview } from '@/components/commission/ReferralCommissionPreview';
import { MAX_BINARY_LEVEL, teamService } from '@/services/teamService';
import { TeamMemberNode } from '@/types';
import { useToast } from '@/context/ToastContext';

export const TeamReferralPage: React.FC = () => {
  const { pt } = usePt();
  const toast = useToast();
  const [treeRoot, setTreeRoot] = useState<TeamMemberNode | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<TeamMemberNode | null>(null);
  const [searchOpen, setSearchOpen] = useState(true);
  const [reportMode, setReportMode] = useState(false);

  const loadRoot = async () => {
    setLoading(true);
    const data = await teamService.getRootTree();
    setTreeRoot(data);
    setSelectedNode(data);
    setSearchQuery('');
    setLoading(false);
  };

  useEffect(() => {
    loadRoot();
  }, []);

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      await loadRoot();
      return;
    }
    setLoading(true);
    const found = await teamService.searchMemberTree(searchQuery);
    if (found) {
      setTreeRoot(found);
      setSelectedNode(found);
    } else {
      toast.error('No member found matching that Member ID or Name');
    }
    setLoading(false);
  };

  const progressionStages = teamService.getTeamProgressionStages();
  const rootBinaryLevel = treeRoot?.binaryLevel ?? 1;
  const remainingLevels = Math.max(0, MAX_BINARY_LEVEL - (rootBinaryLevel - 1));
  const totalPositions = progressionStages.reduce((s, x) => s + x.membersExpected, 0);
  const totalOccupied = progressionStages.reduce((s, x) => s + x.membersCurrent, 0);
  const overallFill = totalPositions ? ((totalOccupied / totalPositions) * 100).toFixed(1) : '0.0';

  const reportHeaders = [
    'Level Tier',
    'Expected Positions',
    'Joined Members',
    'Vacant Positions',
    'Occupancy Fill (%)',
  ];
  const reportRows: Array<Array<string | number>> = progressionStages.map((s) => [
    s.label,
    s.membersExpected,
    s.membersCurrent,
    Math.max(0, s.membersExpected - s.membersCurrent),
    `${s.fillRate}%`,
  ]);

  const kpiItems = [
    {
      id: 'levels',
      label: pt('portal.team.kpi.depth', 'Matrix Depth'),
      value: `${MAX_BINARY_LEVEL} Levels`,
      sub: '1:2 Symmetric tree',
      icon: Layers,
      accent: 'brand' as const,
    },
    {
      id: 'capacity',
      label: pt('portal.team.kpi.capacity', 'Max Downline Capacity'),
      value: totalPositions,
      sub: 'Root member excluded',
      icon: Users,
      accent: 'amber' as const,
    },
    {
      id: 'occupied',
      label: pt('portal.team.kpi.occupied', 'Active Joined Slots'),
      value: totalOccupied,
      sub: 'Across all 7 tiers',
      icon: UserCheck,
      accent: 'teal' as const,
    },
    {
      id: 'fill',
      label: pt('portal.team.kpi.fill', 'Overall Network Fill'),
      value: `${overallFill}%`,
      sub: `Root focus: ${treeRoot?.id || 'Root'}`,
      icon: TrendingUp,
      accent: 'slate' as const,
    },
  ];

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title="Binary Referral Network & Occupancy Master Report"
        subtitle="Sri Ram City 1:2 Symmetric Referral Tree & 7-Level Capacity Statement"
        reportCode={`REF-TEAM-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        filtersSummary={`Active Focus: ${treeRoot?.name || 'Company Root'} (${treeRoot?.id || 'ROOT'})`}
        kpis={kpiItems.map((k) => ({ label: k.label, value: k.value }))}
        headers={reportHeaders}
        rows={reportRows}
        excelPrefix="SriRamCity_Binary_Team_Report"
        onBack={() => setReportMode(false)}
      />
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<GitFork className="w-5 h-5" />}
        title={pt('portal.team.title', 'Binary Referral Team Master')}
        subtitle={pt('portal.team.subtitle', 'Root member plus seven referral levels in a symmetric 1:2 matrix with live branch lookup.')}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((prev) => !prev)}
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => {
          exportRowsToExcel(reportHeaders, reportRows, 'SriRamCity_Binary_Team');
          toast.success('Exported team occupancy data');
        }}
        onPrintReport={() =>
          printCorporateReport({
            title: 'Binary Referral Matrix & Level Occupancy Report',
            subtitle: 'Root + Seven symmetric referral levels (2 -> 128 slots)',
            filtersSummary: `Tree Focus: ${treeRoot?.name || 'Root'} (${treeRoot?.id || 'ROOT'})`,
            kpis: kpiItems.map((k) => ({ label: k.label, value: k.value })),
            headers: reportHeaders,
            rows: reportRows,
          })
        }
        primaryAction={{
          label: pt('portal.team.resetRoot', 'Reset to Company Root'),
          icon: <RefreshCw className="w-4 h-4" />,
          onClick: loadRoot,
        }}
      />

      <KpiGrid items={kpiItems} />

      <FilterBar
        open={searchOpen}
        search={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search Member ID or Name to inspect personal branch (e.g. SRC-MEM-1002)..."
        onClear={loadRoot}
        hasActiveFilters={Boolean(searchQuery)}
      >
        <Button variant="primary" size="sm" onClick={handleSearch}>
          Inspect Branch
        </Button>
      </FilterBar>

      <div className="portal-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Seven-Level Matrix Occupancy Overview</h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Symmetric downline capacity from Level 1 (2 slots) to Level 7 (128 slots)
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800 uppercase tracking-wide">
            254 Total Downline Positions
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {progressionStages.map((stage) => (
            <div
              key={stage.stage}
              className="p-3 rounded-xl bg-gradient-to-b from-slate-50 to-white border border-slate-200 text-center"
            >
              <div className="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                {stage.label}
              </div>
              <div className="text-xl font-extrabold text-brand-800 font-display">
                {stage.membersExpected}
              </div>
              <div className="text-[10px] text-slate-500 mb-2">Expected Slots</div>

              <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-brand-800 to-brand-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${stage.fillRate}%` }}
                />
              </div>

              <div className="text-[11px] font-bold text-slate-800 mt-1.5">
                {stage.membersCurrent} / {stage.membersExpected} ({stage.fillRate}%)
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="portal-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-200">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Interactive Binary Referral Matrix Tree</h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Click any member node to focus metrics, use + / - zoom controls to inspect deep tiers.
            </p>
          </div>
          {selectedNode && (
            <span className="px-3 py-1 rounded-lg bg-brand-50 border border-brand-800/20 text-xs font-bold text-brand-800">
              Selected: {selectedNode.name} ({selectedNode.id})
            </span>
          )}
        </div>

        {loading || !treeRoot ? (
          <LoadingState />
        ) : (
          <BinaryTeamTree rootNode={treeRoot} onSelectMember={setSelectedNode} />
        )}
      </div>

      <ReferralCommissionPreview referralLevels={remainingLevels} memberName={treeRoot?.name} />
    </PageShell>
  );
};
