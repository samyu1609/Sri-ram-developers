import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, PauseCircle } from 'lucide-react';
import { ErrorState, LoadingState, ModuleBanner, PageShell, usePt } from '@/components/portal';
import { Panel } from '@/components/dashboard/DashKit';
import { LandTable, StageCard, money } from '@/components/leader/OpsParts';
import { leaderOpsApi } from '@/services/leaderOpsService';

const errText = (e: unknown, fb: string) => (e instanceof Error && e.message ? e.message : fb);

/** Leader portal - Stage, sales commission and land holdings. Read only; scope comes from the login token. */
export const LeaderGrowthPage: React.FC = () => {
  const { pt } = usePt();
  const stage = useQuery({ queryKey: ['my-stage'], queryFn: leaderOpsApi.myStage, retry: 0 });
  const comm = useQuery({ queryKey: ['my-commissions'], queryFn: leaderOpsApi.myCommissions, retry: 0 });
  const land = useQuery({ queryKey: ['my-land'], queryFn: leaderOpsApi.myLand, retry: 0 });

  return (
    <PageShell>
      <ModuleBanner icon={<Award className="h-6 w-6" />} title={pt('portal.ops.leader.title', 'Stage, Commission & Land')}
        subtitle={pt('portal.ops.leader.sub', 'Where you stand, what is payable and the land recorded for you and your team.')} />

      {stage.isLoading ? <LoadingState label={pt('portal.pf.loading', 'Loading')} /> : stage.isError
        ? <ErrorState message={errText(stage.error, pt('portal.ops.err', 'Could not load this.'))} onRetry={() => stage.refetch()} />
        : stage.data && <StageCard s={stage.data} />}

      <Panel title={pt('portal.ops.comm.title', 'Sales commission')}
        hint={pt('portal.ops.comm.hint', 'Paid on plot sales to your own members, after the office approves. Missed meetings put approval on hold.')}>
        {comm.isLoading && <LoadingState bare label={pt('portal.pf.loading', 'Loading')} />}
        {comm.isError && <ErrorState bare message={errText(comm.error, pt('portal.ops.err', 'Could not load this.'))} onRetry={() => comm.refetch()} />}
        {comm.data && (
          <div className="space-y-3">
            {!comm.data.engine_enabled && (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{pt('portal.ops.comm.off', 'Commission is not active yet. Amounts appear here once the office starts it.')}</p>
            )}
            {comm.data.meeting_hold && (
              <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                <PauseCircle className="h-4 w-4" />{pt('portal.ops.comm.hold', 'On hold after missed meeting "{t}". Attend the next one.', { t: comm.data.meeting_hold.title })}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-3 text-sm">
              <div className="rounded-lg border border-slate-200 p-3"><div className="text-[11px] text-slate-500">{pt('portal.ops.comm.waiting', 'Waiting for approval')}</div><div className="text-lg font-bold">{money(comm.data.totals_net.calculated)}</div></div>
              <div className="rounded-lg border border-slate-200 p-3"><div className="text-[11px] text-slate-500">{pt('portal.ops.comm.approved', 'Approved, to be paid')}</div><div className="text-lg font-bold">{money(comm.data.totals_net.approved)}</div></div>
              <div className="rounded-lg border border-slate-200 p-3"><div className="text-[11px] text-slate-500">{pt('portal.ops.comm.paid', 'Paid (after TDS)')}</div><div className="text-lg font-bold text-emerald-700">{money(comm.data.totals_net.paid)}</div></div>
            </div>
            {comm.data.items.length > 0 && (
              <div className="overflow-x-auto"><table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-600"><tr>
                  <th className="px-3 py-2">{pt('portal.ops.comm.booking', 'Booking')}</th><th className="px-3 py-2">{pt('portal.ops.comm.member', 'Member')}</th>
                  <th className="px-3 py-2 text-right">{pt('portal.ops.comm.gross', 'Commission')}</th><th className="px-3 py-2 text-right">TDS</th>
                  <th className="px-3 py-2 text-right">{pt('portal.ops.comm.net', 'Net')}</th><th className="px-3 py-2">{pt('portal.ops.status', 'Status')}</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{comm.data.items.map((c) => (
                  <tr key={c.id}><td className="px-3 py-2 font-mono text-xs">{c.booking_number}</td><td className="px-3 py-2">{c.member_name}</td>
                    <td className="px-3 py-2 text-right">{money(c.gross_amount)}</td><td className="px-3 py-2 text-right">{money(c.tds_amount)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{money(c.net_amount)}</td><td className="px-3 py-2">{c.status}</td></tr>))}</tbody></table></div>
            )}
          </div>
        )}
      </Panel>

      <Panel title={pt('portal.ops.land.title', 'Land recorded for you and your team')}>
        {land.isLoading && <LoadingState bare label={pt('portal.pf.loading', 'Loading')} />}
        {land.isError && <ErrorState bare message={errText(land.error, pt('portal.ops.err', 'Could not load this.'))} onRetry={() => land.refetch()} />}
        {land.data && <LandTable v={land.data} empty={pt('portal.ops.land.empty', 'No verified land record yet.')} />}
      </Panel>
    </PageShell>
  );
};

export default LeaderGrowthPage;
