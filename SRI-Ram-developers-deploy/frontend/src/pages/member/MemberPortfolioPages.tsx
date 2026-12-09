import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText, Home, IndianRupee, Receipt, UserRound, Wrench } from 'lucide-react';
import {
  DataTable, ErrorState, LoadingState, ModuleBanner, PageShell, Pagination, StatusBadge, usePt, type DataColumn,
} from '@/components/portal';
import { Tabs } from '@/components/common/Tabs';
import { KycBadge, RegistrationBadge, dateOrDash, errMsg, money } from '@/components/portfolio/PortfolioParts';
import {
  memberPortfolioApi, type MemberBooking, type MemberDocument, type MemberReceipt, type MemberTransaction,
  type PortfolioKycStatus, type RegistrationStatus,
} from '@/services/portfolioService';

const Fact: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="min-w-0">
    <dt className="text-[11px] font-bold text-slate-500">{label}</dt>
    <dd className="mt-0.5 break-words text-sm text-slate-900">{children}</dd>
  </div>
);

/**
 * Member portal - "My Leader". Shows the member's own profile and the name / reference / masked mobile of the
 * Leader who services them. Nothing else about the Leader, and nothing about any other member or any tree.
 */
export const MyLeaderPage: React.FC = () => {
  const { pt } = usePt();
  const q = useQuery({ queryKey: ['pf-member-profile'], queryFn: memberPortfolioApi.profile, retry: 0 });
  const p = q.data;

  return (
    <PageShell>
      <ModuleBanner
        icon={<UserRound className="h-6 w-6" />}
        title={pt('portal.pf.member.leaderTitle', 'My Leader')}
        subtitle={pt('portal.pf.member.leaderSubtitle', 'The Leader assigned to help you, and your own profile.')}
      />
      {q.isLoading && <LoadingState label={pt('portal.pf.loading', 'Loading')} />}
      {q.isError && <ErrorState message={errMsg(q.error, pt('portal.pf.member.loadFail', 'Could not load your profile.'))} onRetry={() => q.refetch()} />}
      {p && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">{pt('portal.pf.member.assignedLeader', 'Your assigned Leader')}</h2>
            {p.assigned_leader ? (
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                <Fact label={pt('portal.pf.name', 'Name')}><span className="font-semibold">{p.assigned_leader.full_name}</span></Fact>
                <Fact label={pt('portal.onb.ldr.refId', 'Reference ID')}><span className="font-mono">{p.assigned_leader.reference_id}</span></Fact>
                <Fact label={pt('portal.pf.mobile', 'Mobile')}><span className="font-mono">{p.assigned_leader.mobile_masked ?? '-'}</span></Fact>
              </dl>
            ) : (
              <p className="mt-3 text-sm text-slate-600">{pt('portal.pf.member.noLeader', 'No Leader is linked to your account. Please contact the office.')}</p>
            )}
            <p className="mt-4 text-[11px] text-slate-500">
              {pt('portal.pf.member.leaderNote', 'Only Admin can change your assigned Leader, and every change is recorded.')}
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">{pt('portal.pf.member.profile', 'My profile')}</h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
              <Fact label={pt('portal.pf.memberId', 'Member ID')}><span className="font-mono">{p.member_login_id}</span></Fact>
              <Fact label={pt('portal.pf.name', 'Name')}>{p.full_name}</Fact>
              <Fact label={pt('portal.pf.email', 'Email')}>{p.email}</Fact>
              <Fact label={pt('portal.pf.mobile', 'Mobile')}>{p.mobile ?? '-'}</Fact>
              <Fact label={pt('portal.pf.status', 'Status')}>
                {['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'WITHDRAWN'].includes(p.status)
                  ? <RegistrationBadge status={p.status as RegistrationStatus} />
                  : <StatusBadge status={p.status} />}
              </Fact>
              <Fact label={pt('portal.pf.kyc', 'KYC status')}>
                {p.kyc_status
                  ? <KycBadge status={p.kyc_status as PortfolioKycStatus} />
                  : <span className="text-slate-400">-</span>}
              </Fact>
              <Fact label={pt('portal.pf.city', 'City / State')}>{[p.city, p.state].filter(Boolean).join(', ') || '-'}</Fact>
              <Fact label={pt('portal.pf.registered', 'Registered')}>{dateOrDash(p.registered_at)}</Fact>
            </dl>
          </section>
        </div>
      )}
    </PageShell>
  );
};

type TabId = 'bookings' | 'transactions' | 'receipts' | 'documents' | 'services';

