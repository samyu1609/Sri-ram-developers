import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ErrorState, LoadingState, usePt } from '@/components/portal';
import { Panel } from '@/components/dashboard/DashKit';
import { LandTable } from './OpsParts';
import { leaderOpsApi } from '@/services/leaderOpsService';

/** Member portal - land the company has recorded for this member (verified entries only). */
export const MemberHoldings: React.FC = () => {
  const { pt } = usePt();
  const q = useQuery({ queryKey: ['member-land-holdings'], queryFn: leaderOpsApi.memberLand, retry: 0 });
  return (
    <Panel title={pt('portal.ops.member.title', 'Land recorded for me')} hint={pt('portal.ops.member.hint', 'Entries confirmed by the company office.')}>
      {q.isLoading && <LoadingState bare label={pt('portal.pf.loading', 'Loading')} />}
      {q.isError && <ErrorState bare message={q.error instanceof Error ? q.error.message : 'Could not load'} onRetry={() => q.refetch()} />}
      {q.data && <LandTable v={q.data} empty={pt('portal.ops.land.empty', 'No verified land record yet.')} />}
    </Panel>
  );
};
