import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, FileSearch, ShieldCheck, XCircle } from 'lucide-react';
import {
  Button, DataColumn, DataTable, Field, FieldTextarea, Modal, ModalFooter, StatusBadge,
} from '@/components/portal';
import { financialApi } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import type { PaymentEvidenceDetail, PendingReconciliationItem } from '@/types/accounts';
import { errMsg, fmtWhen, inr } from './accountsUtils';

export const EvidenceBadge: React.FC<{ item: Pick<PendingReconciliationItem, 'evidence_matches' | 'evidence_source'> }> = ({ item }) =>
  item.evidence_matches ? (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
      <ShieldCheck className="h-3 w-3" />
      {item.evidence_source === 'BANK_STATEMENT' ? 'Bank statement match' : 'Gateway match'}
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
      No evidence yet
    </span>
  );

interface Props {
  onChanged?: () => void;
}

/** Accounts worklist: PENDING payments, each flagged with whether a gateway callback / bank credit matches. */
export const ReconciliationTab: React.FC<Props> = ({ onChanged }) => {
  const toast = useToast();
  const [rows, setRows] = useState<PendingReconciliationItem[]>([]);
  const [requireEvidence, setRequireEvidence] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [evidenceFor, setEvidenceFor] = useState<PendingReconciliationItem | null>(null);
  const [evidence, setEvidence] = useState<PaymentEvidenceDetail | null>(null);
  const [evidenceLoading, setEvidenceLoading] = useState(false);

  const [decision, setDecision] = useState<{ item: PendingReconciliationItem; action: 'VERIFIED' | 'REJECTED' } | null>(null);
  const [notes, setNotes] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await financialApi.getReconciliationWorklist(100);
      setRows(res.data ?? []);
      setRequireEvidence(Boolean(res.meta?.require_evidence));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const openEvidence = async (item: PendingReconciliationItem) => {
    setEvidenceFor(item);
    setEvidence(null);
    setEvidenceLoading(true);
    try {
      const res = await financialApi.getPaymentEvidence(item.id);
      setEvidence(res.data);
    } catch (e) {
      toast.error('Could not load evidence', errMsg(e));
      setEvidenceFor(null);
    } finally {
      setEvidenceLoading(false);
    }
  };

  const openDecision = (item: PendingReconciliationItem, action: 'VERIFIED' | 'REJECTED') => {
    setDecision({ item, action });
    setNotes('');
    setOverrideReason('');
  };

  const needsOverride = Boolean(
    decision && decision.action === 'VERIFIED' && requireEvidence && !decision.item.evidence_matches,
  );
  const overrideOk = !needsOverride || overrideReason.trim().length >= 10;

  const submitDecision = async () => {
    if (!decision) return;
    setBusy(true);
    try {
      await financialApi.verifyPayment(
        decision.item.id,
        decision.action,
        notes.trim() || undefined,
        needsOverride ? overrideReason.trim() : undefined,
      );
      toast.success(decision.action === 'VERIFIED' ? 'Payment verified; receipt issued' : 'Payment rejected');
      setDecision(null);
      await load();
      onChanged?.();
    } catch (e) {
      toast.error('Action failed', errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const matched = rows.filter((r) => r.evidence_matches).length;

  const columns: DataColumn<PendingReconciliationItem>[] = [
    {
      key: 'transaction_reference',
      header: 'Reference',
      render: (r) => (
        <div>
          <div className="font-mono text-[12px] font-bold text-slate-900">{r.transaction_reference}</div>
          <div className="text-[11px] text-slate-500">{fmtWhen(r.submitted_at)}</div>
        </div>
      ),
    },
    {
      key: 'amount', header: 'Amount', align: 'right', width: 140,
      render: (r) => <span className="font-extrabold text-brand-800">{inr(r.amount)}</span>,
    },
    {
      key: 'payment_method', header: 'Mode / stage', hideBelow: 'md',
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-800">{r.payment_method}</div>
          <div className="text-[11px] text-slate-500">{r.payment_stage ?? '-'}</div>
        </div>
      ),
    },
    { key: 'evidence_matches', header: 'Evidence', render: (r) => <EvidenceBadge item={r} /> },
  ];

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-line bg-white p-3 text-[12.5px] text-slate-600">
        A match means a gateway callback or an uploaded bank-statement credit carries the same reference and the
        <b> exact</b> amount. It is only a hint: a payment becomes real when you verify it here.
        {requireEvidence && (
          <span className="ml-1 font-semibold text-amber-700">
            Evidence is required: verifying without a match needs a written override reason.
          </span>
        )}
        <span className="ml-1 text-slate-500">({matched} of {rows.length} have matching evidence)</span>
      </div>

      <DataTable<PendingReconciliationItem>
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={load}
        emptyTitle="No pending payments"
        emptyDescription="Everything submitted has been verified or rejected."
        actions={(r) => (
          <div className="flex items-center justify-center gap-1.5">
            <Button size="sm" variant="ghost" onClick={() => openEvidence(r)} leftIcon={<FileSearch className="h-3.5 w-3.5" />}>
              Evidence
            </Button>
            <Button size="sm" variant="primary" onClick={() => openDecision(r, 'VERIFIED')} leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}>
              Verify
            </Button>
            <Button size="sm" variant="danger" onClick={() => openDecision(r, 'REJECTED')} leftIcon={<XCircle className="h-3.5 w-3.5" />}>
              Reject
            </Button>
          </div>
        )}
        actionsWidth={300}
      />

      <Modal
        isOpen={evidenceFor !== null}
        onClose={() => setEvidenceFor(null)}
        size="lg"
        title="Payment evidence"
        subtitle={evidenceFor ? `${evidenceFor.transaction_reference} • ${inr(evidenceFor.amount)}` : undefined}
        icon={<FileSearch className="h-4 w-4" />}
        footer={<Button variant="secondary" onClick={() => setEvidenceFor(null)}>Close</Button>}
      >
        {evidenceLoading || !evidence ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : evidence.items.length === 0 ? (
          <p className="text-sm text-slate-600">
            No gateway callback or bank-statement line carries this reference yet. Upload the latest bank statement, or
            verify against your bank app and note it below when verifying.
          </p>
        ) : (
          <div className="space-y-3">
            <p className={`text-sm font-semibold ${evidence.evidence_matches ? 'text-emerald-700' : 'text-amber-700'}`}>
              {evidence.evidence_matches
                ? 'Exact reference and amount match found.'
                : 'Evidence exists for this reference, but not with the exact amount.'}
            </p>
            {evidence.items.map((ev) => (
              <div
                key={ev.id}
                className={`rounded-xl border p-3 text-[12.5px] ${ev.id === evidence.matching_evidence_id ? 'border-emerald-300 bg-emerald-50/50' : 'border-line bg-white'}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">
                    {ev.source === 'GATEWAY' ? `Gateway (${ev.provider ?? 'razorpay'})` : 'Bank statement'} • {inr(ev.amount)}
                  </span>
                  <StatusBadge status={ev.evidence_status} tone={ev.evidence_status === 'CAPTURED' ? 'success' : 'danger'} />
                </div>
                <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
                  <div><dt className="inline text-slate-500">Reference: </dt><dd className="inline font-mono">{ev.gateway_payment_id ?? ev.bank_reference ?? ev.upi_reference ?? '-'}</dd></div>
                  <div><dt className="inline text-slate-500">Occurred: </dt><dd className="inline">{fmtWhen(ev.occurred_at)}</dd></div>
                  {ev.narration && <div className="sm:col-span-2"><dt className="inline text-slate-500">Narration: </dt><dd className="inline">{ev.narration}</dd></div>}
                  {ev.match_note && <div className="sm:col-span-2"><dt className="inline text-slate-500">Match note: </dt><dd className="inline">{ev.match_note}</dd></div>}
                </dl>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={decision !== null}
        onClose={() => setDecision(null)}
        busy={busy}
        size="md"
        title={decision?.action === 'VERIFIED' ? 'Verify payment' : 'Reject payment'}
        subtitle={decision ? `${decision.item.transaction_reference} • ${inr(decision.item.amount)}` : undefined}
        footer={
          <ModalFooter
            onCancel={() => setDecision(null)}
            onConfirm={submitDecision}
            busy={busy}
            confirmDisabled={!overrideOk}
            confirmVariant={decision?.action === 'VERIFIED' ? 'primary' : 'danger'}
            confirmLabel={decision?.action === 'VERIFIED' ? 'Verify & issue receipt' : 'Reject payment'}
          />
        }
      >
        <div className="space-y-4">
          {decision?.action === 'VERIFIED' && (
            <p className="text-[12.5px] text-slate-600">
              Verifying updates the booking balance and issues the official receipt. This cannot be edited afterwards; a
              mistake is corrected only through an approved refund.
            </p>
          )}
          {needsOverride && (
            <Field
              label="Why verify without matching evidence?" required
              hint="Cheque / DD / offline payment, or a statement not uploaded yet. Min 10 characters; written to the audit trail."
            >
              <FieldTextarea rows={2} maxLength={500} value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} />
            </Field>
          )}
          <Field label="Note (optional)" hint="e.g. the statement line or UTR you checked.">
            <FieldTextarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </div>
  );
};
