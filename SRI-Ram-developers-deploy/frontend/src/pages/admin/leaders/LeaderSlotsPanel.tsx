import React, { useCallback, useEffect, useState } from 'react';
import { Button, usePt } from '@/components/portal';
import { useToast } from '@/context/ToastContext';
import { leaderService, type SlotSummary } from '@/services/leaderService';

interface Props {
  leaderId: string;
  active: boolean;
  onChanged: () => void;
}

const MIN_REASON = 10;
const fmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

const Stat: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center">
    <div className="text-xl font-extrabold text-slate-900">{value}</div>
    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</div>
  </div>
);

export const LeaderSlotsPanel: React.FC<Props> = ({ leaderId, active, onChanged }) => {
  const { tx } = usePt();
  const toast = useToast();
  const [data, setData] = useState<SlotSummary | null>(null);
  const [count, setCount] = useState(1);
  const [reason, setReason] = useState('');
  const [revoking, setRevoking] = useState<string | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setData(await leaderService.slots(leaderId)); setError(''); }
    catch (e) { setError((e as Error).message); }
  }, [leaderId]);

  useEffect(() => { setData(null); void load(); }, [load]);

  const run = async (fn: () => Promise<SlotSummary>, ok: string) => {
    setBusy(true); setError('');
    try { setData(await fn()); toast.success(ok); setReason(''); setRevokeReason(''); setRevoking(null); onChanged(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  if (!data) return <p className="py-6 text-center text-sm text-slate-500">{error || tx('Loading…')}</p>;
  const room = Math.max(data.max_extra_slots - data.extra_slots, 0);
  const canGrant = active && room > 0 && count >= 1 && count <= room && reason.trim().length >= MIN_REASON;

  return (
    <div className="space-y-4">
      {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</div>}
      <p className="text-xs text-slate-600">
        {tx('Every Leader has 2 direct slots. Extra slots are opened only by an Admin, with a written reason, and every change is recorded.')}
      </p>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label={tx('Standard slots')} value={data.base_slots} />
        <Stat label={tx('Extra opened')} value={data.extra_slots} />
        <Stat label={tx('Allowed')} value={data.allowed_slots} />
        <Stat label={tx('Used')} value={data.used_slots} />
        <Stat label={tx('Free')} value={data.free_slots} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
        <h4 className="text-sm font-bold text-slate-800">{tx('Open extra slots')}</h4>
        {!active && <p className="mt-1 text-xs text-amber-800">{tx('Slots can be opened only for an active Leader.')}</p>}
        <div className="mt-2 grid gap-2 sm:grid-cols-[8rem_1fr]">
          <label className="text-xs font-bold text-slate-700">
            {tx('Number of extra slots')}
            <input type="number" min={1} max={Math.max(room, 1)} value={count} disabled={!active || room === 0}
              onChange={(e) => setCount(Math.floor(Number(e.target.value)) || 0)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal focus:border-emerald-600 focus:outline-none" />
          </label>
          <label className="text-xs font-bold text-slate-700">
            {tx('Reason (at least 10 characters)')}
            <textarea rows={2} maxLength={1000} value={reason} disabled={!active || room === 0} onChange={(e) => setReason(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal focus:border-emerald-600 focus:outline-none" />
          </label>
        </div>
        <div className="mt-2 flex justify-end">
          <Button size="sm" isLoading={busy} disabled={!canGrant || busy}
            onClick={() => run(() => leaderService.grantSlots(leaderId, count, reason.trim()), tx('Direct slots opened'))}>
            {tx('Open slots')}
          </Button>
        </div>
      </div>

      <div>
        <h4 className="mb-2 text-sm font-bold text-slate-800">{tx('Grant history')}</h4>
        {data.grants.length === 0 ? <p className="text-sm text-slate-500">{tx('No slots have been opened yet.')}</p> : (
          <ol className="space-y-2">
            {data.grants.map((g) => (
              <li key={g.id} className="rounded-lg border border-slate-200 px-3 py-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">+{g.extra_slots} {g.revoked && <span className="ml-1 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">{tx('Revoked')}</span>}</span>
                  <time className="text-xs text-slate-500">{fmt(g.granted_at)}</time>
                </div>
                <div className="mt-1 text-xs text-slate-700">{g.reason}</div>
                {g.revoked && <div className="mt-1 text-xs text-slate-500">{fmt(g.revoked_at)} · {g.revoke_reason}</div>}
                {!g.revoked && (revoking === g.id ? (
                  <div className="mt-2 space-y-2">
                    <textarea rows={2} maxLength={1000} value={revokeReason} onChange={(e) => setRevokeReason(e.target.value)}
                      aria-label={tx('Reason for revoking (at least 10 characters)')} placeholder={tx('Reason for revoking (at least 10 characters)')}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none" />
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => { setRevoking(null); setRevokeReason(''); }}>{tx('Cancel')}</Button>
                      <Button size="sm" variant="danger" isLoading={busy} disabled={busy || revokeReason.trim().length < MIN_REASON}
                        onClick={() => run(() => leaderService.revokeSlots(leaderId, g.id, revokeReason.trim()), tx('Slot grant revoked'))}>{tx('Revoke')}</Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 text-right"><Button size="sm" variant="ghost" onClick={() => { setRevoking(g.id); setRevokeReason(''); }}>{tx('Revoke')}</Button></div>
                ))}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
};
