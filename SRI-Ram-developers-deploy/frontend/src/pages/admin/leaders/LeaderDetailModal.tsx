import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Mail, Pencil, Ban, RotateCcw, XCircle, FileBadge } from 'lucide-react';
import { Modal, Button, StatusBadge, usePt } from '@/components/portal';
import { useToast } from '@/context/ToastContext';
import { leaderService, type KycStatus, type Leader, type LeaderAuditEntry } from '@/services/leaderService';
import { LeaderSlotsPanel } from './LeaderSlotsPanel';
import { LeaderFeePanel } from './LeaderFeePanel';
import { BUSINESS_LABEL, KYC_LABEL, STATUS_LABEL, badgeKey, humanizeAction } from './leaderLabels';

interface Props {
  leaderId: string | null;
  onClose: () => void;
  onEdit: (leader: Leader) => void;
  onChanged: () => void;
}

type Prompt =
  | { kind: 'suspend' | 'reject' | 'draft' | 'reactivate' }
  | { kind: 'kyc'; decision: KycStatus };

const fmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="min-w-0">
    <dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</dt>
    <dd className="mt-0.5 break-words text-sm text-slate-900">{children || '—'}</dd>
  </div>
);

const summarise = (e: LeaderAuditEntry) => {
  const parts: string[] = [];
  const n = e.new_values || {};
  const o = e.old_values || {};
  if (e.action === 'LEADER_UPDATED') {
    const keys = Object.keys(n).filter((k) => k !== 'side_effects');
    if (keys.length) parts.push(`Fields: ${keys.join(', ')}`);
  }
  if (Array.isArray((n as any).side_effects) && (n as any).side_effects.length) parts.push(`Effect: ${(n as any).side_effects.join(', ')}`);
  if ((o as any).status || (n as any).status) parts.push(`${(o as any).status ?? '—'} → ${(n as any).status ?? '—'}`);
  if ((n as any).kyc_status) parts.push(`KYC: ${(n as any).kyc_status}`);
  if ((n as any).reason) parts.push(`Reason: ${(n as any).reason}`);
  if ((n as any).note) parts.push(`Note: ${(n as any).note}`);
  return parts.join(' · ');
};

