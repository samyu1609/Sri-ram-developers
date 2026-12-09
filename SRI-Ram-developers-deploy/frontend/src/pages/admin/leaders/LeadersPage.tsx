import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Users, ArrowUpDown, Download, FlaskConical, Upload } from 'lucide-react';
import {
  PageShell, ModuleBanner, Button, StatusBadge, Pagination, EmptyState, usePt,
} from '@/components/portal';
import { useToast } from '@/context/ToastContext';
import {
  KYC_STATUSES, LEADER_STATUSES, leaderService,
  type Leader, type LeaderQuery, type LeaderSummary,
} from '@/services/leaderService';
import { KYC_LABEL, STATUS_LABEL, badgeKey } from './leaderLabels';
import { LeaderFormModal } from './LeaderFormModal';
import { LeaderDetailModal } from './LeaderDetailModal';

const ctl = 'h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-[13px] text-slate-800 focus:border-emerald-600 focus:outline-none';

const useDebounced = <T,>(value: T, ms = 350) => {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
};

export const LeadersPage: React.FC = () => {
  const { tx } = usePt();
  const toast = useToast();
  const [rows, setRows] = useState<Leader[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<LeaderSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [kyc, setKyc] = useState('');
  const [synthetic, setSynthetic] = useState('');
  const [period, setPeriod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState('created_at');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [formFor, setFormFor] = useState<Leader | null | undefined>(undefined); // undefined = closed, null = create
  const [detailId, setDetailId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [importing, setImporting] = useState(false);
  const importInput = useRef<HTMLInputElement>(null);

  const debouncedSearch = useDebounced(search);
  const periodValid = period === '' || /^\d{6}$/.test(period);

  const query: LeaderQuery = useMemo(() => ({
    search: debouncedSearch.trim(), status: status as never, kyc_status: kyc as never,
    is_synthetic: synthetic === '' ? '' : synthetic === 'yes',
    period: periodValid ? period : '', created_from: from, created_to: to, sort, order, page, page_size: pageSize,
  }), [debouncedSearch, status, kyc, synthetic, period, periodValid, from, to, sort, order, page, pageSize]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, sum] = await Promise.all([leaderService.list(query), leaderService.summary()]);
      setRows(res.rows); setTotal(res.total); setSummary(sum); setError('');
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [query]);

  useEffect(() => { void load(); }, [load]);
  // any filter change returns to page 1
  useEffect(() => { setPage(1); }, [debouncedSearch, status, kyc, synthetic, period, from, to, pageSize]);

  const toggleSort = (key: string) => {
    if (sort === key) setOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    else { setSort(key); setOrder('asc'); }
  };

  const clearFilters = () => { setSearch(''); setStatus(''); setKyc(''); setSynthetic(''); setPeriod(''); setFrom(''); setTo(''); };
  const filtered = Boolean(search || status || kyc || synthetic || period || from || to);

  const doExport = async () => {
    setExporting(true);
    try { await leaderService.exportCsv(query); toast.success(tx('Leader register exported')); }
    catch (e) { toast.error(tx('Export failed'), (e as Error).message); }
    finally { setExporting(false); }
  };

  const doSeed = async () => {
    setSeeding(true);
    try {
      const r = await leaderService.seedDemo(32);
      toast.success(tx('Synthetic demo Leaders created'), `${r.count}: ${r.first} – ${r.last}`);
      await load();
    } catch (e) { toast.error(tx('Demo seed unavailable'), (e as Error).message); }
    finally { setSeeding(false); }
  };

  const downloadTemplate = () => {
    const csv = 'full_name,email,mobile,address_line1,address_line2,city,state,postal_code,business_name,business_type,pan_number,gst_number\n';
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'leader-import-template.csv'; a.click(); URL.revokeObjectURL(url);
  };

  const importCsv = async (file?: File) => {
    if (!file) return;
    setImporting(true);
    try {
      const created = await leaderService.importCsv(file);
      toast.success(tx('Leader CSV imported'), tx('{count} Leaders created as Drafts. Review KYC and send activation links.', { count: created.length }));
      await load();
    } catch (e) { toast.error(tx('Leader import failed'), (e as Error).message); }
    finally { setImporting(false); if (importInput.current) importInput.current.value = ''; }
  };

  const Th: React.FC<{ k: string; children: React.ReactNode }> = ({ k, children }) => (
    <th scope="col" aria-sort={sort === k ? (order === 'asc' ? 'ascending' : 'descending') : 'none'} className="px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wide text-slate-600">
      <button type="button" onClick={() => toggleSort(k)} className="inline-flex items-center gap-1 hover:text-emerald-800">
        {children}<ArrowUpDown className={`h-3 w-3 ${sort === k ? 'text-emerald-700' : 'text-slate-400'}`} />
      </button>
    </th>
  );

  const statusCount = (s: string) => summary?.by_status[s as never] ?? 0;

  return (
    <PageShell>
      <ModuleBanner
        icon={<Users className="h-5 w-5" />}
        title={tx('Leader Management')}
        subtitle={tx('Create Leader accounts, verify KYC, send activation links and manage status')}
        primaryAction={{ label: tx('Create Leader'), onClick: () => setFormFor(null) }}
        extraActions={
          <>
            <Button variant="secondary" size="sm" leftIcon={<Download className="h-4 w-4" />} onClick={downloadTemplate}>{tx('CSV template')}</Button>
            <Button variant="secondary" size="sm" leftIcon={<Upload className="h-4 w-4" />} isLoading={importing} onClick={() => importInput.current?.click()}>{tx('Import CSV')}</Button>
            <Button variant="secondary" size="sm" leftIcon={<Download className="h-4 w-4" />} isLoading={exporting} onClick={doExport}>{tx('Export CSV')}</Button>
          </>
        }
      />
      <input ref={importInput} type="file" accept=".csv,text/csv" className="hidden" aria-label={tx('Import Leaders CSV')} onChange={(e) => void importCsv(e.target.files?.[0])} />

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-6" aria-label={tx('Summary')}>
        {[['Total', summary?.total ?? 0, ''], ...LEADER_STATUSES.map((s) => [STATUS_LABEL[s], statusCount(s), s])].map(([label, n, s]) => (
          <button key={String(label)} type="button" onClick={() => setStatus(String(s))}
            className={`rounded-xl border bg-white px-3 py-2 text-left shadow-sm hover:border-emerald-500 ${status === s ? 'border-emerald-600' : 'border-slate-200'}`}>
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{tx(String(label))}</div>
            <div className="text-xl font-extrabold text-slate-900">{n as number}</div>
          </button>
        ))}
      </div>

      {summary?.demo_seed_available && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900">
          <span>{tx('QA environment: create 32 clearly-labelled synthetic demo Leaders. They cannot log in and use no real customer data.')}</span>
          <Button size="sm" variant="secondary" leftIcon={<FlaskConical className="h-4 w-4" />} isLoading={seeding} onClick={doSeed}>{tx('Create 32 demo Leaders')}</Button>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <label className="flex min-w-[200px] flex-1 flex-col text-[11px] font-bold uppercase text-slate-500">{tx('Search')}
          <input className={ctl} placeholder={tx('Name, Login ID, Reference ID, email, mobile, business')} value={search} maxLength={100} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label className="flex flex-col text-[11px] font-bold uppercase text-slate-500">{tx('Status')}
          <select className={ctl} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{tx('All')}</option>
            {LEADER_STATUSES.map((s) => <option key={s} value={s}>{tx(STATUS_LABEL[s])}</option>)}
          </select>
        </label>
        <label className="flex flex-col text-[11px] font-bold uppercase text-slate-500">KYC
          <select className={ctl} value={kyc} onChange={(e) => setKyc(e.target.value)}>
            <option value="">{tx('All')}</option>
            {KYC_STATUSES.map((s) => <option key={s} value={s}>{tx(KYC_LABEL[s])}</option>)}
          </select>
        </label>
        <label className="flex flex-col text-[11px] font-bold uppercase text-slate-500">{tx('Data')}
          <select className={ctl} value={synthetic} onChange={(e) => setSynthetic(e.target.value)}>
            <option value="">{tx('All')}</option>
            <option value="no">{tx('Real')}</option>
            <option value="yes">{tx('Synthetic demo')}</option>
          </select>
        </label>
        <label className="flex flex-col text-[11px] font-bold uppercase text-slate-500">{tx('ID month')}
          <input className={`${ctl} w-24 ${periodValid ? '' : 'border-rose-400'}`} placeholder="YYYYMM" inputMode="numeric" maxLength={6} value={period} onChange={(e) => setPeriod(e.target.value.replace(/\D/g, ''))} />
        </label>
        <label className="flex flex-col text-[11px] font-bold uppercase text-slate-500">{tx('Created from')}
          <input type="date" className={ctl} value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="flex flex-col text-[11px] font-bold uppercase text-slate-500">{tx('Created to')}
          <input type="date" className={ctl} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </label>
        {filtered && <Button size="sm" variant="ghost" onClick={clearFilters}>{tx('Clear filters')}</Button>}
      </div>

      {error && <div role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error} <button className="underline" onClick={() => load()}>{tx('Retry')}</button></div>}

      <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <caption className="sr-only">{tx('Leader register')}</caption>
          <thead className="bg-slate-50">
            <tr>
              <Th k="login_id">{tx('Login ID')}</Th>
              <Th k="reference_id">{tx('Reference ID')}</Th>
              <Th k="full_name">{tx('Name')}</Th>
              <Th k="business_name">{tx('Business')}</Th>
              <Th k="city">{tx('City')}</Th>
              <Th k="status">{tx('Status')}</Th>
              <Th k="kyc_status">KYC</Th>
              <Th k="created_at">{tx('Created')}</Th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && rows.length === 0 && <tr><td colSpan={9} className="px-3 py-10 text-center text-slate-500">{tx('Loading…')}</td></tr>}
            {rows.map((r) => (
              <tr key={r.id} className={`hover:bg-emerald-50/40 ${loading ? 'opacity-60' : ''}`}>
                <td className="px-3 py-2 font-mono text-xs">{r.login_id}</td>
                <td className="px-3 py-2 font-mono text-xs">{r.reference_id}</td>
                <td className="px-3 py-2">
                  <div className="font-semibold text-slate-900">{r.full_name}</div>
                  <div className="text-xs text-slate-500">{r.email}</div>
                  {r.is_synthetic && <span className="mt-0.5 inline-block rounded bg-violet-100 px-1.5 text-[10px] font-bold text-violet-700">{tx('SYNTHETIC DEMO')}</span>}
                </td>
                <td className="px-3 py-2">{r.business_name ?? '—'}</td>
                <td className="px-3 py-2">{r.city ?? '—'}</td>
                <td className="px-3 py-2"><StatusBadge status={badgeKey(r.status)} label={tx(STATUS_LABEL[r.status])} /></td>
                <td className="px-3 py-2"><StatusBadge status={r.kyc_status.toLowerCase()} label={tx(KYC_LABEL[r.kyc_status])} /></td>
                <td className="px-3 py-2 whitespace-nowrap text-xs text-slate-600">{new Date(r.created_at).toLocaleDateString('en-IN')}</td>
                <td className="px-3 py-2 text-right"><Button size="sm" variant="secondary" onClick={() => setDetailId(r.id)}>{tx('View')}</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && rows.length === 0 && !error && (
          <EmptyState bare title={filtered ? tx('No Leaders match these filters') : tx('No Leaders yet')} description={filtered ? tx('Try clearing a filter.') : tx('Use “Create Leader” to add the first account.')} />
        )}
      </div>

      <Pagination currentPage={page} totalItems={total} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} pageSizeOptions={[10, 25, 50, 100]} className="mt-3" />

      <LeaderFormModal
        isOpen={formFor !== undefined}
        leader={formFor ?? null}
        onClose={() => setFormFor(undefined)}
        onSaved={(l) => {
          const wasCreate = formFor === null;
          setFormFor(undefined);
          toast.success(wasCreate ? tx('Leader created') : tx('Leader updated'), `${l.login_id} · ${l.reference_id}`);
          void load();
          setDetailId(l.id);
        }}
      />
      <LeaderDetailModal
        leaderId={formFor === undefined ? detailId : null}
        onClose={() => setDetailId(null)}
        onEdit={(l) => setFormFor(l)}
        onChanged={() => void load()}
      />
    </PageShell>
  );
};

export default LeadersPage;
