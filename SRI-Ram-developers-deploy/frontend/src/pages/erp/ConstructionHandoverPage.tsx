import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Hammer,
  HardHat,
  KeyRound,
  Plus,
  Wrench,
} from 'lucide-react';
import {
  Button,
  Field,
  FieldInput,
  FieldSelect,
  FieldTextarea,
  KpiGrid,
  KpiItem,
  LoadingState,
  Modal,
  ModuleBanner,
  PageShell,
  StatusBadge,
} from '@/components/portal';
import { constructionApi, customersApi, landApi } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import { formatINR } from '@/utils/formatters';

const WORKFLOW_STAGES = [
  'REQUESTED',
  'VERIFIED',
  'INSPECTED',
  'ESTIMATED',
  'ESTIMATE_APPROVED',
  'AGREEMENT_SIGNED',
  'IN_PROGRESS',
  'QUALITY_VERIFIED',
  'COMPLETED',
  'HANDED_OVER',
] as const;

export const ConstructionHandoverPage: React.FC = () => {
  const toast = useToast();
  const [projects, setProjects] = useState<any[]>([]);
  const [buyers, setBuyers] = useState<any[]>([]);
  const [plots, setPlots] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // Create request form
  const [buyerId, setBuyerId] = useState('');
  const [plotId, setPlotId] = useState('');
  const [requirements, setRequirements] = useState('');
  const [docUrl, setDocUrl] = useState('');

  // Stage update form
  const [nextStage, setNextStage] = useState('VERIFIED');
  const [findings, setFindings] = useState('');
  const [estimateAmt, setEstimateAmt] = useState('');
  const [approvedAmt, setApprovedAmt] = useState('');
  const [agreementNo, setAgreementNo] = useState('');
  const [certNo, setCertNo] = useState('');
  const [handoverBy, setHandoverBy] = useState('');

  // Milestone & Expense quick-add
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [expenseDesc, setExpenseDesc] = useState('');
  const [expenseType, setExpenseType] = useState<'MATERIAL' | 'LABOUR'>('MATERIAL');
  const [expenseCost, setExpenseCost] = useState('');
  const [progressSummary, setProgressSummary] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [projRes, buyerRes, plotRes] = await Promise.all([
        constructionApi.listProjects(100),
        customersApi.listCustomers({ limit: 100 }),
        landApi.getLands({ limit: 100 }),
      ]);
      setProjects(projRes.data || []);
      setBuyers(buyerRes.data || []);
      setPlots(plotRes.data || []);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load construction projects');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerId || !plotId || requirements.trim().length < 5) {
      toast.error('Please select a member, plot, and enter construction requirements (min 5 chars).');
      return;
    }
    try {
      await constructionApi.createRequest({
        buyer_id: buyerId,
        plot_id: plotId,
        requirements: requirements.trim(),
        supporting_doc_url: docUrl.trim() || undefined,
      });
      toast.success('Construction request created');
      setCreateOpen(false);
      setBuyerId('');
      setPlotId('');
      setRequirements('');
      setDocUrl('');
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Could not create construction request');
    }
  };

  const handleStageUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      const payload: Record<string, any> = { status: nextStage };
      if (findings) payload.inspection_findings = findings;
      if (estimateAmt) payload.estimate_amount = Number(estimateAmt);
      if (approvedAmt) payload.approved_amount = Number(approvedAmt);
      if (agreementNo) payload.agreement_number = agreementNo;
      if (certNo) payload.completion_certificate_no = certNo;
      if (handoverBy) payload.handover_acknowledged_by = handoverBy;
      const res = await constructionApi.updateStage(selected.id, payload);
      setSelected(res.data);
      toast.success(`Stage updated to ${nextStage}`);
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Stage update failed');
    }
  };

  const handleAddMilestone = async () => {
    if (!selected || !milestoneTitle.trim()) return;
    try {
      await constructionApi.addMilestone(selected.id, {
        sequence_no: (selected.milestones?.length || 0) + 1,
        title: milestoneTitle.trim(),
      });
      setMilestoneTitle('');
      toast.success('Milestone added');
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add milestone');
    }
  };

  const handleAddExpense = async () => {
    if (!selected || !expenseDesc.trim() || !expenseCost) return;
    try {
      await constructionApi.addExpense(selected.id, {
        expense_type: expenseType,
        description: expenseDesc.trim(),
        quantity: 1,
        unit_cost: Number(expenseCost),
      });
      setExpenseDesc('');
      setExpenseCost('');
      toast.success('Expense recorded');
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to record expense');
    }
  };

  const handleAddProgress = async () => {
    if (!selected || !progressSummary.trim()) return;
    try {
      await constructionApi.addProgress(selected.id, {
        summary: progressSummary.trim(),
      });
      setProgressSummary('');
      toast.success('Progress log added');
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add progress log');
    }
  };

  const kpis: KpiItem[] = [
    {
      id: 'total',
      label: 'Construction Projects',
      value: projects.length,
      sub: 'Active & completed requests',
      icon: Building2,
      accent: 'brand',
    },
    {
      id: 'in-progress',
      label: 'In Progress',
      value: projects.filter((p) => ['AGREEMENT_SIGNED', 'IN_PROGRESS', 'QUALITY_VERIFIED'].includes(p.status)).length,
      sub: 'Site execution & QA',
      icon: Hammer,
      accent: 'amber',
    },
    {
      id: 'completed',
      label: 'Completed / Handed Over',
      value: projects.filter((p) => ['COMPLETED', 'HANDED_OVER'].includes(p.status)).length,
      sub: 'Certified & delivered',
      icon: KeyRound,
      accent: 'teal',
    },
    {
      id: 'expenses',
      label: 'Total Tracked Expenses',
      value: formatINR(projects.reduce((s, p) => s + Number(p.total_expenses || 0), 0)),
      sub: 'Material & labour ledger',
      icon: Wrench,
      accent: 'slate',
    },
  ];

  if (loading) return <LoadingState />;

  return (
    <PageShell>
      <ModuleBanner
        icon={<HardHat className="w-6 h-6" />}
        title="Construction & Property Handover"
        subtitle="End-to-end construction requests, inspection, estimates, agreements, milestones, quality checks, and final handover."
        primaryAction={{ label: 'New Construction Request', onClick: () => setCreateOpen(true) }}
      />

      <KpiGrid items={kpis} />

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Construction Projects Ledger</h3>
          <span className="text-xs text-slate-500">{projects.length} records</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-brand-50 text-brand-800 uppercase text-[10px] font-extrabold tracking-wider border-b border-slate-200">
                <th className="py-3 px-4">Project Code</th>
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Plot</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Approved Amt</th>
                <th className="py-3 px-4 text-right">Expenses</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {projects.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    No construction requests yet. Click "New Construction Request" to start.
                  </td>
                </tr>
              ) : (
                projects.map((p) => (
                  <tr key={p.id} className="hover:bg-brand-50/50">
                    <td className="py-3 px-4 font-mono font-bold text-brand-800">{p.project_code}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{p.buyer_name || p.buyer_id}</td>
                    <td className="py-3 px-4 font-mono text-slate-700">{p.plot_number || p.plot_id}</td>
                    <td className="py-3 px-4">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900">{formatINR(Number(p.approved_amount || 0))}</td>
                    <td className="py-3 px-4 text-right font-bold text-brand-800">{formatINR(Number(p.total_expenses || 0))}</td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelected(p);
                          setNextStage(p.status);
                        }}
                      >
                        Manage Workflow
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Request Modal */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="New Construction Request" size="lg">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Member / Buyer" required>
              <FieldSelect value={buyerId} onChange={(e) => setBuyerId(e.target.value)} required>
                <option value="">Select Member...</option>
                {buyers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.full_name} ({b.buyer_code})
                  </option>
                ))}
              </FieldSelect>
            </Field>
            <Field label="Plot / Property" required>
              <FieldSelect value={plotId} onChange={(e) => setPlotId(e.target.value)} required>
                <option value="">Select Plot...</option>
                {plots.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    Plot #{pl.plot_number} ({pl.status})
                  </option>
                ))}
              </FieldSelect>
            </Field>
          </div>
          <Field label="Construction Requirements" required>
            <FieldTextarea
              rows={3}
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              placeholder="e.g., 2BHK East-facing villa, 1200 sq.ft, compound wall..."
              required
            />
          </Field>
          <Field label="Supporting Document URL (Optional)">
            <FieldInput value={docUrl} onChange={(e) => setDocUrl(e.target.value)} placeholder="https://..." />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Workflow Management Modal */}
      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Workflow: ${selected.project_code}` : 'Workflow'}
        size="xl"
      >
        {selected && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div>
                <span className="font-bold text-slate-900">{selected.buyer_name}</span> · Plot #{selected.plot_number}
              </div>
              <StatusBadge status={selected.status} />
            </div>

            <form onSubmit={handleStageUpdate} className="space-y-3 border-b border-slate-200 pb-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Advance Workflow Stage">
                  <FieldSelect value={nextStage} onChange={(e) => setNextStage(e.target.value)}>
                    {WORKFLOW_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </FieldSelect>
                </Field>
                <Field label="Estimate Amount (₹)">
                  <FieldInput type="number" value={estimateAmt} onChange={(e) => setEstimateAmt(e.target.value)} placeholder="0" />
                </Field>
                <Field label="Approved Amount (₹)">
                  <FieldInput type="number" value={approvedAmt} onChange={(e) => setApprovedAmt(e.target.value)} placeholder="0" />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Agreement No">
                  <FieldInput value={agreementNo} onChange={(e) => setAgreementNo(e.target.value)} placeholder="AGR-2026-..." />
                </Field>
                <Field label="Completion Cert No">
                  <FieldInput value={certNo} onChange={(e) => setCertNo(e.target.value)} placeholder="CC-2026-..." />
                </Field>
                <Field label="Handover Acknowledged By">
                  <FieldInput value={handoverBy} onChange={(e) => setHandoverBy(e.target.value)} placeholder="Member Name" />
                </Field>
              </div>
              <Field label="Inspection / Quality / Remarks">
                <FieldInput value={findings} onChange={(e) => setFindings(e.target.value)} placeholder="Site findings or remarks..." />
              </Field>
              <div className="flex justify-end">
                <Button type="submit" variant="primary" size="sm">
                  <ClipboardCheck className="w-3.5 h-3.5 mr-1" /> Update Stage
                </Button>
              </div>
            </form>

            {/* Quick-add Milestone, Expense, Progress */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <div className="font-bold text-slate-800 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-brand-700" /> Milestones ({selected.milestones?.length || 0})
                </div>
                <div className="flex gap-1.5">
                  <FieldInput value={milestoneTitle} onChange={(e) => setMilestoneTitle(e.target.value)} placeholder="Foundation..." />
                  <Button type="button" variant="outline" size="sm" onClick={handleAddMilestone}>
                    Add
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <div className="font-bold text-slate-800 flex items-center gap-1">
                  <Wrench className="w-3.5 h-3.5 text-brand-700" /> Expenses ({selected.expenses?.length || 0})
                </div>
                <div className="flex gap-1.5">
                  <FieldSelect value={expenseType} onChange={(e) => setExpenseType(e.target.value as 'MATERIAL' | 'LABOUR')}>
                    <option value="MATERIAL">Mat</option>
                    <option value="LABOUR">Lab</option>
                  </FieldSelect>
                  <FieldInput value={expenseDesc} onChange={(e) => setExpenseDesc(e.target.value)} placeholder="Cement" />
                  <FieldInput type="number" value={expenseCost} onChange={(e) => setExpenseCost(e.target.value)} placeholder="₹" />
                  <Button type="button" variant="outline" size="sm" onClick={handleAddExpense}>
                    Add
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <div className="font-bold text-slate-800 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-brand-700" /> Progress Logs ({selected.progress_logs?.length || 0})
                </div>
                <div className="flex gap-1.5">
                  <FieldInput value={progressSummary} onChange={(e) => setProgressSummary(e.target.value)} placeholder="Slab cast..." />
                  <Button type="button" variant="outline" size="sm" onClick={handleAddProgress}>
                    Log
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </PageShell>
  );
};
