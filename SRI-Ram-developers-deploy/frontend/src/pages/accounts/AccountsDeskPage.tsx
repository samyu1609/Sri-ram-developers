import React, { useCallback, useEffect, useState } from 'react';
import { Banknote, Landmark, ListChecks, RotateCcw, ShieldCheck } from 'lucide-react';
import { KpiGrid, ModuleBanner, PageShell } from '@/components/portal';
import { useAuth } from '@/context/AuthContext';
import { financialApi } from '@/services/api';
import { toPortalRole } from '@/config/modules';
import { BankDetailsTab } from './BankDetailsTab';
import { ReconciliationTab } from './ReconciliationTab';
import { RefundsTab } from './RefundsTab';
import { StatementsTab } from './StatementsTab';
import { inr } from './accountsUtils';

type TabId = 'reconcile' | 'statements' | 'refunds' | 'banks';

const TABS: { id: TabId; label: string }[] = [
  { id: 'reconcile', label: 'Reconciliation' },
  { id: 'statements', label: 'Bank statements & evidence' },
  { id: 'refunds', label: 'Refunds' },
  { id: 'banks', label: 'Company bank details' },
];

/**
 * Accounts Desk (Phase 21 part 3). One screen for the money-handling work that is not "submit a payment":
 * match pending payments to gateway / bank evidence, upload statements, run refunds, and keep the company bank
 * details buyers pay into. The API enforces every permission; the UI only hides what the role cannot do.
 */
export const AccountsDeskPage: React.FC = () => {
  const { role } = useAuth();
  const isAdmin = toPortalRole(role) === 'ADMIN';
  const [tab, setTab] = useState<TabId>('reconcile');
  const [kpi, setKpi] = useState({ pending: 0, matched: 0, pendingAmount: '0', refunds: 0 });
  const [refresh, setRefresh] = useState(0);

  const loadKpi = useCallback(async () => {
    try {
      const [w, r] = await Promise.all([
        financialApi.getReconciliationWorklist(200),
        financialApi.listRefundRequests({ status: 'PENDING', page: 1, page_size: 1 }),
      ]);
      const items = w.data ?? [];
      // sum in integer paise so the headline never drifts by float error
      const paise = items.reduce((sum, i) => {
        const [whole, frac = ''] = String(i.amount).split('.');
        return sum + Number(whole) * 100 + Number((frac + '00').slice(0, 2));
      }, 0);
      setKpi({
        pending: items.length,
        matched: items.filter((i) => i.evidence_matches).length,
        pendingAmount: `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, '0')}`,
        refunds: Number(r.meta?.total ?? 0),
      });
    } catch {
      /* the tabs show their own errors; the headline numbers just stay as they were */
    }
  }, []);

  useEffect(() => { void loadKpi(); }, [loadKpi, refresh]);
  const changed = () => setRefresh((n) => n + 1);

  return (
    <PageShell>
      <ModuleBanner
        icon={<Banknote className="h-5 w-5" />}
        title="Accounts Desk"
        subtitle="Match payments to bank / gateway evidence, run refunds, and keep the company bank details current."
      />

      <KpiGrid
        items={[
          { id: 'pending', label: 'Pending payments', value: kpi.pending, sub: `${inr(kpi.pendingAmount)} awaiting verification`, icon: ListChecks, accent: 'amber', onClick: () => setTab('reconcile') },
          { id: 'matched', label: 'With matching evidence', value: kpi.matched, sub: 'Ready to verify with confidence', icon: ShieldCheck, accent: 'teal', onClick: () => setTab('reconcile') },
          { id: 'refunds', label: 'Refunds awaiting decision', value: kpi.refunds, sub: 'A different Admin must approve', icon: RotateCcw, accent: 'rose', onClick: () => setTab('refunds') },
          { id: 'banks', label: 'Bank details', value: 'Manage', sub: isAdmin ? 'Admin can add / edit' : 'View only', icon: Landmark, accent: 'brand', onClick: () => setTab('banks') },
        ]}
      />

      <div role="tablist" aria-label="Accounts Desk sections" className="flex flex-wrap gap-1.5 border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            type="button"
            onClick={() => setTab(t.id)}
            className={`-mb-px rounded-t-lg border border-b-0 px-4 py-2 text-[13px] font-bold transition-colors ${
              tab === t.id ? 'border-line bg-white text-brand-800' : 'border-transparent text-slate-600 hover:text-brand-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'reconcile' && <ReconciliationTab key={`r${refresh}`} onChanged={changed} />}
        {tab === 'statements' && <StatementsTab onChanged={changed} />}
        {tab === 'refunds' && <RefundsTab canDecide={isAdmin} onChanged={changed} />}
        {tab === 'banks' && <BankDetailsTab canEdit={isAdmin} />}
      </div>
    </PageShell>
  );
};

export default AccountsDeskPage;
