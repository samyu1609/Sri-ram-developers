import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, Eye, Users, UserPlus } from 'lucide-react';
import {
  Button, DataTable, KpiGrid, LoadingState, ErrorState, ModuleBanner, PageShell, Pagination, usePt,
  type DataColumn, type KpiItem,
} from '@/components/portal';
import { Drawer } from '@/components/common/Drawer';
import {
  CapacityBar, CustomerDetailPanel, CustomerFilters, EMPTY_FILTERS, ExportButtons, KycBadge, OnboardingBar,
  RegistrationBadge, dateOrDash, errMsg, filtersToQuery, hasPerm, rangeInvalid, useDebounced, type FilterState,
} from '@/components/portfolio/PortfolioParts';
import { useAuth } from '@/context/AuthContext';
import { leaderPortfolioApi, MAX_PAGE_SIZE, type CustomerRow } from '@/services/portfolioService';

/**
 * Leader portal - Customer Portfolio.
 * Read-only view of the Leader's OWN assigned customers (max 128). There is no control here to move a
 * customer, add a Leader or see anyone else's customers: those actions do not exist for a Leader on the
 * server either. A customer id from another Leader returns 404, exactly like an unknown id.
 */
export const LeaderPortfolioPage: React.FC = () => {
  const { pt } = usePt();
  const { permissions } = useAuth();
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [openId, setOpenId] = useState<string | null>(null);

  const debouncedQ = useDebounced(filters.q);
  const applied = { ...filters, q: debouncedQ };
  const invalid = rangeInvalid(filters);

  const me = useQuery({ queryKey: ['pf-leader-me'], queryFn: leaderPortfolioApi.me, retry: 0 });
  const list = useQuery({
    queryKey: ['pf-leader-customers', applied, page, pageSize],
    queryFn: () => leaderPortfolioApi.customers({ ...filtersToQuery(applied), page, page_size: pageSize }),
    enabled: !invalid,
    retry: 0,
    placeholderData: (prev) => prev,
  });
  const detail = useQuery({
    queryKey: ['pf-leader-customer', openId],
    queryFn: () => leaderPortfolioApi.customer(openId as string),
    enabled: !!openId,
    retry: 0,
  });

  const update = (next: FilterState) => { setFilters(next); setPage(1); };
  const d = me.data;
  const by = d?.counts.by_status;

  const kpis: KpiItem[] = [
    { id: 'assigned', label: pt('portal.pf.kpi.assigned', 'Assigned customers'), value: d?.counts.assigned_customers ?? 0,
      sub: pt('portal.pf.kpi.ofMax', 'of {max} allowed', { max: d?.counts.capacity_limit ?? 128 }), icon: Users, accent: 'brand' },
    { id: 'approved', label: pt('portal.pf.kpi.approved', 'Approved'), value: by?.APPROVED ?? 0,
      sub: pt('portal.pf.kpi.approvedSub', 'Completed onboarding'), icon: CheckCircle2, accent: 'teal' },
    { id: 'pending', label: pt('portal.pf.kpi.pending', 'In progress'), value: (by?.DRAFT ?? 0) + (by?.PENDING_APPROVAL ?? 0),
      sub: pt('portal.pf.kpi.pendingSub', 'Draft or awaiting Admin'), icon: Clock, accent: 'amber' },
    { id: 'free', label: pt('portal.pf.kpi.free', 'Available capacity'), value: d?.counts.available_capacity ?? 0,
      sub: pt('portal.pf.kpi.freeSub', 'Further customers you can have'), icon: UserPlus, accent: 'blue' },
  ];

  const columns: DataColumn<CustomerRow>[] = [
    { key: 'member_login_id', header: pt('portal.pf.memberId', 'Member ID'), render: (r) => <span className="font-mono text-xs">{r.member_login_id ?? '-'}</span> },
    { key: 'full_name', header: pt('portal.pf.name', 'Name'), render: (r) => <span className="font-semibold text-slate-900">{r.full_name}</span> },
    { key: 'mobile_masked', header: pt('portal.pf.mobile', 'Mobile'), hideBelow: 'sm', render: (r) => <span className="font-mono text-xs">{r.mobile_masked}</span> },
    { key: 'status', header: pt('portal.pf.status', 'Status'), render: (r) => <RegistrationBadge status={r.status} /> },
    { key: 'kyc', header: pt('portal.pf.kyc', 'KYC status'), hideBelow: 'md', render: (r) => <KycBadge status={r.kyc_status} /> },
    { key: 'onboarding', header: pt('portal.pf.onboarding', 'Onboarding progress'), hideBelow: 'lg', width: 170, render: (r) => <OnboardingBar progress={r.onboarding} compact /> },
    { key: 'registered_at', header: pt('portal.pf.registered', 'Registered'), hideBelow: 'lg', render: (r) => dateOrDash(r.registered_at) },
  ];

  if (me.isLoading) return <PageShell><LoadingState label={pt('portal.pf.loading', 'Loading your portfolio')} /></PageShell>;

  return (
    <PageShell>
      <ModuleBanner
        icon={<Users className="h-6 w-6" />}
        title={pt('portal.pf.leader.title', 'My Customer Portfolio')}
        subtitle={pt('portal.pf.leader.subtitle', 'Customers assigned to you for service. Read-only: only Admin can change an assignment.')}
      />

      {me.isError ? (
        <ErrorState message={errMsg(me.error, pt('portal.pf.leader.loadFail', 'Could not load your portfolio.'))} onRetry={() => me.refetch()} />
      ) : (
        <>
          <section className="grid gap-4 md:grid-cols-[1fr_2fr]">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-bold text-slate-500">{pt('portal.onb.ldr.refId', 'Reference ID')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">{d?.reference_id}</div>
              <div className="mt-1 text-sm text-slate-600">{d?.full_name}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <CapacityBar used={d?.counts.assigned_customers ?? 0} limit={d?.counts.capacity_limit ?? 128} />
              <p className="mt-2 text-[11px] text-slate-500">
                {pt('portal.pf.leader.capNote', 'Draft, pending and approved customers count towards the limit. Rejected and withdrawn do not.')}
              </p>
            </div>
          </section>

          <KpiGrid items={kpis} />

          <section className="space-y-3">
            <CustomerFilters value={filters} onChange={update} />
            {hasPerm(permissions, 'portfolio:export_own') && (
              <ExportButtons
                onExport={(f) => leaderPortfolioApi.export(f, filtersToQuery(applied))}
                hint={pt('portal.pf.exportScope', 'Exports your own customers with the filters above.')}
              />
            )}
            <DataTable<CustomerRow>
              columns={columns}
              rows={list.data?.items ?? []}
              rowKey={(r) => r.id}
              loading={list.isLoading}
              error={list.isError ? errMsg(list.error, pt('portal.pf.listFail', 'Could not load customers.')) : null}
              onRetry={() => list.refetch()}
              emptyTitle={pt('portal.pf.leader.empty', 'No customers match')}
              emptyDescription={pt('portal.pf.leader.emptyDesc', 'Change the filters, or share your invitation link from My Customers.')}
              onRowClick={(r) => setOpenId(r.id)}
              actionsHeader={pt('portal.common.actions', 'Actions')}
              actions={(r) => (
                <Button variant="ghost" size="sm" leftIcon={<Eye className="h-3.5 w-3.5" />} onClick={() => setOpenId(r.id)}>
                  {pt('portal.pf.view', 'View')}
                </Button>
              )}
              footer={(
                <Pagination
                  currentPage={page}
                  totalItems={list.data?.meta.total ?? 0}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={(n) => { setPageSize(Math.min(n, MAX_PAGE_SIZE)); setPage(1); }}
                  pageSizeOptions={[10, 20, 50, 100]}
                />
              )}
            />
          </section>
        </>
      )}

      <Drawer
        isOpen={!!openId}
        onClose={() => setOpenId(null)}
        title={detail.data?.full_name ?? pt('portal.pf.detail', 'Customer details')}
        subtitle={detail.data?.member_login_id ?? undefined}
        width="xl"
      >
        {detail.isLoading && <LoadingState bare label={pt('portal.pf.loading', 'Loading')} />}
        {detail.isError && (
          <ErrorState bare message={errMsg(detail.error, pt('portal.pf.detailFail', 'Customer not found.'))} onRetry={() => detail.refetch()} />
        )}
        {detail.data && <CustomerDetailPanel detail={detail.data} />}
      </Drawer>
    </PageShell>
  );
};

export default LeaderPortfolioPage;
