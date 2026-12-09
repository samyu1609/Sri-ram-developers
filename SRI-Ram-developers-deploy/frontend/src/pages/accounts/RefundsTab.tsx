import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Gavel, RotateCcw } from 'lucide-react';
import {
  Button, DataColumn, DataTable, Field, FieldInput, FieldSelect, FieldTextarea, FilterBar, FilterSelect,
  Modal, ModalFooter, Pagination, StatusBadge,
} from '@/components/portal';
import { financialApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { DeskPayment, RefundRequestItem } from '@/types/accounts';
import { errMsg, fmtWhen, fromPaise, inr, refundablePaise, toPaise } from './accountsUtils';

interface Props {
  /** Only Admin can approve / reject. Accounts can request. */
  canDecide: boolean;
  onChanged?: () => void;
}

export const RefundsTab: React.FC<Props> = ({ canDecide, onChanged }) => {
  const toast = useToast();
  const { user } = useAuth();
  const me = user?.id !== undefined && user?.id !== null ? String(user.id) : '';

  const [rows, setRows] = useState<RefundRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);

  // request a refund
  const [reqOpen, setReqOpen] = useState(false);
  const [verified, setVerified] = useState<DeskPayment[]>([]);
  const [verifiedLoading, setVerifiedLoading] = useState(false);
  const [paymentId, setPaymentId] = useState('');
  const [mode, setMode] = useState<'full' | 'partial'>('full');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  // decide
  const [deciding, setDeciding] = useState<RefundRequestItem | null>(null);
  const [decision, setDecision] = useState<'APPROVE' | 'REJECT'>('APPROVE');
  const [note, setNote] = useState('');
  const [approvalRef, setApprovalRef] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await financialApi.listRefundRequests({
        status: status === '' ? undefined : (status as 'PENDING' | 'APPROVED' | 'REJECTED'),
        page, page_size: pageSize,
      });
      setRows(res.data ?? []);
      setTotal(Number(res.meta?.total ?? 0));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [status, page, pageSize]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setPage(1); }, [status, pageSize]);

  const openRequest = async () => {
    setReqOpen(true);
    setPaymentId(''); setMode('full'); setAmount(''); setReason('');
    setVerifiedLoading(true);
    try {
      const res = await financialApi.listPayments({ status: 'VERIFIED', limit: 100 });
      // a payment can be refunded only while something is left
      setVerified(((res.data ?? []) as DeskPayment[]).filter((p) => refundablePaise(p.amount, p.refunded_amount) > 0));
    } catch (e) {
      toast.error('Could not load verified payments', errMsg(e));
    } finally {
      setVerifiedLoading(false);
    }
  };

  const selected = useMemo(() => verified.find((p) => p.id === paymentId) ?? null, [verified, paymentId]);
  const maxPaise = selected ? refundablePaise(selected.amount, selected.refunded_amount) : 0;
  const amountPaise = mode === 'partial' ? toPaise(amount) : maxPaise;
  const amountError =
    mode === 'partial' && amount !== ''
      ? amountPaise === null ? 'Enter a valid amount (max 2 decimals).'
        : amountPaise <= 0 ? 'Amount must be more than 0.'
        : amountPaise > maxPaise ? `At most ${inr(fromPaise(maxPaise))} can still be refunded.` : undefined
      : undefined;
  const requestOk = Boolean(selected) && reason.trim().length >= 10 &&
    (mode === 'full' || (amountPaise !== null && amountPaise > 0 && amountPaise <= maxPaise));

  const submitRequest = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await financialApi.requestRefund(selected.id, {
        reason: reason.trim(),
        // omitted = the whole remaining balance; a string keeps the exact decimal
        amount: mode === 'partial' && amountPaise !== null ? fromPaise(amountPaise) : undefined,
      });
      toast.success('Refund request sent', 'A different Admin must approve it before anything moves.');
      setReqOpen(false);
      await load();
      onChanged?.();
    } catch (e) {
      toast.error('Could not request refund', errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const openDecision = (r: RefundRequestItem, d: 'APPROVE' | 'REJECT') => {
    setDeciding(r); setDecision(d); setNote(''); setApprovalRef('');
  };
  const decisionOk = note.trim().length >= 5 && (decision === 'REJECT' || approvalRef.trim().length >= 3);

  const submitDecision = async () => {
    if (!deciding) return;
    setBusy(true);
    try {
      await financialApi.decideRefund(deciding.id, {
        decision, note: note.trim(), approval_reference: approvalRef.trim() || undefined,
      });
      toast.success(decision === 'APPROVE' ? 'Refund approved' : 'Refund rejected');
      setDeciding(null);
      await load();
      onChanged?.();
    } catch (e) {
      toast.error('Decision failed', errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const columns: DataColumn<RefundRequestItem>[] = [
    {
      key: 'receipt_number', header: 'Receipt / requested',
      render: (r) => (
        <div>
          <div className="font-mono text-[12px] font-bold text-slate-900">{r.receipt_number ?? '-'}</div>
          <div className="text-[11px] text-slate-500">{fmtWhen(r.requested_at)}</div>
        </div>
      ),
    },
    {
      key: 'amount', header: 'Refund', align: 'right', width: 150,
      render: (r) => (
        <div>
          <div className="font-extrabold text-rose-700">{inr(r.amount)}</div>
          <div className="text-[11px] text-slate-500">
            {r.is_partial ? 'Partial' : 'Full'} of {inr(r.payment_amount)}
          </div>
        </div>
      ),
    },
    { key: 'reason', header: 'Reason', wrap: true, hideBelow: 'md', render: (r) => <span className="text-[12.5px] text-slate-700">{r.reason}</span> },
    { key: 'status', header: 'Status', align: 'center', width: 130, render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'decision', header: 'Decision', hideBelow: 'lg', wrap: true,
      render: (r) => r.status === 'PENDING' ? <span className="text-slate-400">-</span> : (
        <div className="text-[12px]">
          <div className="text-slate-700">{r.decision_note}</div>
          <div className="text-slate-500">{r.approval_reference ? `Ref ${r.approval_reference} • ` : ''}{fmtWhen(r.decided_at)}</div>
          {r.ledger_reference && <div className="font-mono text-[11px] text-slate-500">Ledger {r.ledger_reference}</div>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white p-3">
        <p className="max-w-3xl text-[12.5px] text-slate-600">
          Refunds need a written reason and a <b>second person</b>: the Admin who approves cannot be the one who asked.
          A partial refund keeps the payment verified until the full amount has been returned.
        </p>
        <Button onClick={openRequest} leftIcon={<RotateCcw className="h-4 w-4" />}>Request refund</Button>
      </div>

      <FilterBar open hideSearch search="" onSearchChange={() => undefined} hasActiveFilters={status !== ''} onClear={() => setStatus('')}>
        <FilterSelect label="Status" value={status} onChange={setStatus} allLabel="All"
          options={[{ value: 'PENDING', label: 'Pending' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }]} />
      </FilterBar>

      <DataTable<RefundRequestItem>
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={load}
        emptyTitle="No refund requests"
        actionsWidth={canDecide ? 210 : 40}
        actions={(r) => canDecide && r.status === 'PENDING' ? (
          r.requested_by === me ? (
            <span className="text-[11px] font-semibold text-slate-500" title="Another Admin must decide">Awaiting another Admin</span>
          ) : (
            <div className="flex items-center justify-center gap-1.5">
              <Button size="sm" onClick={() => openDecision(r, 'APPROVE')} leftIcon={<Gavel className="h-3.5 w-3.5" />}>Approve</Button>
              <Button size="sm" variant="secondary" onClick={() => openDecision(r, 'REJECT')}>Reject</Button>
            </div>
          )
        ) : null}
        footer={<Pagination currentPage={page} totalItems={total} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />}
      />

      <Modal
        isOpen={reqOpen} onClose={() => setReqOpen(false)} busy={busy} size="md"
        title="Request a refund" subtitle="Nothing moves until a different Admin approves."
        footer={<ModalFooter onCancel={() => setReqOpen(false)} onConfirm={submitRequest} busy={busy}
          confirmDisabled={!requestOk} confirmLabel="Send for approval" confirmVariant="danger" />}
      >
        <div className="space-y-4">
          <Field label="Verified payment" required hint={verifiedLoading ? 'Loading…' : verified.length === 0 ? 'No refundable verified payments.' : undefined}>
            <FieldSelect value={paymentId} onChange={(e) => setPaymentId(e.target.value)} disabled={verifiedLoading}>
              <option value="">Select a payment…</option>
              {verified.map((p) => (
                <option key={p.id} value={p.id}>
                  {(p.receipt_number ?? p.transaction_reference)} • {inr(p.amount)}
                  {toPaise(p.refunded_amount) ? ` (refunded ${inr(p.refunded_amount)})` : ''}
                </option>
              ))}
            </FieldSelect>
          </Field>

          {selected && (
            <>
              <fieldset className="space-y-2">
                <legend className="portal-label mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">Amount</legend>
                <label className="flex items-center gap-2 text-sm">
                  <input type="radio" name="refund-mode" checked={mode === 'full'} onChange={() => setMode('full')} />
                  Everything not yet refunded ({inr(fromPaise(maxPaise))})
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="radio" name="refund-mode" checked={mode === 'partial'} onChange={() => setMode('partial')} />
                  A partial amount
                </label>
              </fieldset>
              {mode === 'partial' && (
                <Field label="Refund amount (INR)" required error={amountError}>
                  <FieldInput inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
                </Field>
              )}
            </>
          )}

          <Field label="Reason" required hint="At least 10 characters. The approving Admin and the audit trail see this.">
            <FieldTextarea rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
      </Modal>

      <Modal
        isOpen={deciding !== null} onClose={() => setDeciding(null)} busy={busy} size="md"
        title={decision === 'APPROVE' ? 'Approve refund' : 'Reject refund'}
        subtitle={deciding ? `${deciding.receipt_number ?? ''} • ${inr(deciding.amount)}` : undefined}
        footer={<ModalFooter onCancel={() => setDeciding(null)} onConfirm={submitDecision} busy={busy}
          confirmDisabled={!decisionOk} confirmVariant={decision === 'APPROVE' ? 'primary' : 'danger'}
          confirmLabel={decision === 'APPROVE' ? 'Approve & reverse payment' : 'Reject request'} />}
      >
        <div className="space-y-4">
          {deciding && <p className="rounded-lg bg-slate-50 p-3 text-[12.5px] text-slate-700"><b>Requested reason:</b> {deciding.reason}</p>}
          {decision === 'APPROVE' && (
            <Field label="Approval reference" required hint="Your internal approval / bank refund reference (min 3 characters).">
              <FieldInput maxLength={60} value={approvalRef} onChange={(e) => setApprovalRef(e.target.value)} />
            </Field>
          )}
          <Field label="Decision note" required hint="Min 5 characters.">
            <FieldTextarea rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </div>
  );
};
