import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Clock3, GitFork, Search, Users } from 'lucide-react';
import { Button, LoadingState, ModuleBanner, PageShell } from '@/components/portal';
import { Modal } from '@/components/ui/Modal';
import { referralsApi } from '@/services/api';
import { NetworkTree } from '@/components/tree/NetworkTree';
import { useAuth } from '@/context/AuthContext';
import { normalizeRole } from '@/services/permissionService';
import { usePt } from '@/components/portal/i18n';

const PAGE_SIZE = 25;

export const NetworkBrowserPage: React.FC = () => {
  const { tx } = usePt();
  const { role, user } = useAuth();
  const currentRole = normalizeRole(role || user?.role);
  const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(currentRole);
  const isLeader = ['LEADER', 'RERA_AGENT'].includes(currentRole);
  const isMember = ['MEMBER', 'CUSTOMER'].includes(currentRole);
  const [leaderId, setLeaderId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [leaderSearch, setLeaderSearch] = useState('');
  const [status, setStatus] = useState('');
  const [appliedFilters, setAppliedFilters] = useState({ leader_id: '', member_id: '', reference_id: '', status: '', search: '' });
  const [parentId, setParentId] = useState('');
  const [breadcrumbs, setBreadcrumbs] = useState<Array<{ id: string; name: string }>>([]);
  const [skip, setSkip] = useState(0);
  const [historyTarget, setHistoryTarget] = useState('');

  const params = useMemo(() => ({
    ...appliedFilters,
    ...(parentId ? { parent_id: parentId } : {}),
    skip,
    limit: PAGE_SIZE,
  }), [appliedFilters, parentId, skip]);
  const { data: response, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['scopedNetwork', params, currentRole],
    queryFn: () => referralsApi.getNetwork(params),
    enabled: !isMember,
    retry: 0,
  });
  const { data: historyResponse, isLoading: historyLoading } = useQuery({
    queryKey: ['networkApprovalHistory', historyTarget],
    queryFn: () => referralsApi.getNetworkHistory(historyTarget),
    enabled: Boolean(historyTarget),
    retry: 0,
  });

  const memberQuery = useQuery({
    queryKey: ['memberScopedNetwork', skip],
    queryFn: () => referralsApi.getNetwork({ limit: PAGE_SIZE, skip }),
    enabled: isMember,
    retry: 0,
  });

  const data: any = (isMember ? memberQuery.data : response)?.data || {};
  const items: any[] = data.items || [];
  const adminRoots: any[] = data.leaders || [];
  const total = Number(data.total || 0);
  const loading = isMember ? memberQuery.isLoading : isLoading;
  const failure = isMember ? memberQuery.error : error;
  const hasFilters = Object.values(appliedFilters).some(Boolean);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setParentId(''); setBreadcrumbs([]); setSkip(0);
    setAppliedFilters({ leader_id: isAdmin ? leaderId.trim() : '', member_id: isAdmin ? memberId.trim() : '', reference_id: isAdmin ? referenceId.trim() : '', status, search: isLeader ? leaderSearch.trim() : '' });
  };

  const expand = (node: any) => {
    if (!node.has_children) return;
    setBreadcrumbs((old) => [...old, { id: node.id, name: node.name || node.member_id || node.leader_id }]);
    setParentId(node.id); setSkip(0);
  };
  const goToCrumb = (index: number) => {
    const next = breadcrumbs.slice(0, index + 1);
    setBreadcrumbs(next); setParentId(next[index]?.id || ''); setSkip(0);
  };
  const clearFilters = () => {
    setLeaderId(''); setMemberId(''); setReferenceId(''); setLeaderSearch(''); setStatus('');
    setAppliedFilters({ leader_id: '', member_id: '', reference_id: '', status: '', search: '' });
    setParentId(''); setBreadcrumbs([]); setSkip(0);
  };

  const NodeRow = ({ node, kind }: { node: any; kind: 'LEADER' | 'MEMBER' }) => (
    <div className="flex flex-col gap-3 rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-emerald-950">{node.name || node.agency_name || tx('Applicant')}</span>
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${node.status === 'APPROVED' || node.status === 'VERIFIED' || node.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-900' : node.status === 'REJECTED' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900'}`}>{node.status || 'PENDING'}</span>
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
          {kind === 'LEADER' ? <span>{tx('Leader ID:')} {node.leader_id || tx('Assigned on approval')}</span> : <><span>{tx('Member ID:')} {node.member_id}</span><span>{tx('Leader review:')} {node.leader_review_status}</span><span>{tx('Admin KYC:')} {node.kyc_status}</span></>}
          {node.reference_id && <span>{tx('Reference:')} {node.reference_id}</span>}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {node.reference_id && <Button size="sm" variant="outline" onClick={() => setHistoryTarget(node.reference_id)}><Clock3 className="mr-1 h-3.5 w-3.5" />{tx('History')}</Button>}
        {node.has_children && <Button size="sm" onClick={() => expand(node)}><ChevronRight className="mr-1 h-3.5 w-3.5" />{tx('Expand')}</Button>}
      </div>
    </div>
  );

  return <PageShell>
    <ModuleBanner icon={<GitFork className="h-6 w-6" />} title={tx('Sri Ram City Network')} subtitle={isAdmin ? tx('Search and navigate the authorized company hierarchy.') : isLeader ? tx('Browse only referrals assigned to your Leader account.') : tx('View your sponsor and direct referral relationships.')} />
    {(isAdmin || isLeader) && <NetworkTree scope={isAdmin ? 'admin' : 'leader'} />}
    {isAdmin && <form onSubmit={submitSearch} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
      <input aria-label={tx('Leader ID filter')} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder={tx('Leader ID')} value={leaderId} onChange={(e) => setLeaderId(e.target.value)} />
      <input aria-label={tx('Member ID search')} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder={tx('Member ID')} value={memberId} onChange={(e) => setMemberId(e.target.value)} />
      <input aria-label={tx('Reference ID search')} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder={tx('Reference ID')} value={referenceId} onChange={(e) => setReferenceId(e.target.value)} />
      <select aria-label={tx('Network status filter')} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">{tx('All statuses')}</option><option value="PENDING">{tx('Pending')}</option><option value="APPROVED">{tx('Approved')}</option><option value="REJECTED">{tx('Rejected')}</option></select>
      <div className="flex gap-2"><Button type="submit" className="flex-1"><Search className="mr-1 h-4 w-4" />{tx('Search')}</Button><Button type="button" variant="outline" onClick={clearFilters}>{tx('Clear')}</Button></div>
    </form>}
    {isLeader && <form onSubmit={submitSearch} className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row"><input aria-label={tx('Search own member network')} className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder={tx('Search your Member ID or Reference ID')} value={leaderSearch} onChange={(e) => setLeaderSearch(e.target.value)} /><select aria-label={tx('Own network status')} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">{tx('All statuses')}</option><option value="PENDING">{tx('Pending')}</option><option value="APPROVED">{tx('Approved')}</option><option value="REJECTED">{tx('Rejected')}</option></select><Button type="submit"><Search className="mr-1 h-4 w-4" />{tx('Search')}</Button></form>}
    {breadcrumbs.length > 0 && <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600"><button className="font-bold text-emerald-800" onClick={() => { setParentId(''); setBreadcrumbs([]); setSkip(0); }}>{tx('Network root')}</button>{breadcrumbs.map((crumb, i) => <React.Fragment key={crumb.id}><ChevronRight className="h-3 w-3" /><button className="font-bold text-emerald-800" onClick={() => goToCrumb(i)}>{crumb.name}</button></React.Fragment>)}</div>}
    {(loading || isFetching || memberQuery.isFetching) && <LoadingState label={tx('Loading authorized network records…')} />}
    {failure && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{tx('Could not load this network. Check your access and try again.')} <button className="ml-2 underline" onClick={() => isMember ? memberQuery.refetch() : refetch()}>{tx('Retry')}</button></div>}
    {!loading && !failure && isMember && <div className="space-y-4">
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><div className="text-xs font-bold uppercase text-emerald-800">{tx('Your sponsor')}</div>{data.sponsor ? <NodeRow node={data.sponsor} kind={data.sponsor.leader_id ? 'LEADER' : 'MEMBER'} /> : <p className="mt-2 text-sm text-slate-600">{tx('No sponsor relationship is recorded.')}</p>}</div>
      <div className="space-y-3"><h2 className="flex items-center gap-2 text-sm font-black text-emerald-950"><Users className="h-4 w-4" />{tx('Your direct referrals ({n})', { n: data.total || 0 })}</h2>{(data.direct_referrals || []).map((node: any) => <NodeRow key={node.id} node={node} kind="MEMBER" />)}{!data.direct_referrals?.length && <p className="rounded-xl bg-white p-5 text-sm text-slate-500">{tx('No direct referrals are recorded.')}</p>}{Number(data.total || 0) > PAGE_SIZE && <div className="flex items-center justify-between rounded-xl bg-white p-3 text-xs text-slate-600"><span>{tx('{from}–{to} of {total}', { from: skip + 1, to: Math.min(skip + PAGE_SIZE, Number(data.total)), total: data.total })}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={skip === 0} onClick={() => setSkip(Math.max(0, skip - PAGE_SIZE))}><ChevronLeft className="h-4 w-4" />{tx('Previous')}</Button><Button size="sm" variant="outline" disabled={skip + PAGE_SIZE >= Number(data.total)} onClick={() => setSkip(skip + PAGE_SIZE)}>{tx('Next')}<ChevronRight className="h-4 w-4" /></Button></div></div>}</div>
    </div>}
    {!loading && !failure && !isMember && <div className="space-y-3">
      {isAdmin && !hasFilters && !parentId && adminRoots.map((node) => <NodeRow key={node.id} node={node} kind="LEADER" />)}
      {items.map((node) => <NodeRow key={node.id} node={node} kind="MEMBER" />)}
      {!items.length && !adminRoots.length && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">{tx('No network nodes match the current search.')}</div>}
      <div className="flex items-center justify-between rounded-xl bg-white p-3 text-xs text-slate-600"><span>{total ? tx('{from}–{to} of {total}', { from: skip + 1, to: Math.min(skip + PAGE_SIZE, total), total }) : tx('No records')}{isFetching ? ` · ${tx('Loading…')}` : ''}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={skip === 0} onClick={() => setSkip(Math.max(0, skip - PAGE_SIZE))}><ChevronLeft className="h-4 w-4" />{tx('Previous')}</Button><Button size="sm" variant="outline" disabled={skip + PAGE_SIZE >= total} onClick={() => setSkip(skip + PAGE_SIZE)}>{tx('Next')}<ChevronRight className="h-4 w-4" /></Button></div></div>
    </div>}
    <Modal isOpen={Boolean(historyTarget)} onClose={() => setHistoryTarget('')} title={tx('Network approval history')}>
      {historyLoading ? <LoadingState /> : <div className="space-y-3">{(historyResponse?.data || []).map((item: any, index: number) => <div key={`${item.stage}-${index}`} className="rounded-xl border border-slate-200 p-3"><div className="flex justify-between gap-3 text-sm font-bold"><span>{item.stage}</span><span>{item.decision}</span></div>{item.reason && <p className="mt-1 text-xs text-slate-600">{item.reason}</p>}<p className="mt-1 text-[11px] text-slate-500">{item.created_at ? new Date(item.created_at).toLocaleString() : ''}</p></div>)}{!historyResponse?.data?.length && <p className="text-sm text-slate-600">{tx('No approval history is recorded.')}</p>}</div>}
    </Modal>
  </PageShell>;
};

export default NetworkBrowserPage;
