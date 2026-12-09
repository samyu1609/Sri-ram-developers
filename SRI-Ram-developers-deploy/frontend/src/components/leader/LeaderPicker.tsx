import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePt } from '@/components/portal';
import { leaderService } from '@/services/leaderService';

/** Dropdown of ACTIVE Leaders (up to 100) for Admin screens that work on one Leader at a time. */
export const LeaderPicker: React.FC<{ value: string; onChange: (id: string) => void }> = ({ value, onChange }) => {
  const { pt } = usePt();
  const q = useQuery({ queryKey: ['leader-picker'], queryFn: () => leaderService.list({ status: 'ACTIVE', page: 1, page_size: 100 }), retry: 0 });
  return (
    <label className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-semibold text-slate-700">{pt('portal.ops.leader', 'Leader')}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="min-w-[260px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
        <option value="">{q.isLoading ? pt('portal.pf.loading', 'Loading') : pt('portal.ops.choose', 'Choose a Leader')}</option>
        {(q.data?.rows ?? []).map((l) => <option key={l.id} value={l.id}>{l.login_id} · {l.full_name}</option>)}
      </select>
    </label>
  );
};
