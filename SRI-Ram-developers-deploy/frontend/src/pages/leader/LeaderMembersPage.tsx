import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, Copy, Link2, MessageCircle, RefreshCw, Users, UserPlus } from 'lucide-react';
import {
  ConfirmModal, DataTable, KpiGrid, ModuleBanner, PageShell, Pagination, StatusBadge, usePt,
  type DataColumn, type KpiItem,
} from '@/components/portal';
import { QrCode } from '@/components/common/QrCode';
import { MemberPlacementTreePanel } from '@/components/portal/MemberPlacementTreePanel';
import { useToast } from '@/context/ToastContext';
import {
  leaderMembersApi, REGISTRATION_STATUSES, registrationTone, type LeaderMemberRow, type RegistrationStatus,
} from '@/services/memberOnboardingService';
import { formatDate } from '@/utils/formatters';

/**
 * Leader portal - "My Customers". Shows the Leader's own Login ID / Reference ID, the shareable
 * invitation link + QR, capacity counters and ONLY the Leader's own assigned customer records.
 * The server derives the Leader from the signed-in account; no Leader ID is ever sent from here.
 * Invitations and registrations earn no commission or reward - nothing on this page implies otherwise.
 */
export const LeaderMembersPage: React.FC = () => {
  const { pt } = usePt();
  const toast = useToast();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [status, setStatus] = useState<RegistrationStatus | ''>('');
  const [confirmRotate, setConfirmRotate] = useState(false);

  const dash = useQuery({ queryKey: ['leader-onboarding-dashboard'], queryFn: leaderMembersApi.dashboard, retry: 0 });
  const list = useQuery({
    queryKey: ['leader-onboarding-members', page, pageSize, status],
    queryFn: () => leaderMembersApi.list({ page, page_size: pageSize, status }),
    retry: 0,
    placeholderData: (prev) => prev,
  });

  const rotate = useMutation({
    mutationFn: leaderMembersApi.rotateInvitation,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leader-onboarding-dashboard'] });
      toast.success(pt('portal.onb.ldr.rotated', 'New link issued. The old link no longer works.'));
    },
    onError: (e: Error) => toast.error(pt('portal.onb.ldr.rotateFail', 'Could not issue a new link'), e.message),
  });

  const d = dash.data;
  const link = d?.invitation_link;

  const copy = async (text: string, okMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(okMsg);
    } catch {
      toast.error(pt('portal.onb.ldr.copyFail', 'Copy is not available in this browser. Select the text and copy it manually.'));
    }
  };

  const kpis: KpiItem[] = [
    { id: 'assigned', label: pt('portal.onb.ldr.assigned', 'Assigned customers'), value: d?.assigned_customers ?? 0,
      sub: pt('portal.onb.ldr.assignedSub', 'of {max} allowed', { max: d?.capacity_limit ?? 128 }), icon: Users, accent: 'brand' },
    { id: 'verified', label: pt('portal.onb.ldr.verified', 'Verified customers'), value: d?.verified_customers ?? 0,
      sub: pt('portal.onb.ldr.verifiedSub', 'Approved by Admin'), icon: CheckCircle2, accent: 'teal' },
    { id: 'pending', label: pt('portal.onb.ldr.pending', 'Pending registrations'), value: d?.pending_registrations ?? 0,
      sub: pt('portal.onb.ldr.pendingSub', 'In progress or awaiting Admin/KYC'), icon: Clock, accent: 'amber' },
    { id: 'capacity', label: pt('portal.onb.ldr.capacity', 'Available capacity'), value: d?.available_capacity ?? 0,
      sub: pt('portal.onb.ldr.capacitySub', 'Further customers you can add'), icon: UserPlus, accent: 'blue' },
  ];

  const columns: DataColumn<LeaderMemberRow>[] = [
    { key: 'full_name', header: pt('portal.onb.th.name', 'Name'), render: (r) => <span className="font-semibold text-slate-900">{r.full_name}</span> },
    { key: 'mobile_masked', header: pt('portal.onb.th.mobile', 'Mobile'), hideBelow: 'sm', render: (r) => <span className="font-mono text-xs">{r.mobile_masked}</span> },
    { key: 'email_masked', header: pt('portal.onb.th.email', 'Email'), hideBelow: 'md', render: (r) => <span className="font-mono text-xs">{r.email_masked}</span> },
    {
      key: 'verif', header: pt('portal.onb.th.verif', 'Mobile / Email verified'), hideBelow: 'lg',
      render: (r) => <span className="text-xs">{r.mobile_verified ? '✓' : '—'} / {r.email_verified ? '✓' : '—'}</span>,
    },
    { key: 'status', header: pt('portal.onb.th.status', 'Status'), render: (r) => <StatusBadge status={r.status} tone={registrationTone(r.status)} label={pt(`portal.onb.status.${r.status.toLowerCase()}`, r.status)} /> },
    { key: 'member_login_id', header: pt('portal.onb.th.memberId', 'Member Login ID'), render: (r) => <span className="font-mono text-xs">{r.member_login_id ?? '—'}</span> },
    { key: 'created_at', header: pt('portal.onb.th.created', 'Started'), hideBelow: 'lg', render: (r) => (r.created_at ? formatDate(r.created_at) : '—') },
  ];

  return (
    <PageShell>
      <ModuleBanner
        icon={<Users className="h-6 w-6" />}
        title={pt('portal.onb.ldr.title', 'My Customers')}
        subtitle={pt('portal.onb.ldr.subtitle', 'Invite customers with your secure link and track your own assigned records.')}
      />

      {dash.isError ? (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {(dash.error as Error)?.message || pt('portal.onb.ldr.loadFail', 'Could not load your onboarding dashboard.')}
        </div>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{pt('portal.onb.ldr.loginId', 'Leader Login ID')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">{d?.login_id ?? '…'}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{pt('portal.onb.ldr.refId', 'Reference ID')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">{d?.reference_id ?? '…'}</div>
            </div>
          </section>

          <KpiGrid items={kpis} />
          <MemberPlacementTreePanel />

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900"><Link2 className="h-4 w-4" />{pt('portal.onb.ldr.linkTitle', 'Your invitation link')}</h2>
            {d && d.status !== 'ACTIVE' ? (
              <p role="alert" className="mt-3 text-sm text-amber-800">{pt('portal.onb.ldr.inactive', 'Your Leader account is not active, so invitations are unavailable.')}</p>
            ) : link ? (
              <div className="mt-3 grid gap-5 md:grid-cols-[1fr_auto]">
                <div className="min-w-0 space-y-3">
                  <input
                    readOnly
                    value={link}
                    aria-label={pt('portal.onb.ldr.linkTitle', 'Your invitation link')}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => copy(link, pt('portal.onb.ldr.copied', 'Link copied'))}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50">
                      <Copy className="h-3.5 w-3.5" />{pt('portal.onb.ldr.copy', 'Copy link')}
                    </button>
                    <a href={`https://wa.me/?text=${encodeURIComponent(pt('portal.onb.ldr.waText', 'Join SRI Ram Developers using my invitation link: {link}', { link }))}`}
                      target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">
                      <MessageCircle className="h-3.5 w-3.5" />{pt('portal.onb.ldr.wa', 'Share on WhatsApp')}
                    </a>
                    <button type="button" onClick={() => setConfirmRotate(true)} disabled={rotate.isPending}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50">
                      <RefreshCw className="h-3.5 w-3.5" />{pt('portal.onb.ldr.rotate', 'Issue new link')}
                    </button>
                  </div>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600">
                    {d?.expires_at && <li>{pt('portal.onb.ldr.expires', 'Link valid until {date}', { date: formatDate(d.expires_at) })}</li>}
                    <li>{pt('portal.onb.ldr.rule1', 'Each applicant verifies their own mobile and email and sets their own password; the Admin then approves.')}</li>
                    <li>{pt('portal.onb.ldr.rule2', 'Maximum {max} customers per Leader. Invitations and registrations do not earn any commission or reward.', { max: d?.capacity_limit ?? 128 })}</li>
                    <li>{pt('portal.onb.ldr.rule3', 'If the link is shared by mistake, issue a new link; the old one stops working immediately.')}</li>
                  </ul>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <QrCode value={link} size={176} label={pt('portal.onb.ldr.qrLabel', 'QR code for your invitation link')} className="rounded-lg border border-slate-200" />
                  <span className="text-[11px] text-slate-500">{pt('portal.onb.ldr.qrHint', 'Scan to open the registration form')}</span>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">{pt('portal.onb.ldr.loading', 'Loading…')}</p>
            )}
          </section>
        </>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">{pt('portal.onb.ldr.listTitle', 'My assigned customers')}</h2>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            {pt('portal.onb.th.status', 'Status')}
            <select value={status} onChange={(e) => { setStatus(e.target.value as RegistrationStatus | ''); setPage(1); }}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs">
              <option value="">{pt('portal.onb.filter.all', 'All')}</option>
              {REGISTRATION_STATUSES.map((s) => <option key={s} value={s}>{pt(`portal.onb.status.${s.toLowerCase()}`, s)}</option>)}
            </select>
          </label>
        </div>
        <DataTable<LeaderMemberRow>
          columns={columns}
          rows={list.data?.items ?? []}
          rowKey={(r) => r.id}
          loading={list.isLoading}
          error={list.isError ? (list.error as Error).message : null}
          onRetry={() => list.refetch()}
          emptyTitle={pt('portal.onb.ldr.empty', 'No customers yet')}
          emptyDescription={pt('portal.onb.ldr.emptyDesc', 'Share your invitation link or QR code to start.')}
          footer={(
            <Pagination currentPage={page} totalItems={list.data?.total ?? 0} pageSize={pageSize}
              onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(Math.min(n, 100)); setPage(1); }} pageSizeOptions={[10, 20, 50, 100]} />
          )}
        />
      </section>

      <ConfirmModal
        isOpen={confirmRotate}
        type="warning"
        title={pt('portal.onb.ldr.rotateTitle', 'Issue a new invitation link?')}
        message={pt('portal.onb.ldr.rotateMsg', 'The current link and QR code will stop working immediately. Applicants already registering keep their progress.')}
        confirmLabel={pt('portal.onb.ldr.rotate', 'Issue new link')}
        busy={rotate.isPending}
        onConfirm={() => rotate.mutateAsync()}
        onClose={() => setConfirmRotate(false)}
      />
    </PageShell>
  );
};
