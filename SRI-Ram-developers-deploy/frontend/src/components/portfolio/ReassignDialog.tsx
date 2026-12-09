import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRightLeft, Search } from 'lucide-react';
import { Field, FieldInput, FieldTextarea, Modal, ModalFooter, usePt } from '@/components/portal';
import { useToast } from '@/context/ToastContext';
import { CapacityBar, errMsg, useDebounced } from '@/components/portfolio/PortfolioParts';
import {
  adminPortfolioApi, APPROVAL_REF_MAX, APPROVAL_REF_MIN, REASON_MAX, REASON_MIN,
  type LeaderRef,
} from '@/services/portfolioService';

export interface ReassignTarget {
  id: string;
  full_name: string;
  member_login_id: string | null;
  leader?: LeaderRef;
}

/**
 * Admin-only. Moves ONE customer to another ACTIVE Leader with a mandatory reason and approval reference.
 * Every rule shown here (reason length, capacity, active target) is enforced again by the server, which also
 * writes the permanent ledger row, the audit entry and the notifications. This dialog cannot bypass any of it.
 */
export const ReassignDialog: React.FC<{ customer: ReassignTarget | null; onClose: () => void }> = ({ customer, onClose }) => {
  const { pt } = usePt();
  const toast = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [targetId, setTargetId] = useState('');
  const [reason, setReason] = useState('');
  const [ref, setRef] = useState('');
  const [ack, setAck] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const dq = useDebounced(search);
  const open = customer !== null;

  useEffect(() => {
    if (open) { setSearch(''); setTargetId(''); setReason(''); setRef(''); setAck(false); setServerError(null); }
  }, [open, customer?.id]);

  const targets = useQuery({
    queryKey: ['pf-reassign-targets', dq],
    queryFn: () => adminPortfolioApi.leaders({ q: dq, status: 'ACTIVE', page: 1, page_size: 20 }),
    enabled: open,
    retry: 0,
  });

  const run = useMutation({
    mutationFn: () => adminPortfolioApi.reassign((customer as ReassignTarget).id, {
      to_leader_id: targetId, reason: reason.trim(), approval_reference: ref.trim(),
    }),
    onSuccess: () => {
      ['pf-admin-summary', 'pf-admin-leaders', 'pf-admin-leader-customers', 'pf-admin-customers', 'pf-admin-customer', 'pf-admin-ledger', 'pf-admin-history', 'pf-reassign-targets']
        .forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      toast.success(
        pt('portal.pf.reassign.done', 'Customer reassigned'),
        pt('portal.pf.reassign.doneHint', 'Recorded in the permanent ledger and audit log. Both Leaders and the customer are notified.'),
      );
      onClose();
    },
    onError: (e) => setServerError(errMsg(e, pt('portal.pf.reassign.fail', 'Reassignment failed.'))),
  });

  const reasonLen = reason.trim().length;
  const refLen = ref.trim().length;
  const reasonOk = reasonLen >= REASON_MIN && reasonLen <= REASON_MAX;
  const refOk = refLen >= APPROVAL_REF_MIN && refLen <= APPROVAL_REF_MAX;
  const canSubmit = !!targetId && reasonOk && refOk && ack && !run.isPending;
  const currentId = customer?.leader?.id;

  return (
    <Modal
      isOpen={open}
      onClose={() => { if (!run.isPending) onClose(); }}
      busy={run.isPending}
      size="lg"
      icon={<ArrowRightLeft className="h-5 w-5" />}
      title={pt('portal.pf.reassign.title', 'Reassign customer')}
      subtitle={customer ? `${customer.full_name}${customer.member_login_id ? ` (${customer.member_login_id})` : ''}` : undefined}
      footer={(
        <ModalFooter
          onCancel={onClose}
          onConfirm={() => { setServerError(null); run.mutate(); }}
          confirmLabel={pt('portal.pf.reassign.confirm', 'Reassign customer')}
          confirmVariant="danger"
          busy={run.isPending}
          confirmDisabled={!canSubmit}
        />
      )}
    >
      <div className="space-y-5">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
          <span className="text-slate-600">{pt('portal.pf.reassign.current', 'Current Leader')}: </span>
          <span className="font-semibold text-slate-900">{customer?.leader?.full_name ?? '-'}</span>{' '}
          <span className="font-mono text-xs text-slate-600">{customer?.leader?.reference_id}</span>
        </div>

        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-[11px] font-bold text-slate-600">{pt('portal.pf.reassign.target', 'New Leader (active Leaders only)')} *</legend>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={pt('portal.pf.reassign.searchLeader', 'Search Leader by name, login ID or reference')}
              aria-label={pt('portal.pf.reassign.searchLeader', 'Search Leader by name, login ID or reference')}
              className="portal-field h-9 pl-9"
            />
          </div>
          <div role="radiogroup" aria-label={pt('portal.pf.reassign.target', 'New Leader (active Leaders only)')} className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {targets.isLoading && <p className="text-xs text-slate-500">{pt('portal.pf.loading', 'Loading')}</p>}
            {targets.isError && <p role="alert" className="text-xs text-rose-700">{errMsg(targets.error, pt('portal.pf.listFail', 'Could not load.'))}</p>}
            {targets.data && targets.data.items.length === 0 && <p className="text-xs text-slate-500">{pt('portal.pf.reassign.noLeaders', 'No active Leader matches.')}</p>}
            {targets.data?.items.map((l) => {
              const same = l.id === currentId;
              const full = l.counts.available_capacity <= 0;
              const disabled = same || full;
              const checked = targetId === l.id;
              return (
                <label
                  key={l.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg border p-2.5 text-sm ${checked ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white'} ${disabled ? 'cursor-not-allowed opacity-60' : 'hover:border-brand-300'}`}
                >
                  <input type="radio" name="reassign-target" className="h-4 w-4" checked={checked} disabled={disabled} onChange={() => setTargetId(l.id)} />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-900">{l.full_name ?? l.login_id} <span className="font-mono text-xs font-normal text-slate-600">{l.reference_id}</span></div>
                    <div className="mt-1 max-w-xs"><CapacityBar used={l.counts.assigned_customers} limit={l.counts.capacity_limit} label={pt('portal.pf.capacity', 'Capacity')} /></div>
                    {same && <div className="mt-1 text-[11px] font-semibold text-slate-600">{pt('portal.pf.reassign.sameLeader', 'Already the assigned Leader')}</div>}
                    {full && !same && <div className="mt-1 text-[11px] font-semibold text-rose-700">{pt('portal.pf.reassign.leaderFull', 'No free capacity')}</div>}
                  </div>
                </label>
              );
            })}
          </div>
        </fieldset>

        <Field
          label={pt('portal.pf.reassign.reason', 'Reason')}
          required
          hint={`${reasonLen}/${REASON_MAX} - ${pt('portal.pf.reassign.reasonHint', 'at least {n} characters. Stored permanently.', { n: REASON_MIN })}`}
          error={reasonLen > 0 && reasonLen < REASON_MIN ? pt('portal.pf.reassign.reasonShort', 'Enter at least {n} characters.', { n: REASON_MIN }) : undefined}
        >
          <FieldTextarea value={reason} maxLength={REASON_MAX} onChange={(e) => setReason(e.target.value)} rows={3} />
        </Field>

        <Field
          label={pt('portal.pf.reassign.approvalRef', 'Admin approval reference')}
          required
          hint={pt('portal.pf.reassign.approvalHint', 'Ticket or approval note number ({min}-{max} characters).', { min: APPROVAL_REF_MIN, max: APPROVAL_REF_MAX })}
          error={refLen > 0 && refLen < APPROVAL_REF_MIN ? pt('portal.pf.reassign.refShort', 'Enter at least {n} characters.', { n: APPROVAL_REF_MIN }) : undefined}
        >
          <FieldInput value={ref} maxLength={APPROVAL_REF_MAX} onChange={(e) => setRef(e.target.value)} autoComplete="off" />
        </Field>

        <label className="flex items-start gap-2 text-xs text-slate-700">
          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={ack} onChange={(e) => setAck(e.target.checked)} />
          <span>{pt('portal.pf.reassign.ack', 'I confirm this change is approved. It will be recorded permanently and cannot be edited or deleted.')}</span>
        </label>

        {serverError && (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-800">{serverError}</div>
        )}
      </div>
    </Modal>
  );
};