export const LeaderDetailModal: React.FC<Props> = ({ leaderId, onClose, onEdit, onChanged }) => {
  const { tx } = usePt();
  const toast = useToast();
  const [leader, setLeader] = useState<Leader | null>(null);
  const [audit, setAudit] = useState<LeaderAuditEntry[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [tab, setTab] = useState<'profile' | 'fee' | 'slots' | 'audit'>('profile');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    if (!leaderId) return;
    try {
      const [l, a] = await Promise.all([leaderService.get(leaderId), leaderService.audit(leaderId, 1, 25)]);
      setLeader(l); setAudit(a.rows); setAuditTotal(a.total); setError('');
    } catch (e) { setError((e as Error).message); }
  }, [leaderId]);

  useEffect(() => {
    setLeader(null); setAudit([]); setTab('profile'); setPrompt(null); setReason('');
    void load();
  }, [leaderId, load]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setError('');
    try { await fn(); toast.success(ok); setPrompt(null); setReason(''); await load(); onChanged(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const loadMoreAudit = async () => {
    if (!leaderId) return;
    const next = await leaderService.audit(leaderId, Math.floor(audit.length / 25) + 1, 25);
    setAudit((cur) => [...cur, ...next.rows.filter((r) => !cur.some((c) => c.id === r.id))]);
  };

  const sendActivation = (resend: boolean) =>
    run(async () => {
      const res = await leaderService.sendActivation(leader!.id, resend);
      toast.info(res.message);
    }, resend ? tx('Activation link re-sent') : tx('Activation link sent'));

  const submitPrompt = () => {
    if (!prompt || !leader) return;
    const r = reason.trim();
    if (prompt.kind === 'kyc') return run(() => leaderService.reviewKyc(leader.id, prompt.decision, r), tx('KYC updated'));
    if (prompt.kind === 'suspend') return run(() => leaderService.suspend(leader.id, r), tx('Leader suspended'));
    if (prompt.kind === 'reactivate') return run(() => leaderService.reactivate(leader.id, r), tx('Leader reactivated'));
    if (prompt.kind === 'reject') return run(() => leaderService.setStatus(leader.id, 'REJECTED', r), tx('Leader rejected'));
    return run(() => leaderService.setStatus(leader.id, 'DRAFT', r), tx('Returned to Draft'));
  };

  const needsReason = prompt && (prompt.kind === 'suspend' || prompt.kind === 'reject');
  const can = (s: string) => leader?.allowed_transitions.includes(s as never);
  const l = leader;
  const canSend = l && l.status === 'DRAFT' && l.kyc_status === 'VERIFIED' && l.missing_required.length === 0 && !l.is_synthetic;

  return (
    <Modal
      isOpen={Boolean(leaderId)}
      onClose={onClose}
      busy={busy}
      size="xl"
      icon={<ShieldCheck className="h-5 w-5" />}
      title={l ? l.full_name : tx('Leader')}
      subtitle={l ? `${l.login_id} · ${l.reference_id}` : undefined}
    >
      {error && <div role="alert" className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</div>}
      {!l ? (
        <p className="py-10 text-center text-sm text-slate-500">{tx('Loading…')}</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={badgeKey(l.status)} label={tx(STATUS_LABEL[l.status])} />
            <StatusBadge status={l.kyc_status.toLowerCase()} label={`KYC: ${tx(KYC_LABEL[l.kyc_status])}`} />
            {l.is_synthetic && <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[11px] font-bold text-violet-700">{tx('SYNTHETIC DEMO')}</span>}
            {l.status_reason && <span className="text-xs text-slate-600">{l.status_reason}</span>}
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label={tx('Actions')}>
            <Button size="sm" variant="secondary" leftIcon={<Pencil className="h-3.5 w-3.5" />} onClick={() => onEdit(l)}>{tx('Edit')}</Button>
            {l.kyc_status !== 'VERIFIED' && <Button size="sm" variant="secondary" leftIcon={<FileBadge className="h-3.5 w-3.5" />} onClick={() => { setPrompt({ kind: 'kyc', decision: 'VERIFIED' }); setReason(''); }}>{tx('Verify KYC')}</Button>}
            {l.kyc_status !== 'REJECTED' && <Button size="sm" variant="secondary" onClick={() => { setPrompt({ kind: 'kyc', decision: 'REJECTED' }); setReason(''); }}>{tx('Reject KYC')}</Button>}
            {l.status === 'DRAFT' && <Button size="sm" leftIcon={<Mail className="h-3.5 w-3.5" />} disabled={!canSend || busy} onClick={() => sendActivation(false)}>{tx('Send activation link')}</Button>}
            {l.status === 'PENDING_VERIFICATION' && <Button size="sm" leftIcon={<Mail className="h-3.5 w-3.5" />} disabled={busy} onClick={() => sendActivation(true)}>{tx('Resend activation link')}</Button>}
            {can('SUSPENDED') && <Button size="sm" variant="danger" leftIcon={<Ban className="h-3.5 w-3.5" />} onClick={() => { setPrompt({ kind: 'suspend' }); setReason(''); }}>{tx('Suspend')}</Button>}
            {l.status === 'SUSPENDED' && can('ACTIVE') && <Button size="sm" leftIcon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => { setPrompt({ kind: 'reactivate' }); setReason(''); }}>{tx('Reactivate')}</Button>}
            {can('REJECTED') && <Button size="sm" variant="secondary" leftIcon={<XCircle className="h-3.5 w-3.5" />} onClick={() => { setPrompt({ kind: 'reject' }); setReason(''); }}>{tx('Reject account')}</Button>}
            {can('DRAFT') && <Button size="sm" variant="ghost" onClick={() => { setPrompt({ kind: 'draft' }); setReason(''); }}>{tx('Return to Draft')}</Button>}
          </div>

          {l.status === 'DRAFT' && !canSend && (
            <p className="text-xs text-amber-800">
              {l.is_synthetic
                ? tx('Synthetic demo Leaders have no real mailbox, so no activation link can be sent.')
                : l.kyc_status !== 'VERIFIED'
                  ? tx('Verify the Leader\'s KYC before sending the activation link.')
                  : `${tx('Complete these fields first')}: ${l.missing_required.join(', ')}`}
            </p>
          )}
          <p className="text-xs text-slate-500">
            {tx('Status becomes Active only when the Leader opens the e-mailed link and sets their own password. Admins never see or set passwords.')}
          </p>

          {prompt && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <label className="block text-xs font-bold text-slate-700" htmlFor="leader-reason">
                {prompt.kind === 'kyc' ? `${tx('Note')} (${tx('optional')})` : needsReason ? tx('Reason (required)') : `${tx('Reason')} (${tx('optional')})`}
              </label>
              <textarea id="leader-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} rows={2}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none" />
              <div className="mt-2 flex justify-end gap-2">
                <Button size="sm" variant="secondary" onClick={() => setPrompt(null)} disabled={busy}>{tx('Cancel')}</Button>
                <Button size="sm" isLoading={busy} disabled={Boolean(needsReason && reason.trim().length < 3)} onClick={submitPrompt}
                  variant={prompt.kind === 'suspend' ? 'danger' : 'primary'}>{tx('Confirm')}</Button>
              </div>
            </div>
          )}

          <div className="flex gap-1 border-b border-slate-200" role="tablist">
            {(['profile', 'fee', 'slots', 'audit'] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                className={`px-3 py-2 text-sm font-semibold ${tab === t ? 'border-b-2 border-emerald-700 text-emerald-800' : 'text-slate-500'}`}>
                {t === 'profile' ? tx('Profile') : t === 'fee' ? tx('Joining fee') : t === 'slots' ? tx('Direct slots') : `${tx('Audit history')} (${auditTotal})`}
              </button>
            ))}
          </div>

          {tab === 'profile' ? (
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
              <Row label={tx('Login ID')}><span className="font-mono">{l.login_id}</span></Row>
              <Row label={tx('Reference ID')}><span className="font-mono">{l.reference_id}</span></Row>
              <Row label={tx('Leader No.')}>{l.order_no ?? '—'}</Row>
              <Row label={tx('Email')}>{l.email}{l.email_verified_at ? ` ✓ ${tx('verified')}` : ` (${tx('not verified')})`}</Row>
              <Row label={tx('Mobile')}>{l.mobile}{` (${tx('not verified')})`}</Row>
              <Row label={tx('Address')}>{[l.address_line1, l.address_line2, l.city, l.state, l.postal_code, l.country].filter(Boolean).join(', ')}</Row>
              <Row label={tx('Business')}>{l.business_name}{l.business_type ? ` · ${tx(BUSINESS_LABEL[l.business_type])}` : ''}</Row>
              <Row label="PAN"><span className="font-mono">{l.pan_masked}</span></Row>
              <Row label="GSTIN"><span className="font-mono">{l.gst_number}</span></Row>
              <Row label={tx('KYC note')}>{l.kyc_note}</Row>
              <Row label={tx('KYC verified')}>{fmt(l.kyc_verified_at)}</Row>
              <Row label={tx('Activation link')}>
                {l.activation_sent_at ? `${fmt(l.activation_sent_at)} · ${l.activation_send_count}× · ${l.activation_delivery ?? '—'}` : tx('Not sent')}
              </Row>
              <Row label={tx('Activated')}>{fmt(l.activated_at)}</Row>
              <Row label={tx('Created')}>{fmt(l.created_at)}</Row>
              <Row label={tx('Last updated')}>{fmt(l.updated_at)}</Row>
            </dl>
          ) : tab === 'fee' ? (
            <LeaderFeePanel leaderId={l.id} onChanged={onChanged} />
          ) : tab === 'slots' ? (
            <LeaderSlotsPanel leaderId={l.id} active={l.status === 'ACTIVE'} onChanged={onChanged} />
          ) : (
            <div>
              {audit.length === 0 ? <p className="text-sm text-slate-500">{tx('No audit entries yet.')}</p> : (
                <ol className="space-y-2">
                  {audit.map((e) => (
                    <li key={e.id} className="rounded-lg border border-slate-200 px-3 py-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">{tx(humanizeAction(e.action))}</span>
                        <time className="text-xs text-slate-500">{fmt(e.created_at)}</time>
                      </div>
                      <div className="text-xs text-slate-600">{e.actor_name ?? tx('System / Leader')}{e.ip_address ? ` · ${e.ip_address}` : ''}</div>
                      {summarise(e) && <div className="mt-1 text-xs text-slate-700">{summarise(e)}</div>}
                    </li>
                  ))}
                </ol>
              )}
              {audit.length < auditTotal && <div className="mt-3 text-center"><Button size="sm" variant="secondary" onClick={loadMoreAudit}>{tx('Load more')}</Button></div>}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};
