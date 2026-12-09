import React, { useCallback, useEffect, useState } from 'react';
import { Button, usePt } from '@/components/portal';
import { useToast } from '@/context/ToastContext';
import { leaderService, type FeeMethod, type FeePayment, type FeeSummary } from '@/services/leaderService';

interface Props {
  leaderId: string;
  onChanged: () => void;
}

const MIN = 10;
const METHODS: { value: FeeMethod; label: string }[] = [
  { value: 'BANK_TRANSFER', label: 'Bank transfer' }, { value: 'UPI', label: 'UPI' },
  { value: 'CASH', label: 'Cash' }, { value: 'CHEQUE', label: 'Cheque' },
];
const inr = (v: string) => `₹${Number(v).toLocaleString('en-IN')}`;
const today = () => new Date().toISOString().slice(0, 10);
const input = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal focus:border-emerald-600 focus:outline-none';

export const LeaderFeePanel: React.FC<Props> = ({ leaderId, onChanged }) => {
  const { tx } = usePt();
  const toast = useToast();
  const [data, setData] = useState<FeeSummary | null>(null);
  const [method, setMethod] = useState<FeeMethod>('BANK_TRANSFER');
  const [ref, setRef] = useState('');
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');
  const [prompt, setPrompt] = useState<{ id: string; kind: 'reject' | 'refund' | 'approve-refund' | 'reject-refund' } | null>(null);
  const [text, setText] = useState('');
  const [bankRef, setBankRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setData(await leaderService.fee(leaderId)); setError(''); } catch (e) { setError((e as Error).message); }
  }, [leaderId]);
  useEffect(() => { setData(null); void load(); }, [load]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setError('');
    try { await fn(); toast.success(ok); setPrompt(null); setText(''); setBankRef(''); setRef(''); setNote(''); await load(); onChanged(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const openReceipt = async (feeId: string) => {
    try { window.open(await leaderService.feeReceiptBlobUrl(leaderId, feeId), '_blank', 'noopener'); }
    catch (e) { setError((e as Error).message); }
  };

  if (!data) return <p className="py-6 text-center text-sm text-slate-500">{error || tx('Loading…')}</p>;
  const live = data.payments.find((p) => p.status === 'RECORDED' || p.status === 'VERIFIED');
  const canRecord = !live && ref.trim().length >= 3 && Boolean(date);
  const statusText = (p: FeePayment) => p.refund_state === 'REQUESTED' ? tx('Refund pending')
    : p.status === 'RECORDED' ? tx('Awaiting verification') : p.status === 'VERIFIED' ? tx('Verified')
    : p.status === 'REFUNDED' ? tx('Refunded') : tx('Reject');

  return (
    <div className="space-y-4">
      {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</div>}
      <p className="text-xs text-slate-600">{tx('The activation link can be sent only after this fee is verified by a second Admin.')} ({inr(data.fee_amount)})</p>

      {!live && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <h4 className="text-sm font-bold text-slate-800">{tx('Record fee received')} — {inr(data.fee_amount)}</h4>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <label className="text-xs font-bold text-slate-700">{tx('Payment method')}
              <select value={method} onChange={(e) => setMethod(e.target.value as FeeMethod)} className={input}>
                {METHODS.map((m) => <option key={m.value} value={m.value}>{tx(m.label)}</option>)}
              </select>
            </label>
            <label className="text-xs font-bold text-slate-700">{tx('Reference number')}
              <input value={ref} maxLength={80} onChange={(e) => setRef(e.target.value)} className={input} />
            </label>
            <label className="text-xs font-bold text-slate-700">{tx('Received on')}
              <input type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} className={input} />
            </label>
          </div>
          <label className="mt-2 block text-xs font-bold text-slate-700">{tx('Note')}
            <input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} className={input} />
          </label>
          <div className="mt-2 flex justify-end">
            <Button size="sm" isLoading={busy} disabled={!canRecord || busy}
              onClick={() => run(() => leaderService.recordFee(leaderId, { amount: data.fee_amount, method, reference_number: ref.trim(), received_on: date, note: note.trim() || undefined }), tx('Fee recorded; awaiting verification'))}>
              {tx('Record')}
            </Button>
          </div>
        </div>
      )}

      <div>
        <h4 className="mb-2 text-sm font-bold text-slate-800">{tx('Fee payments')}</h4>
        {data.payments.length === 0 ? <p className="text-sm text-slate-500">{tx('Fee not recorded yet')}</p> : (
          <ol className="space-y-2">
            {data.payments.map((p) => (
              <li key={p.id} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold text-slate-900">{inr(p.amount)} · {tx(METHODS.find((m) => m.value === p.method)?.label ?? p.method)} · <span className="font-mono">{p.reference_number}</span></span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">{statusText(p)}</span>
                </div>
                {p.receipt_number && <div className="mt-1 text-xs text-slate-600">{tx('Receipt')}: <span className="font-mono">{p.receipt_number}</span></div>}
                {p.reject_reason && <div className="mt-1 text-xs text-rose-700">{p.reject_reason}</div>}
                {p.refund_reason && <div className="mt-1 text-xs text-slate-600">{p.refund_reason}{p.refund_decision_note ? ` · ${p.refund_decision_note}` : ''}</div>}

                {prompt?.id === p.id ? (
                  <div className="mt-2 space-y-2">
                    <textarea rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder={tx('Note (at least 10 characters)')}
                      aria-label={tx('Note (at least 10 characters)')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none" />
                    {prompt.kind === 'approve-refund' && (
                      <input value={bankRef} maxLength={80} onChange={(e) => setBankRef(e.target.value)} placeholder={tx('Refund bank reference')}
                        aria-label={tx('Refund bank reference')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none" />
                    )}
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => { setPrompt(null); setText(''); }}>{tx('Cancel')}</Button>
                      <Button size="sm" isLoading={busy} variant={prompt.kind === 'approve-refund' ? 'primary' : 'danger'}
                        disabled={busy || text.trim().length < MIN || (prompt.kind === 'approve-refund' && bankRef.trim().length < 3)}
                        onClick={() => {
                          const t = text.trim();
                          if (prompt.kind === 'reject') return run(() => leaderService.decideFee(leaderId, p.id, 'REJECT', t), tx('Fee rejected'));
                          if (prompt.kind === 'refund') return run(() => leaderService.requestFeeRefund(leaderId, p.id, t), tx('Refund requested'));
                          return run(() => leaderService.decideFeeRefund(leaderId, p.id, prompt.kind === 'approve-refund' ? 'APPROVE' : 'REJECT', t, bankRef.trim() || undefined), tx('Refund decided'));
                        }}>{tx('Confirm')}</Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 flex flex-wrap justify-end gap-2">
                    {p.status === 'RECORDED' && <>
                      <Button size="sm" isLoading={busy} disabled={busy} onClick={() => run(() => leaderService.decideFee(leaderId, p.id, 'VERIFY'), tx('Fee verified'))}>{tx('Verify')}</Button>
                      <Button size="sm" variant="ghost" onClick={() => { setPrompt({ id: p.id, kind: 'reject' }); setText(''); }}>{tx('Reject')}</Button>
                    </>}
                    {p.receipt_number && <Button size="sm" variant="secondary" onClick={() => openReceipt(p.id)}>{tx('Receipt')}</Button>}
                    {p.status === 'VERIFIED' && p.refund_state !== 'REQUESTED' && (
                      <Button size="sm" variant="ghost" onClick={() => { setPrompt({ id: p.id, kind: 'refund' }); setText(''); }}>{tx('Request refund')}</Button>
                    )}
                    {p.status === 'VERIFIED' && p.refund_state === 'REQUESTED' && <>
                      <Button size="sm" onClick={() => { setPrompt({ id: p.id, kind: 'approve-refund' }); setText(''); }}>{tx('Approve refund')}</Button>
                      <Button size="sm" variant="ghost" onClick={() => { setPrompt({ id: p.id, kind: 'reject-refund' }); setText(''); }}>{tx('Reject refund')}</Button>
                    </>}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
};