/** A paged, lazily-loaded list. Each tab only fetches when it is open. */
function PagedTab<T>({ queryKey, fetcher, columns, rowKey, emptyTitle, emptyDescription }: {
  queryKey: string;
  fetcher: (page: number, size: number) => Promise<{ items: T[]; meta: { total: number } }>;
  columns: DataColumn<T>[];
  rowKey: (r: T) => string;
  emptyTitle: string;
  emptyDescription: string;
}) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const q = useQuery({ queryKey: [queryKey, page, size], queryFn: () => fetcher(page, size), retry: 0, placeholderData: (prev) => prev });
  return (
    <DataTable<T>
      columns={columns}
      rows={q.data?.items ?? []}
      rowKey={rowKey}
      loading={q.isLoading}
      error={q.isError ? errMsg(q.error, 'Could not load') : null}
      onRetry={() => q.refetch()}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
      footer={(
        <Pagination currentPage={page} totalItems={q.data?.meta.total ?? 0} pageSize={size}
          onPageChange={setPage} onPageSizeChange={(n) => { setSize(Math.min(n, 100)); setPage(1); }} pageSizeOptions={[10, 20, 50]} />
      )}
    />
  );
}

const ServiceList: React.FC = () => {
  const { pt } = usePt();
  const q = useQuery({ queryKey: ['pf-member-services'], queryFn: memberPortfolioApi.serviceRequests, retry: 0 });
  if (q.isLoading) return <LoadingState bare label={pt('portal.pf.loading', 'Loading')} />;
  if (q.isError) return <ErrorState bare message={errMsg(q.error, pt('portal.pf.listFail', 'Could not load.'))} onRetry={() => q.refetch()} />;
  const s = q.data;
  if (!s) return null;
  const groups: Array<{ id: string; title: string; total: number; rows: Array<{ id: string; name: string; status: string; at: string | null }> }> = [
    { id: 'soil', title: pt('portal.pf.kind.soil_test', 'Soil test'), total: s.soil_tests.total,
      rows: s.soil_tests.items.map((x) => ({ id: x.id, name: x.category ?? '-', status: x.status, at: x.created_at })) },
    { id: 'addon', title: pt('portal.pf.kind.estate_addon', 'Estate add-on'), total: s.estate_addons.total,
      rows: s.estate_addons.items.map((x) => ({ id: x.id, name: x.type ?? '-', status: x.status, at: x.created_at })) },
    { id: 'cons', title: pt('portal.pf.kind.construction', 'Construction'), total: s.construction.total,
      rows: s.construction.items.map((x) => ({ id: x.id, name: x.project_code ?? '-', status: x.status, at: x.created_at })) },
  ];
  if (groups.every((g) => g.total === 0)) {
    return <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{pt('portal.pf.member.noServices', 'You have no service requests yet.')}</p>;
  }
  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <section key={g.id} className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            {g.title}
            <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold tabular-nums">{g.total}</span>
          </h3>
          {g.rows.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">{pt('portal.pf.none', 'Nothing recorded yet.')}</p>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100">
              {g.rows.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">{r.name}</div>
                    <div className="text-slate-500">{dateOrDash(r.at)}</div>
                  </div>
                  <StatusBadge status={r.status} />
                </li>
              ))}
            </ul>
          )}
          {g.total > g.rows.length && (
            <p className="mt-2 text-[11px] text-slate-500">{pt('portal.pf.showingLatest', 'Showing the latest {n} of {total}.', { n: g.rows.length, total: g.total })}</p>
          )}
        </section>
      ))}
    </div>
  );
};

/**
 * Member portal - "My Records": own bookings, transactions, receipts, documents and service requests.
 * Every endpoint takes no id; the server reads the member from the sign-in token.
 */
