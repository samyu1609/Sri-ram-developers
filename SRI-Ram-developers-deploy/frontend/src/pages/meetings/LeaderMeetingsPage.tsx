import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck2, CalendarDays, CalendarX2, Clock, MapPin } from 'lucide-react';
import { EmptyState, ErrorState, KpiGrid, LoadingState, ModuleBanner, PageShell, StatusBadge } from '@/components/portal';
import { meetingsApi } from '@/services/api';
import { errMsg, fmtWhen } from '@/pages/accounts/accountsUtils';

type SessionRow = {
  id: string; starts_at: string; ends_at: string; status: string; meeting_title: string;
  agenda?: string | null; location?: string | null; minutes?: string | null; my_attendance?: string | null;
};

const SessionCard: React.FC<{ s: SessionRow; past?: boolean }> = ({ s, past }) => (
  <article className="rounded-2xl border border-line bg-white p-5 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="font-semibold text-slate-900">{s.meeting_title}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-brand-700" />{fmtWhen(s.starts_at)}</span>
          {s.location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-brand-700" />{s.location}</span>}
        </p>
      </div>
      {past && <StatusBadge status={(s.my_attendance ?? 'pending').toLowerCase()} label={s.my_attendance ?? 'Not marked'} />}
    </div>
    {s.agenda && <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{s.agenda}</p>}
    {past && s.minutes && (
      <details className="mt-3 rounded-xl bg-brand-50 p-3 text-sm">
        <summary className="cursor-pointer font-semibold text-brand-800">Minutes</summary>
        <p className="mt-2 whitespace-pre-line text-slate-700">{s.minutes}</p>
      </details>
    )}
  </article>
);

/** Leader's own meetings. Attendance is shown for information only and never affects commission or status. */
export const LeaderMeetingsPage: React.FC = () => {
  const q = useQuery({ queryKey: ['leaderMeetings'], queryFn: meetingsApi.mine });
  const d = q.data?.data as { available?: boolean; upcoming?: SessionRow[]; past?: SessionRow[]; my_attendance_counts?: Record<string, number> } | undefined;
  const c = d?.my_attendance_counts ?? {};

  return (
    <PageShell>
      <ModuleBanner icon={<CalendarDays className="h-5 w-5" />} title="My Meetings" subtitle="Office meetings you are invited to. Attendance is recorded for information only; it never affects commission or account status." />
      {q.isLoading ? <LoadingState /> : q.isError ? <ErrorState message={errMsg(q.error)} onRetry={() => q.refetch()} /> : (
        <>
          <KpiGrid items={[
            { id: 'up', label: 'Upcoming', value: d?.upcoming?.length ?? 0, icon: CalendarDays, accent: 'brand' },
            { id: 'present', label: 'Attended', value: c.PRESENT ?? 0, icon: CalendarCheck2, accent: 'teal' },
            { id: 'excused', label: 'Excused', value: c.EXCUSED ?? 0, icon: CalendarDays, accent: 'slate' },
            { id: 'absent', label: 'Missed', value: c.ABSENT ?? 0, icon: CalendarX2, accent: 'amber' },
          ]} />
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Upcoming</h2>
            {d?.upcoming?.length ? d.upcoming.map((s) => <SessionCard key={s.id} s={s} />) : <EmptyState icon={CalendarDays} title="No upcoming meetings" description="The office will schedule the next meeting here." />}
          </section>
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Past</h2>
            {d?.past?.length ? d.past.map((s) => <SessionCard key={s.id} s={s} past />) : <EmptyState icon={CalendarDays} title="No past meetings yet" />}
          </section>
        </>
      )}
    </PageShell>
  );
};
