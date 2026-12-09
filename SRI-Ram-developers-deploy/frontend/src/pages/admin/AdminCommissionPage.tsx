import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, BellRing, ShieldAlert } from 'lucide-react';
import { Button, ErrorState, LoadingState, ModuleBanner, PageShell, usePt } from '@/components/portal';
import { Panel } from '@/components/dashboard/DashKit';
import { LandTable, StageCard, money } from '@/components/leader/OpsParts';
import { LeaderPicker } from '@/components/leader/LeaderPicker';
import { leaderOpsApi, type Commission } from '@/services/leaderOpsService';
import { insightsApi } from '@/services/insightsService';
import { useAuth } from '@/context/AuthContext';
import { normalizeRole } from '@/services/permissionService';

type Tab = 'commission' | 'leader' | 'notices';
const errText = (e: unknown, fb: string) => (e instanceof Error && e.message ? e.message : fb);
const inputCls = 'rounded-lg border border-slate-300 px-3 py-2 text-sm';

const EnginePanel: React.FC<{ isSuper: boolean }> = ({ isSuper }) => {
  const { pt } = usePt();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['commission-engine'], queryFn: leaderOpsApi.engine, retry: 0 });
  const [ref, setRef] = useState(''); const [who, setWho] = useState(''); const [note, setNote] = useState(''); const [why, setWhy] = useState('');
  const [msg, setMsg] = useState('');
  const done = () => { setMsg(''); qc.invalidateQueries({ queryKey: ['commission-engine'] }); };
  const sign = useMutation({ mutationFn: () => leaderOpsApi.signoff(ref, who, note), onSuccess: done, onError: (e) => setMsg(errText(e, 'Failed')) });
  const revoke = useMutation({ mutationFn: () => leaderOpsApi.revokeSignoff(why), onSuccess: () => { setWhy(''); done(); }, onError: (e) => setMsg(errText(e, 'Failed')) });
  if (q.isLoading) return <LoadingState bare label={pt('portal.pf.loading', 'Loading')} />;
  if (q.isError || !q.data) return <ErrorState bare message={errText(q.error, 'Could not load')} onRetry={() => q.refetch()} />;
  const s = q.data;
  return (
    <Panel title={pt('portal.ops.engine.title', 'Commission engine')} hint={pt('portal.ops.engine.hint', 'Off until the server switch is on AND a written legal sign-off is recorded.')}>
      <div className={`mb-3 flex items-start gap-2 rounded-lg px-3 py-2 text-sm ${s.enabled ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{s.enabled ? pt('portal.ops.engine.on', 'Active. Signed off: {r} by {n}.', { r: s.signoff?.reference ?? '', n: s.signoff?.signed_by_name ?? '' }) : s.blocked_reason}</span>
      </div>
      <p className="mb-3 text-xs text-slate-600">{pt('portal.ops.engine.rule', 'Rule: {r}% of the agreed plot price, single level, only after {m}% is paid, TDS {t}%. Never on joining fees or recruiting.', { r: s.rate_percent, m: s.min_paid_percent, t: s.tds_percent })}</p>
      {isSuper ? (
        s.signoff ? (
          <div className="flex flex-wrap items-center gap-2">
            <input className={`${inputCls} min-w-[260px]`} placeholder={pt('portal.ops.engine.why', 'Reason to revoke (10+ characters)')} value={why} onChange={(e) => setWhy(e.target.value)} />
            <Button variant="danger" size="sm" isLoading={revoke.isPending} disabled={why.trim().length < 10} onClick={() => revoke.mutate()}>{pt('portal.ops.engine.revoke', 'Revoke sign-off')}</Button>
          </div>
        ) : (
          <div className="grid gap-2 md:grid-cols-3">
            <input className={inputCls} placeholder={pt('portal.ops.engine.ref', 'Opinion / letter reference')} value={ref} onChange={(e) => setRef(e.target.value)} />
            <input className={inputCls} placeholder={pt('portal.ops.engine.who', 'Advocate / firm who signed')} value={who} onChange={(e) => setWho(e.target.value)} />
            <input className={inputCls} placeholder={pt('portal.ops.engine.note', 'Note (optional)')} value={note} onChange={(e) => setNote(e.target.value)} />
            <div><Button size="sm" isLoading={sign.isPending} disabled={ref.trim().length < 3 || who.trim().length < 3} onClick={() => sign.mutate()}>{pt('portal.ops.engine.record', 'Record legal sign-off')}</Button></div>
          </div>
        )
      ) : <p className="text-xs text-slate-500">{pt('portal.ops.engine.superOnly', 'Only a Super Admin can record or revoke the sign-off.')}</p>}
      {msg && <p className="mt-2 text-sm text-rose-700">{msg}</p>}
    </Panel>
  );
};

const CommissionList: React.FC = () => {
  const { pt } = usePt();
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const [bookingId, setBookingId] = useState('');
  const [payRef, setPayRef] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const list = useQuery({ queryKey: ['admin-commissions', status], queryFn: () => leaderOpsApi.commissions({ status, page: 1, page_size: 50 }), retry: 0 });
  const preview = useQuery({ queryKey: ['commission-preview', bookingId], queryFn: () => leaderOpsApi.preview(bookingId), enabled: /^[0-9a-f-]{36}$/i.test(bookingId.trim()), retry: 0 });
  const refresh = () => { setMsg(''); qc.invalidateQueries({ queryKey: ['admin-commissions'] }); };
  const calc = useMutation({ mutationFn: () => leaderOpsApi.calculate(bookingId.trim()), onSuccess: () => { setBookingId(''); refresh(); }, onError: (e) => setMsg(errText(e, 'Failed')) });
  const act = useMutation({
    mutationFn: (a: { c: Commission; d: 'APPROVE' | 'PAY' | 'REJECT'; reason?: string }) =>
      leaderOpsApi.decide(a.c.id, a.d, { payout_reference: payRef[a.c.id], reason: a.reason }),
    onSuccess: refresh, onError: (e) => setMsg(errText(e, 'Failed')),
  });
  const reject = (c: Commission) => { const reason = window.prompt(pt('portal.ops.comm.rejectWhy', 'Reason to reject (10+ characters)')); if (reason) act.mutate({ c, d: 'REJECT', reason }); };

  return (
    <Panel title={pt('portal.ops.comm.admin', 'Leader commissions')} hint={pt('portal.ops.comm.adminHint', 'A different Admin must approve. Approve and pay are blocked while the Leader has a missed-meeting hold.')}
      action={<select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">{pt('portal.team.filter.all', 'All')}</option>{['CALCULATED', 'APPROVED', 'PAID', 'REJECTED'].map((s) => <option key={s}>{s}</option>)}</select>}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input className={`${inputCls} min-w-[300px] font-mono text-xs`} placeholder={pt('portal.ops.comm.bookingId', 'Booking ID to calculate')} value={bookingId} onChange={(e) => setBookingId(e.target.value)} />
        <Button size="sm" isLoading={calc.isPending} disabled={!preview.data?.possible} onClick={() => calc.mutate()}>{pt('portal.ops.comm.calc', 'Calculate')}</Button>
        {preview.data && <span className="text-xs text-slate-600">{preview.data.possible ? `${preview.data.booking_number}: ${money(preview.data.gross_amount)} − TDS ${money(preview.data.tds_amount)} = ${money(preview.data.net_amount)}` : preview.data.problems.join(' ')}</span>}
      </div>
      {msg && <p className="mb-2 text-sm text-rose-700">{msg}</p>}
      {list.isLoading && <LoadingState bare label={pt('portal.pf.loading', 'Loading')} />}
      {list.isError && <ErrorState bare message={errText(list.error, 'Could not load')} onRetry={() => list.refetch()} />}
      {list.data && list.data.items.length === 0 && <p className="py-6 text-center text-sm text-slate-500">{pt('portal.ops.comm.none', 'No commission records.')}</p>}
      {list.data && list.data.items.length > 0 && (
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-600"><tr>
            <th className="px-3 py-2">{pt('portal.ops.leader', 'Leader')}</th><th className="px-3 py-2">{pt('portal.ops.comm.booking', 'Booking')}</th>
            <th className="px-3 py-2 text-right">{pt('portal.ops.comm.gross', 'Commission')}</th><th className="px-3 py-2 text-right">{pt('portal.ops.comm.net', 'Net')}</th>
            <th className="px-3 py-2">{pt('portal.ops.status', 'Status')}</th><th className="px-3 py-2" /></tr></thead>
          <tbody className="divide-y divide-slate-100">{list.data.items.map((c) => (
            <tr key={c.id}>
              <td className="px-3 py-2 font-mono text-xs">{c.leader_login_id}</td>
              <td className="px-3 py-2"><div className="font-mono text-xs">{c.booking_number}</div><div className="text-[10px] text-slate-500">{c.member_name}</div></td>
              <td className="px-3 py-2 text-right">{money(c.gross_amount)}</td><td className="px-3 py-2 text-right font-semibold">{money(c.net_amount)}</td>
              <td className="px-3 py-2">{c.status}{c.payout_reference ? ` · ${c.payout_reference}` : ''}</td>
              <td className="px-3 py-2"><div className="flex flex-wrap justify-end gap-1">
                {c.status === 'CALCULATED' && <Button size="sm" onClick={() => act.mutate({ c, d: 'APPROVE' })}>{pt('portal.ops.approve', 'Approve')}</Button>}
                {c.status === 'APPROVED' && (<>
                  <input className={`${inputCls} w-36 py-1`} placeholder={pt('portal.ops.comm.utr', 'Bank reference')} value={payRef[c.id] ?? ''} onChange={(e) => setPayRef({ ...payRef, [c.id]: e.target.value })} />
                  <Button size="sm" disabled={(payRef[c.id] ?? '').trim().length < 3} onClick={() => act.mutate({ c, d: 'PAY' })}>{pt('portal.ops.pay', 'Mark paid')}</Button></>)}
                {(c.status === 'CALCULATED' || c.status === 'APPROVED') && <Button size="sm" variant="ghost" onClick={() => reject(c)}>{pt('portal.ops.reject', 'Reject')}</Button>}
              </div></td></tr>))}</tbody></table></div>
      )}
    </Panel>
  );
};

const LeaderTools: React.FC = () => {
  const { pt } = usePt();
  const qc = useQueryClient();
  const [leaderId, setLeaderId] = useState('');
  const [msg, setMsg] = useState('');
  const [f, setF] = useState({ member_registration_id: '', description: '', amount: '', area_sqft: '', reference_number: '', invested_on: new Date().toISOString().slice(0, 10) });
  const stage = useQuery({ queryKey: ['admin-stage', leaderId], queryFn: () => leaderOpsApi.stage(leaderId), enabled: !!leaderId, retry: 0 });
  const land = useQuery({ queryKey: ['admin-land', leaderId], queryFn: () => leaderOpsApi.land(leaderId), enabled: !!leaderId, retry: 0 });
  const tree = useQuery({ queryKey: ['admin-team-tree', leaderId], queryFn: () => leaderOpsApi.team(leaderId), enabled: !!leaderId, retry: 0 });
  const members: { id: string; label: string }[] = [];
  const walk = (nodes: NonNullable<typeof tree.data>['children']) => nodes.forEach((n) => { members.push({ id: n.registration_id, label: `${n.member_login_id ?? ''} ${n.full_name}` }); walk(n.children); });
  if (tree.data) walk(tree.data.children);
  const refresh = () => { setMsg(''); qc.invalidateQueries({ queryKey: ['admin-stage', leaderId] }); qc.invalidateQueries({ queryKey: ['admin-land', leaderId] }); };
  const promote = useMutation({ mutationFn: () => leaderOpsApi.promote(leaderId), onSuccess: refresh, onError: (e) => setMsg(errText(e, 'Failed')) });
  const record = useMutation({
    mutationFn: () => leaderOpsApi.landRecord(leaderId, { ...f, member_registration_id: f.member_registration_id || undefined, area_sqft: f.area_sqft || undefined, reference_number: f.reference_number || undefined }),
    onSuccess: () => { setF({ ...f, description: '', amount: '', area_sqft: '', reference_number: '' }); refresh(); }, onError: (e) => setMsg(errText(e, 'Failed')),
  });
  const decide = useMutation({
    mutationFn: (a: { id: string; d: 'VERIFY' | 'CANCEL'; reason?: string }) => leaderOpsApi.landDecide(a.id, a.d, a.reason),
    onSuccess: refresh, onError: (e) => setMsg(errText(e, 'Failed')),
  });
  return (
    <div className="space-y-4">
      <LeaderPicker value={leaderId} onChange={setLeaderId} />
      {msg && <p className="text-sm text-rose-700">{msg}</p>}
      {stage.data && <StageCard s={stage.data} action={!stage.data.at_top && (
        <Button size="sm" disabled={!stage.data.eligible} isLoading={promote.isPending} onClick={() => promote.mutate()}>{pt('portal.ops.stage.promote', 'Promote to stage {n}', { n: stage.data.next_stage ?? '' })}</Button>)} />}
      {leaderId && (
        <Panel title={pt('portal.ops.land.admin', 'Land holdings')} hint={pt('portal.ops.land.adminHint', 'A second Admin verifies. Leaders and Members see only verified entries.')}>
          <div className="mb-4 grid gap-2 md:grid-cols-3">
            <select className={inputCls} value={f.member_registration_id} onChange={(e) => setF({ ...f, member_registration_id: e.target.value })}>
              <option value="">{pt('portal.ops.land.forLeader', 'For the Leader')}</option>{members.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
            <input className={inputCls} placeholder={pt('portal.ops.land.desc', 'Land')} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
            <input className={inputCls} inputMode="decimal" placeholder={pt('portal.ops.land.amount', 'Amount')} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
            <input className={inputCls} inputMode="decimal" placeholder={pt('portal.ops.land.area', 'Area (sq ft, optional)')} value={f.area_sqft} onChange={(e) => setF({ ...f, area_sqft: e.target.value })} />
            <input className={inputCls} placeholder={pt('portal.ops.land.ref', 'Reference (optional)')} value={f.reference_number} onChange={(e) => setF({ ...f, reference_number: e.target.value })} />
            <input type="date" className={inputCls} value={f.invested_on} onChange={(e) => setF({ ...f, invested_on: e.target.value })} />
            <div><Button size="sm" isLoading={record.isPending} disabled={f.description.trim().length < 3 || !(Number(f.amount) > 0)} onClick={() => record.mutate()}>{pt('portal.ops.land.record', 'Record land')}</Button></div>
          </div>
          {land.data && <LandTable v={land.data} empty={pt('portal.ops.land.none', 'Nothing recorded.')} actions={(id, st) => (
            <div className="flex justify-end gap-1">
              {st === 'RECORDED' && <Button size="sm" onClick={() => decide.mutate({ id, d: 'VERIFY' })}>{pt('portal.ops.verify', 'Verify')}</Button>}
              {st !== 'CANCELLED' && <Button size="sm" variant="ghost" onClick={() => { const r = window.prompt(pt('portal.ops.cancelWhy', 'Reason to cancel (10+ characters)')); if (r) decide.mutate({ id, d: 'CANCEL', reason: r }); }}>{pt('portal.ops.cancel', 'Cancel')}</Button>}
            </div>)} />}
        </Panel>
      )}
    </div>
  );
};

const AnnouncementsAdmin: React.FC = () => {
  const { pt } = usePt();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin-announcements'], queryFn: insightsApi.adminAnnouncements, retry: 0 });
  const [title, setTitle] = useState(''); const [body, setBody] = useState(''); const [aud, setAud] = useState('ALL'); const [msg, setMsg] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-announcements'] });
  const publish = useMutation({
    mutationFn: () => insightsApi.publish({ title, body, audience: aud }),
    onSuccess: () => { setTitle(''); setBody(''); setMsg(''); refresh(); },
    onError: (e) => setMsg(errText(e, 'Failed')),
  });
  const withdraw = useMutation({ mutationFn: (id: string) => insightsApi.withdraw(id), onSuccess: refresh, onError: (e) => setMsg(errText(e, 'Failed')) });
  return (
    <div className="space-y-4">
      <Panel title={pt('portal.ins.admin.new', 'New notice')} hint={pt('portal.ins.admin.hint', 'Shown on the dashboards of the chosen audience until you withdraw it.')}>
        <div className="grid gap-3 md:grid-cols-4">
          <input className={`${inputCls} md:col-span-3`} placeholder={pt('portal.ins.admin.title', 'Title')} value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} />
          <select className={inputCls} value={aud} onChange={(e) => setAud(e.target.value)} aria-label={pt('portal.ins.admin.aud', 'Audience')}>
            <option value="ALL">{pt('portal.ins.admin.all', 'Leaders and Members')}</option>
            <option value="LEADERS">{pt('portal.ins.admin.leaders', 'Leaders only')}</option>
            <option value="MEMBERS">{pt('portal.ins.admin.members', 'Members only')}</option>
          </select>
          <textarea className={`${inputCls} md:col-span-4`} rows={3} placeholder={pt('portal.ins.admin.body', 'Message')} value={body} maxLength={4000} onChange={(e) => setBody(e.target.value)} />
        </div>
        <div className="mt-3 flex items-center gap-3">
          <Button size="sm" isLoading={publish.isPending} disabled={title.trim().length < 3 || body.trim().length < 3} onClick={() => publish.mutate()}>{pt('portal.ins.admin.publish', 'Publish')}</Button>
          {msg && <span className="text-sm text-rose-700">{msg}</span>}
        </div>
      </Panel>
      <Panel title={pt('portal.ins.admin.list', 'Published notices')}>
        {q.isLoading ? <LoadingState bare label={pt('portal.pf.loading', 'Loading')} /> : (
          <ul className="divide-y divide-slate-100">
            {(q.data ?? []).map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                <div><p className="font-semibold text-slate-900">{a.title} <span className="ml-1 text-[10px] font-bold text-slate-500">{a.audience}</span></p><p className="text-slate-600">{a.body}</p></div>
                {a.is_active
                  ? <Button size="sm" variant="secondary" onClick={() => withdraw.mutate(a.id)}>{pt('portal.ins.admin.withdraw', 'Withdraw')}</Button>
                  : <span className="text-[11px] text-slate-500">{pt('portal.ins.admin.withdrawn', 'Withdrawn')}</span>}
              </li>
            ))}
            {(q.data ?? []).length === 0 && <li className="py-4 text-center text-sm text-slate-500">-</li>}
          </ul>
        )}
      </Panel>
    </div>
  );
};

/** Admin - Commission, stage and land. Commission stays inert until legal sign-off is recorded. */
export const AdminCommissionPage: React.FC = () => {
  const { pt } = usePt();
  const { role, user } = useAuth();
  const isSuper = normalizeRole(role || user?.role) === 'SUPER_ADMIN';
  const [tab, setTab] = useState<Tab>('commission');
  const [note, setNote] = useState('');
  const remind = useMutation({
    mutationFn: leaderOpsApi.runReminders,
    onSuccess: (r) => setNote(pt('portal.ops.remind.done', '{n} reminders sent for {s} meeting sessions.', { n: r.reminders_created, s: r.sessions })),
    onError: (e) => setNote(errText(e, 'Failed')),
  });
  const tabBtn = (id: Tab, label: string) => (
    <button onClick={() => setTab(id)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === id ? 'bg-emerald-700 text-white' : 'bg-white text-slate-700 border border-slate-200'}`}>{label}</button>);
  return (
    <PageShell>
      <ModuleBanner icon={<Award className="h-6 w-6" />} title={pt('portal.ops.admin.title', 'Commission, Stage & Land')}
        subtitle={pt('portal.ops.admin.sub', 'Commission is legally gated. Stage promotion and land records are confirmed by the office.')}
        extraActions={<Button size="sm" variant="secondary" leftIcon={<BellRing className="h-4 w-4" />} isLoading={remind.isPending} onClick={() => remind.mutate()}>{pt('portal.ops.remind', 'Send meeting reminders now')}</Button>} />
      {note && <p className="text-sm text-slate-700">{note}</p>}
      <div className="flex gap-2">{tabBtn('commission', pt('portal.ops.tab.comm', 'Commission'))}{tabBtn('leader', pt('portal.ops.tab.leader', 'Stage & Land by Leader'))}{tabBtn('notices', pt('portal.ins.admin.tab', 'Announcements'))}</div>
      {tab === 'commission' ? <div className="space-y-4"><EnginePanel isSuper={isSuper} /><CommissionList /></div> : tab === 'leader' ? <LeaderTools /> : <AnnouncementsAdmin />}
    </PageShell>
  );
};

export default AdminCommissionPage;