export const MyRecordsPage: React.FC = () => {
  const { pt } = usePt();
  const [tab, setTab] = useState<TabId>('bookings');

  const bookingCols: DataColumn<MemberBooking>[] = [
    { key: 'booking_number', header: pt('portal.pf.bookingNo', 'Booking'), render: (r) => <span className="font-mono text-xs font-semibold">{r.booking_number}</span> },
    { key: 'plot_number', header: pt('portal.pf.plot', 'Plot'), render: (r) => r.plot_number ?? '-' },
    { key: 'booking_date', header: pt('portal.pf.date', 'Date'), hideBelow: 'sm', render: (r) => dateOrDash(r.booking_date) },
    { key: 'agreed_total_price', header: pt('portal.pf.agreed', 'Agreed price'), align: 'right', hideBelow: 'md', render: (r) => money(r.agreed_total_price) },
    { key: 'total_paid_amount', header: pt('portal.pf.paid', 'Paid'), align: 'right', render: (r) => money(r.total_paid_amount) },
    { key: 'pending_balance', header: pt('portal.pf.balance', 'Balance'), align: 'right', render: (r) => money(r.pending_balance) },
    { key: 'status', header: pt('portal.pf.status', 'Status'), render: (r) => <StatusBadge status={r.status} /> },
  ];
  const txCols: DataColumn<MemberTransaction>[] = [
    { key: 'reference_number', header: pt('portal.pf.reference', 'Reference'), render: (r) => <span className="font-mono text-xs">{r.reference_number ?? '-'}</span> },
    { key: 'type', header: pt('portal.pf.type', 'Type'), render: (r) => r.type },
    { key: 'amount', header: pt('portal.pf.amount', 'Amount'), align: 'right', render: (r) => money(r.amount) },
    { key: 'receipt_number', header: pt('portal.pf.receipt', 'Receipt'), hideBelow: 'sm', render: (r) => <span className="font-mono text-xs">{r.receipt_number ?? '-'}</span> },
    { key: 'created_at', header: pt('portal.pf.date', 'Date'), hideBelow: 'md', render: (r) => dateOrDash(r.created_at) },
    { key: 'status', header: pt('portal.pf.status', 'Status'), render: (r) => <StatusBadge status={r.status} /> },
  ];
  const receiptCols: DataColumn<MemberReceipt>[] = [
    { key: 'receipt_number', header: pt('portal.pf.receipt', 'Receipt'), render: (r) => <span className="font-mono text-xs font-semibold">{r.receipt_number ?? '-'}</span> },
    { key: 'amount', header: pt('portal.pf.amount', 'Amount'), align: 'right', render: (r) => money(r.amount) },
    { key: 'stage', header: pt('portal.pf.stage', 'Stage'), hideBelow: 'sm', render: (r) => r.stage ?? '-' },
    { key: 'method', header: pt('portal.pf.method', 'Method'), hideBelow: 'md', render: (r) => r.method ?? '-' },
    { key: 'payment_date', header: pt('portal.pf.date', 'Date'), render: (r) => dateOrDash(r.payment_date) },
  ];
  const docCols: DataColumn<MemberDocument>[] = [
    { key: 'title', header: pt('portal.pf.docTitle', 'Document'), render: (r) => <span className="font-semibold text-slate-900">{r.title}</span> },
    { key: 'document_type', header: pt('portal.pf.type', 'Type'), hideBelow: 'sm', render: (r) => r.document_type },
    { key: 'document_date', header: pt('portal.pf.date', 'Date'), hideBelow: 'md', render: (r) => dateOrDash(r.document_date ?? r.created_at) },
    { key: 'verification_status', header: pt('portal.pf.verification', 'Verification'), render: (r) => <StatusBadge status={r.verification_status} /> },
  ];

  return (
    <PageShell>
      <ModuleBanner
        icon={<FileText className="h-6 w-6" />}
        title={pt('portal.pf.member.recordsTitle', 'My Records')}
        subtitle={pt('portal.pf.member.recordsSubtitle', 'Your own bookings, payments, receipts, documents and service requests.')}
      />
      <Tabs
        activeTab={tab}
        onChange={(id) => setTab(id as TabId)}
        tabs={[
          { id: 'bookings', label: pt('portal.pf.tab.bookings', 'Bookings'), icon: <Home className="h-4 w-4" /> },
          { id: 'transactions', label: pt('portal.pf.tab.transactions', 'Transactions'), icon: <IndianRupee className="h-4 w-4" /> },
          { id: 'receipts', label: pt('portal.pf.tab.receipts', 'Receipts'), icon: <Receipt className="h-4 w-4" /> },
          { id: 'documents', label: pt('portal.pf.tab.documents', 'Documents'), icon: <FileText className="h-4 w-4" /> },
          { id: 'services', label: pt('portal.pf.tab.services', 'Service requests'), icon: <Wrench className="h-4 w-4" /> },
        ]}
      />
      <div role="tabpanel" className="space-y-3">
        {tab === 'bookings' && (
          <PagedTab<MemberBooking> queryKey="pf-m-bookings" fetcher={memberPortfolioApi.bookings} columns={bookingCols} rowKey={(r) => r.id}
            emptyTitle={pt('portal.pf.member.noBookings', 'No bookings yet')} emptyDescription={pt('portal.pf.member.noBookingsDesc', 'Your plot bookings will appear here.')} />
        )}
        {tab === 'transactions' && (
          <PagedTab<MemberTransaction> queryKey="pf-m-tx" fetcher={memberPortfolioApi.transactions} columns={txCols} rowKey={(r) => r.id}
            emptyTitle={pt('portal.pf.member.noTx', 'No transactions yet')} emptyDescription={pt('portal.pf.member.noTxDesc', 'Verified payments will appear here.')} />
        )}
        {tab === 'receipts' && (
          <PagedTab<MemberReceipt> queryKey="pf-m-receipts" fetcher={memberPortfolioApi.receipts} columns={receiptCols} rowKey={(r) => r.id}
            emptyTitle={pt('portal.pf.member.noReceipts', 'No receipts yet')} emptyDescription={pt('portal.pf.member.noReceiptsDesc', 'A receipt is issued once a payment is verified.')} />
        )}
        {tab === 'documents' && (
          <>
            <p className="text-xs text-slate-600">{pt('portal.pf.member.docNote', 'This list shows your own documents and their verification status. File downloads are not available on this page.')}</p>
            <PagedTab<MemberDocument> queryKey="pf-m-docs" fetcher={memberPortfolioApi.documents} columns={docCols} rowKey={(r) => r.id}
              emptyTitle={pt('portal.pf.member.noDocs', 'No documents yet')} emptyDescription={pt('portal.pf.member.noDocsDesc', 'Documents linked to your profile and bookings will appear here.')} />
          </>
        )}
        {tab === 'services' && <ServiceList />}
      </div>
    </PageShell>
  );
};
