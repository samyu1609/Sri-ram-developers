import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, CalendarPlus, ClipboardList, Save, Users, XCircle } from 'lucide-react';
import {
  Button, EmptyState, ErrorState, Field, FieldInput, FieldSelect, FieldTextarea, LoadingState, Modal, ModalFooter,
  ModuleBanner, PageShell, StatusBadge,
} from '@/components/portal';
import { useToast } from '@/context/ToastContext';
import { meetingsApi, type AttendanceEntry, type MeetingInput } from '@/services/api';
import { errMsg, fmtWhen } from '@/pages/accounts/accountsUtils';

type Tab = 'schedule' | 'followups';
type Att = AttendanceEntry['status'];
type FollowStatus = 'OPEN' | 'CONTACTED' | 'CLOSED';

const toIso = (local: string) => (local ? new Date(local).toISOString() : '');

const CreateMeetingModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const qc = useQueryClient();
  const toast = useToast();
  const blank = { title: '', agenda: '', location: '', start: '', duration: '60', recurrence: 'NONE', until: '' };
  const [f, setF] = useState(blank);
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const create = useMutation({
    mutationFn: () => {
      const body: MeetingInput = {
        title: f.title.trim(), agenda: f.agenda.trim() || undefined, location: f.location.trim() || undefined,
        first_starts_at: toIso(f.start), duration_minutes: Number(f.duration) || 60,
        recurrence: f.recurrence as MeetingInput['recurrence'], audience: 'ALL_ACTIVE',
        repeat_until: f.recurrence === 'WEEKLY' && f.until ? toIso(f.until) : undefined,
      };
      return meetingsApi.create(body);
    },
    onSuccess: () => { toast.success('Meeting scheduled', 'Active Leaders can now see it in their portal.'); qc.invalidateQueries({ queryKey: ['adminMeetings'] }); setF(blank); onClose(); },
    onError: (e) => toast.error('Could not schedule meeting', errMsg(e)),
  });
  const valid = f.title.trim().length >= 3 && !!f.start && (f.recurrence === 'NONE' || !!f.until);
  return (
    <Modal isOpen={open} onClose={onClose} title="Schedule a Leader meeting" icon={<CalendarPlus className="h-5 w-5" />} size="md" busy={create.isPending}
      footer={<ModalFooter onCancel={onClose} onConfirm={() => create.mutate()} confirmLabel="Schedule" busy={create.isPending} confirmDisabled={!valid} />}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" required span={2}><FieldInput value={f.title} onChange={set('title')} maxLength={200} /></Field>
        <Field label="Starts at" required><FieldInput type="datetime-local" value={f.start} onChange={set('start')} /></Field>
        <Field label="Duration (minutes)"><FieldInput type="number" min={5} max={600} value={f.duration} onChange={set('duration')} /></Field>
        <Field label="Repeats"><FieldSelect value={f.recurrence} onChange={set('recurrence')}><option value="NONE">Once</option><option value="WEEKLY">Weekly</option></FieldSelect></Field>
        {f.recurrence === 'WEEKLY' && <Field label="Repeat until" required><FieldInput type="date" value={f.until} onChange={set('until')} /></Field>}
        <Field label="Venue or online link" span={2}><FieldInput value={f.location} onChange={set('location')} maxLength={255} /></Field>
        <Field label="Agenda" span={2}><FieldTextarea rows={3} value={f.agenda} onChange={set('agenda')} maxLength={4000} /></Field>
        <p className="text-xs text-slate-500 sm:col-span-2">Invites every active Leader. Attendance is for records only and never affects commission or status.</p>
      </div>
    </Modal>
  );
};

