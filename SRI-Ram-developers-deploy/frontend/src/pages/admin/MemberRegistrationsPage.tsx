import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Eye, ShieldAlert, UserCheck, XCircle } from 'lucide-react';
import {
  Button, DataTable, ModuleBanner, Modal, PageShell, Pagination, StatusBadge, usePt, type DataColumn,
} from '@/components/portal';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { AdminMemberPlacementTreePanel } from '@/components/portal/AdminMemberPlacementTreePanel';
import {
  adminMemberRegistrationsApi, REGISTRATION_STATUSES, registrationTone, type AdminRegistration, type RegistrationStatus,
} from '@/services/memberOnboardingService';
import { formatDate, formatDateTime } from '@/utils/formatters';

/**
 * Admin review of Leader-invited member registrations.
 * - Sensitive values (Aadhaar / PAN / bank) arrive MASKED. Full values need the SUPER_ADMIN-only,
 *   audited reveal; they are held in component state only until the modal closes or is hidden.
 * - Rejection requires a reason (>= 5 characters), mirroring the server rule.
 */
export const MemberRegistrationsPage: React.FC = () => {
  const { pt } = usePt();
  const toast = useToast();
  const qc = useQueryClient();
  const { role } = useAuth();
  const [status, setStatus] = useState<RegistrationStatus>('PENDING_APPROVAL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [open, setOpen] = useState<AdminRegistration | null>(null);
  const [mode, setMode] = useState<'view' | 'approve' | 'reject'>('view');
  const [text, setText] = useState('');
  const [revealed, setRevealed] = useState<Record<string, unknown> | null>(null);

  const list = useQuery({
    queryKey: ['admin-member-registrations', status, page, pageSize],
    queryFn: () => adminMemberRegistrationsApi.list({ status, page, page_size: pageSize }),
    retry: 0,
    placeholderData: (prev) => prev,
  });


  const reveal = useMutation({
    mutationFn: () => adminMemberRegistrationsApi.revealSensitive(open!.id),
    onSuccess: (v) => setRevealed(v),
    onError: (e: Error) => toast.error(pt('portal.onb.adm.revealFail', 'Could not reveal the data'), e.message),
  });
  const hideRevealed = () => { setRevealed(null); reveal.reset(); };
  const close = () => { setOpen(null); setMode('view'); setText(''); hideRevealed(); };

  const decide = useMutation({
    mutationFn: async () => {
      if (!open) return null;
      return mode === 'approve' ? adminMemberRegistrationsApi.approve(open.id, text.trim() || undefined) : adminMemberRegistrationsApi.reject(open.id, text.trim());
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['admin-member-registrations'] });
      if (mode === 'approve' && r?.member_login_id) {
        toast.success(pt('portal.onb.adm.approved', 'Approved. Member account activated.'), `${pt('portal.onb.adm.loginId', 'Member Login ID')}: ${r.member_login_id}`);
      } else toast.success(pt('portal.onb.adm.rejected', 'Application rejected.'));
      close();
    },
    onError: (e: Error) => toast.error(pt('portal.onb.adm.failed', 'Could not complete the action'), e.message),
  });

  const columns: DataColumn<AdminRegistration>[] = [
    { key: 'full_name', header: pt('portal.onb.th.name', 'Name'), render: (r) => <span className="font-semibold text-slate-900">{r.full_name}</span> },
    { key: 'contact', header: pt('portal.onb.adm.contact', 'Contact'), hideBelow: 'md', render: (r) => <div className="text-xs"><div>{r.mobile}</div><div className="text-slate-500">{r.email}</div></div> },
    { key: 'leader', header: pt('portal.onb.adm.leader', 'Leader'), hideBelow: 'lg', render: (r) => <span className="font-mono text-xs">{r.leader?.login_id ?? '—'}</span> },
    { key: 'submitted_at', header: pt('portal.onb.adm.submitted', 'Submitted'), hideBelow: 'sm', render: (r) => (r.submitted_at ? formatDateTime(r.submitted_at) : '—') },
    { key: 'status', header: pt('portal.onb.th.status', 'Status'), render: (r) => <StatusBadge status={r.status} tone={registrationTone(r.status)} label={pt(`portal.onb.status.${r.status.toLowerCase()}`, r.status)} /> },
  ];

  const kv = (label: string, value: React.ReactNode) => (
    <div className="min-w-0"><dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-0.5 break-words text-sm text-slate-900">{value ?? '—'}</dd></div>
  );
  const tick = (ok: boolean) => (ok ? pt('portal.onb.adm.yes', 'Verified') : pt('portal.onb.adm.no', 'Not verified'));
  const canDecide = open?.status === 'PENDING_APPROVAL';
  const hasSensitive = !!(open?.aadhaar_masked || open?.pan_masked || open?.bank?.account_masked);
  const reasonOk = mode !== 'reject' || text.trim().length >= 5;

  return (
    <PageShell>
      <ModuleBanner
        icon={<UserCheck className="h-6 w-6" />}
        title={pt('portal.onb.adm.title', 'Member Registration Approvals')}
        subtitle={pt('portal.onb.adm.subtitle', 'Review Leader-invited applications. Approval creates the Member account and Login ID.')}
      />

      <AdminMemberPlacementTreePanel />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label={pt('portal.onb.th.status', 'Status')}>
        {REGISTRATION_STATUSES.map((s) => (
          <button key={s} role="tab" aria-selected={status === s} type="button" onClick={() => { setStatus(s); setPage(1); }}
            className={`rounded-full border px-3 py-1.5 text-xs font-bold ${status === s ? 'border-brand-800 bg-brand-800 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
            {pt(`portal.onb.status.${s.toLowerCase()}`, s)}
          </button>
        ))}
      </div>

      <DataTable<AdminRegistration>
        columns={columns}
        rows={list.data?.items ?? []}
        rowKey={(r) => r.id}
        loading={list.isLoading}
        error={list.isError ? (list.error as Error).message : null}
        onRetry={() => list.refetch()}
        onRowClick={(r) => { setOpen(r); setMode('view'); }}
        emptyTitle={pt('portal.onb.adm.empty', 'No applications in this status')}
        actions={(r) => (
          <Button size="sm" variant="secondary" leftIcon={<Eye className="h-3.5 w-3.5" />} onClick={() => { setOpen(r); setMode('view'); }}>
            {pt('portal.onb.adm.review', 'Review')}
          </Button>
        )}
        actionsHeader={pt('portal.onb.adm.action', 'Action')}
        footer={(
          <Pagination currentPage={page} totalItems={list.data?.total ?? 0} pageSize={pageSize}
            onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(Math.min(n, 100)); setPage(1); }} pageSizeOptions={[10, 20, 50, 100]} />
        )}
      />

      <Modal
        isOpen={!!open}
        onClose={close}
        busy={decide.isPending}
        size="lg"
        title={open ? open.full_name : ''}
        subtitle={open ? pt('portal.onb.adm.modalSub', 'Member registration review') : undefined}
        icon={<UserCheck className="h-5 w-5" />}
        footer={open && canDecide ? (
          mode === 'view' ? (
            <>
              <Button variant="secondary" onClick={close}>{pt('portal.onb.adm.close', 'Close')}</Button>
              <Button variant="danger" leftIcon={<XCircle className="h-4 w-4" />} onClick={() => { setMode('reject'); setText(''); }}>{pt('portal.onb.adm.reject', 'Reject')}</Button>
              <Button variant="primary" leftIcon={<CheckCircle2 className="h-4 w-4" />} onClick={() => { setMode('approve'); setText(''); }}>{pt('portal.onb.adm.approve', 'Approve')}</Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setMode('view')} disabled={decide.isPending}>{pt('portal.onb.adm.back', 'Back')}</Button>
              <Button variant={mode === 'reject' ? 'danger' : 'primary'} isLoading={decide.isPending} disabled={!reasonOk} onClick={() => decide.mutate()}>
                {mode === 'reject' ? pt('portal.onb.adm.confirmReject', 'Confirm rejection') : pt('portal.onb.adm.confirmApprove', 'Confirm approval')}
              </Button>
            </>
          )
        ) : <Button variant="secondary" onClick={close}>{pt('portal.onb.adm.close', 'Close')}</Button>}
      >
        {open && (
          <div className="space-y-5">
            <dl className="grid gap-4 sm:grid-cols-2">
              {kv(pt('portal.onb.th.status', 'Status'), <StatusBadge status={open.status} tone={registrationTone(open.status)} label={pt(`portal.onb.status.${open.status.toLowerCase()}`, open.status)} />)}
              {kv(pt('portal.onb.adm.leader', 'Leader'), open.leader ? `${open.leader.login_id} · ${open.leader.reference_id}` : '—')}
              {kv(pt('portal.onb.adm.dob', 'Date of birth'), open.dob ? formatDate(open.dob) : '—')}
              {kv(pt('portal.onb.adm.parent', 'Father / spouse'), open.father_or_spouse_name)}
              {kv(pt('portal.onb.th.mobile', 'Mobile'), <>{open.mobile} · {tick(open.mobile_verified)}</>)}
              {kv(pt('portal.onb.th.email', 'Email'), <>{open.email} · {tick(open.email_verified)}</>)}
              {kv(pt('portal.onb.adm.address', 'Address'), `${open.address.line1}, ${open.address.city}, ${open.address.state} ${open.address.postal_code}`)}
              {kv(pt('portal.onb.adm.consent', 'Consent'), open.consent.at ? `${pt('portal.onb.adm.privacyV', 'Privacy')} ${open.consent.privacy} · ${pt('portal.onb.adm.termsV', 'Terms')} ${open.consent.terms} · ${formatDateTime(open.consent.at)}` : '—')}
              {open.member_login_id && kv(pt('portal.onb.adm.loginId', 'Member Login ID'), <span className="font-mono">{open.member_login_id}</span>)}
              {open.status_reason && kv(pt('portal.onb.adm.reason', 'Reason'), open.status_reason)}
            </dl>

            {hasSensitive && (
              <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-600"><ShieldAlert className="h-4 w-4" />{pt('portal.onb.adm.sensitive', 'Sensitive details (masked)')}</h3>
                <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                  {open.aadhaar_masked && kv('Aadhaar', <span className="font-mono">{revealed ? String(revealed.aadhaar ?? '') : open.aadhaar_masked}</span>)}
                  {open.pan_masked && kv('PAN', <span className="font-mono">{revealed ? String(revealed.pan ?? '') : open.pan_masked}</span>)}
                  {open.bank?.account_masked && kv(pt('portal.onb.adm.bank', 'Bank account'), <span className="font-mono">{revealed ? String(revealed.bank_account ?? '') : open.bank.account_masked}{open.bank.ifsc ? ` · ${open.bank.ifsc}` : ''}</span>)}
                </dl>
                {role === 'SUPER_ADMIN' ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {revealed ? (
                      <Button size="sm" variant="secondary" onClick={hideRevealed}>{pt('portal.onb.adm.hide', 'Hide full values')}</Button>
                    ) : (
                      <Button size="sm" variant="outline" isLoading={reveal.isPending} onClick={() => reveal.mutate()}>{pt('portal.onb.adm.reveal', 'Reveal full values (audited)')}</Button>
                    )}
                    <span className="text-[11px] text-slate-500">{pt('portal.onb.adm.revealNote', 'Every reveal is recorded in the audit log.')}</span>
                  </div>
                ) : (
                  <p className="mt-3 text-[11px] text-slate-500">{pt('portal.onb.adm.revealOnly', 'Only a Super Admin can reveal full values.')}</p>
                )}
              </section>
            )}

            {mode !== 'view' && (
              <div>
                <label htmlFor="member-decision-text" className="mb-1 block text-xs font-bold text-slate-700">
                  {mode === 'reject' ? pt('portal.onb.adm.reasonLabel', 'Reason for rejection (required, shown to the applicant)') : pt('portal.onb.adm.noteLabel', 'Approval note (optional)')}
                </label>
                <textarea id="member-decision-text" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                {mode === 'reject' && !reasonOk && <p className="mt-1 text-xs text-rose-700">{pt('portal.onb.adm.reasonMin', 'Enter at least 5 characters.')}</p>}
              </div>
            )}
          </div>
        )}
      </Modal>
    </PageShell>
  );
};