const SessionModal: React.FC<{ sessionId: string | null; onClose: () => void }> = ({ sessionId, onClose }) => {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['meetingSession', sessionId], queryFn: () => meetingsApi.session(sessionId!), enabled: !!sessionId });
  const d = q.data?.data as any;
  const [marks, setMarks] = useState<Record<string, Att>>({});
  const [minutes, setMinutes] = useState('');
  useEffect(() => {
    if (!d) return;
    setMarks(Object.fromEntries((d.leaders ?? []).filter((l: any) => l.status).map((l: any) => [l.leader_account_id, l.status])));
    setMinutes(d.session?.minutes ?? '');
  }, [d]);
  const refresh = () => { qc.invalidateQueries({ queryKey: ['meetingSession', sessionId] }); qc.invalidateQueries({ queryKey: ['meetingFollowups'] }); };
  const saveAtt = useMutation({
    mutationFn: () => meetingsApi.markAttendance(sessionId!, Object.entries(marks).map(([leader_account_id, status]) => ({ leader_account_id, status }))),
    onSuccess: () => { toast.success('Attendance saved'); refresh(); },
    onError: (e) => toast.error('Could not save attendance', errMsg(e)),
  });
  const saveMin = useMutation({
    mutationFn: () => meetingsApi.saveMinutes(sessionId!, minutes.trim()),
    onSuccess: () => { toast.success('Minutes saved'); refresh(); },
    onError: (e) => toast.error('Could not save minutes', errMsg(e)),
  });
  const started = d?.session ? new Date(d.session.starts_at).getTime() <= Date.now() : false;
  const cancelled = d?.session?.status === 'CANCELLED';

  return (
    <Modal isOpen={!!sessionId} onClose={onClose} size="lg" icon={<ClipboardList className="h-5 w-5" />}
      title={d?.meeting?.title ?? 'Meeting session'} subtitle={d?.session ? fmtWhen(d.session.starts_at) : undefined}>
      {q.isLoading ? <LoadingState bare /> : q.isError ? <ErrorState bare message={errMsg(q.error)} onRetry={() => q.refetch()} /> : d && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-5">
            {(['expected', 'present', 'excused', 'absent', 'unmarked'] as const).map((k) => (
              <div key={k} className="rounded-xl bg-slate-50 p-3"><p className="text-lg font-bold text-slate-900">{d.summary?.[k] ?? 0}</p><p className="text-[11px] font-semibold uppercase text-slate-500">{k}</p></div>
            ))}
          </div>
          {cancelled ? <p className="text-sm text-slate-600">This session was cancelled.</p> : !started ? (
            <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-800">Attendance can be marked once the session has started.</p>
          ) : (
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">Attendance</h3>
                <Button size="sm" onClick={() => saveAtt.mutate()} disabled={saveAtt.isPending || !Object.keys(marks).length} leftIcon={<Save className="h-4 w-4" />}>Save attendance</Button>
              </div>
              <div className="max-h-80 divide-y divide-line overflow-y-auto rounded-xl border border-line">
                {(d.leaders ?? []).map((l: any) => (
                  <div key={l.leader_account_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span><span className="font-semibold text-slate-900">{l.full_name ?? '-'}</span> <span className="font-mono text-xs text-slate-500">{l.leader_id}</span></span>
                    <div role="radiogroup" aria-label={`Attendance for ${l.full_name ?? l.leader_id}`} className="flex gap-1">
                      {(['PRESENT', 'EXCUSED', 'ABSENT'] as Att[]).map((st) => (
                        <button key={st} type="button" role="radio" aria-checked={marks[l.leader_account_id] === st}
                          onClick={() => setMarks({ ...marks, [l.leader_account_id]: st })}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${marks[l.leader_account_id] === st ? (st === 'ABSENT' ? 'bg-amber-500 text-white' : st === 'EXCUSED' ? 'bg-slate-600 text-white' : 'bg-brand-700 text-white') : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                          {st[0] + st.slice(1).toLowerCase()}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
          {!cancelled && started && (
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">Minutes</h3>
                <Button size="sm" variant="outline" onClick={() => saveMin.mutate()} disabled={saveMin.isPending || !minutes.trim()} leftIcon={<Save className="h-4 w-4" />}>Save minutes</Button>
              </div>
              <FieldTextarea rows={4} value={minutes} onChange={(e) => setMinutes(e.target.value)} maxLength={8000} placeholder="What was discussed and decided" />
            </section>
          )}
        </div>
      )}
    </Modal>
  );
};

const ScheduleTab: React.FC = () => {
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState<'ACTIVE' | 'CANCELLED'>('ACTIVE');
  const [openMeeting, setOpenMeeting] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const list = useQuery({ queryKey: ['adminMeetings', status], queryFn: () => meetingsApi.list({ status, page_size: 50 }) });
  const detail = useQuery({ queryKey: ['adminMeeting', openMeeting], queryFn: () => meetingsApi.get(openMeeting!), enabled: !!openMeeting });
  const cancel = useMutation({
    mutationFn: (id: string) => meetingsApi.cancel(id),
    onSuccess: () => { toast.success('Meeting cancelled'); qc.invalidateQueries({ queryKey: ['adminMeetings'] }); setOpenMeeting(null); },
    onError: (e) => toast.error('Could not cancel meeting', errMsg(e)),
  });
  const rows = (list.data?.data ?? []) as any[];

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(['ACTIVE', 'CANCELLED'] as const).map((s) => (
          <button key={s} type="button" onClick={() => setStatus(s)} aria-pressed={status === s}
            className={`rounded-full px-4 py-1.5 text-xs font-bold ${status === s ? 'bg-brand-800 text-white' : 'bg-white text-slate-600 ring-1 ring-line hover:bg-brand-50'}`}>{s === 'ACTIVE' ? 'Active' : 'Cancelled'}</button>
        ))}
      </div>
      {list.isLoading ? <LoadingState /> : list.isError ? <ErrorState message={errMsg(list.error)} onRetry={() => list.refetch()} /> : !rows.length ? (
        <EmptyState icon={CalendarDays} title="No meetings" description="Schedule the first Leader meeting with the button above." />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {rows.map((m) => (
            <article key={m.id} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-900">{m.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{fmtWhen(m.first_starts_at)} · {m.duration_minutes} min · {m.recurrence === 'WEEKLY' ? `Weekly, ${m.session_count} sessions` : 'Once'}</p>
                  {m.location && <p className="text-sm text-slate-500">{m.location}</p>}
                </div>
                <StatusBadge status={m.status.toLowerCase()} label={m.status} />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => setOpenMeeting(openMeeting === m.id ? null : m.id)}>{openMeeting === m.id ? 'Hide sessions' : 'Sessions & attendance'}</Button>
                {m.status === 'ACTIVE' && <Button size="sm" variant="ghost" leftIcon={<XCircle className="h-4 w-4" />} disabled={cancel.isPending} onClick={() => { if (window.confirm(`Cancel "${m.title}" and all its future sessions?`)) cancel.mutate(m.id); }}>Cancel</Button>}
              </div>
              {openMeeting === m.id && (
                <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
                  {detail.isLoading ? <li className="p-3"><LoadingState bare /></li> : ((detail.data?.data as any)?.sessions ?? []).map((s: any) => (
                    <li key={s.id}>
                      <button type="button" onClick={() => setSessionId(s.id)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-brand-50">
                        <span>{fmtWhen(s.starts_at)}</span>
                        <span className="flex items-center gap-2">
                          {s.attendance_marked_at && <StatusBadge status="completed" label="Attendance marked" />}
                          <StatusBadge status={s.status.toLowerCase()} label={s.status} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      )}
      <SessionModal sessionId={sessionId} onClose={() => setSessionId(null)} />
    </div>
  );
};

const FollowupsTab: React.FC = () => {
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState<FollowStatus>('OPEN');
  const q = useQuery({ queryKey: ['meetingFollowups', status], queryFn: () => meetingsApi.followups({ followup_status: status, page_size: 100 }) });
  const upd = useMutation({
    mutationFn: ({ id, st }: { id: string; st: FollowStatus }) => meetingsApi.updateFollowup(id, st),
    onSuccess: () => { toast.success('Follow-up updated'); qc.invalidateQueries({ queryKey: ['meetingFollowups'] }); },
    onError: (e) => toast.error('Could not update follow-up', errMsg(e)),
  });
  const rows = (q.data?.data ?? []) as any[];
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">Leaders marked absent, so the office can check in with them. This list is for support only.</p>
      <div className="flex gap-2">
        {(['OPEN', 'CONTACTED', 'CLOSED'] as FollowStatus[]).map((s) => (
          <button key={s} type="button" onClick={() => setStatus(s)} aria-pressed={status === s}
            className={`rounded-full px-4 py-1.5 text-xs font-bold ${status === s ? 'bg-brand-800 text-white' : 'bg-white text-slate-600 ring-1 ring-line hover:bg-brand-50'}`}>{s[0] + s.slice(1).toLowerCase()}</button>
        ))}
      </div>
      {q.isLoading ? <LoadingState /> : q.isError ? <ErrorState message={errMsg(q.error)} onRetry={() => q.refetch()} /> : !rows.length ? (
        <EmptyState icon={Users} title="Nothing here" description="No follow-ups with this status." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500"><tr><th className="px-4 py-3">Leader</th><th className="px-4 py-3">Meeting</th><th className="px-4 py-3">Note</th><th className="px-4 py-3 text-right">Action</th></tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.attendance_id}>
                  <td className="px-4 py-3"><p className="font-semibold text-slate-900">{r.full_name ?? '-'}</p><p className="font-mono text-xs text-slate-500">{r.leader_id}</p></td>
                  <td className="px-4 py-3"><p>{r.meeting_title}</p><p className="text-xs text-slate-500">{fmtWhen(r.starts_at)}</p></td>
                  <td className="px-4 py-3 text-slate-600">{r.followup_note || r.note || '-'}</td>
                  <td className="px-4 py-3 text-right">
                    {status !== 'CONTACTED' && <Button size="sm" variant="outline" disabled={upd.isPending} onClick={() => upd.mutate({ id: r.attendance_id, st: 'CONTACTED' })}>Mark contacted</Button>}
                    {status !== 'CLOSED' && <Button size="sm" variant="ghost" disabled={upd.isPending} onClick={() => upd.mutate({ id: r.attendance_id, st: 'CLOSED' })}>Close</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/** Admin: schedule Leader meetings, mark attendance, write minutes and follow up absences. Attendance never affects money. */
export const AdminMeetingsPage: React.FC = () => {
  const [tab, setTab] = useState<Tab>('schedule');
  const [creating, setCreating] = useState(false);
  return (
    <PageShell>
      <ModuleBanner icon={<CalendarDays className="h-5 w-5" />} title="Leader Meetings"
        subtitle="Schedule meetings, record attendance and minutes. Attendance is for records only; it never affects commission, payouts or status."
        primaryAction={{ label: 'Schedule meeting', icon: <CalendarPlus className="h-4 w-4" />, onClick: () => setCreating(true) }} />
      <div role="tablist" aria-label="Meeting sections" className="flex flex-wrap gap-1.5 border-b border-line">
        {([['schedule', 'Meetings'], ['followups', 'Absence follow-ups']] as [Tab, string][]).map(([id, label]) => (
          <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`-mb-px rounded-t-lg border border-b-0 px-4 py-2 text-[13px] font-bold transition-colors ${tab === id ? 'border-line bg-white text-brand-800' : 'border-transparent text-slate-600 hover:text-brand-800'}`}>{label}</button>
        ))}
      </div>
      {tab === 'schedule' ? <ScheduleTab /> : <FollowupsTab />}
      <CreateMeetingModal open={creating} onClose={() => setCreating(false)} />
    </PageShell>
  );
};
