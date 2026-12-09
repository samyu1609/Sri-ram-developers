import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FileSpreadsheet, UploadCloud } from 'lucide-react';
import {
  Button, DataColumn, DataTable, FilterBar, FilterSelect, Pagination, StatusBadge,
} from '@/components/portal';
import { financialApi } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import type { EvidenceItem, StatementUploadSummary } from '@/types/accounts';
import { errMsg, fmtWhen, inr } from './accountsUtils';

const MAX_BYTES = 2 * 1000 * 1000; // mirrors BANK_STATEMENT_MAX_BYTES default; the server is the real limit
const ACCEPT = '.csv,.xlsx';

interface Props {
  onChanged?: () => void;
}

export const StatementsTab: React.FC<Props> = ({ onChanged }) => {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [summary, setSummary] = useState<StatementUploadSummary | null>(null);
  const [dragging, setDragging] = useState(false);

  const [rows, setRows] = useState<EvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [source, setSource] = useState('');
  const [matchFilter, setMatchFilter] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await financialApi.listEvidence({
        page,
        page_size: pageSize,
        source: source === '' ? undefined : (source as 'GATEWAY' | 'BANK_STATEMENT'),
        only_unmatched: matchFilter === 'unmatched' ? true : undefined,
      });
      setRows(res.data ?? []);
      setTotal(Number(res.meta?.total ?? 0));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, source, matchFilter]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setPage(1); }, [source, matchFilter, pageSize]);

  const choose = (f: File | null | undefined) => {
    setSummary(null);
    if (!f) return setFile(null);
    if (!/\.(csv|xlsx)$/i.test(f.name)) {
      toast.error('Unsupported file', 'Upload a .csv or .xlsx bank statement.');
      return setFile(null);
    }
    if (f.size > MAX_BYTES) {
      toast.error('File too large', 'The limit is about 2 MB. Export a shorter date range.');
      return setFile(null);
    }
    setFile(f);
  };

  const upload = async () => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await financialApi.uploadBankStatement(file);
      setSummary(res.data);
      toast.success('Statement processed', res.message);
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
      await load();
      onChanged?.();
    } catch (e) {
      toast.error('Upload failed', errMsg(e));
    } finally {
      setUploading(false);
    }
  };

  const q = search.trim().toLowerCase();
  const visibleRows = q
    ? rows.filter((r) =>
        [r.gateway_payment_id, r.bank_reference, r.upi_reference, r.narration]
          .some((v) => (v ?? '').toLowerCase().includes(q)))
    : rows;

  const columns: DataColumn<EvidenceItem>[] = [
    {
      key: 'source', header: 'Source', width: 150,
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-800">{r.source === 'GATEWAY' ? 'Gateway' : 'Bank statement'}</div>
          <div className="text-[11px] text-slate-500">{r.provider ?? r.batch_id?.slice(0, 8) ?? ''}</div>
        </div>
      ),
    },
    {
      key: 'reference', header: 'Reference',
      render: (r) => (
        <div>
          <div className="font-mono text-[12px] text-slate-900">{r.gateway_payment_id ?? r.bank_reference ?? r.upi_reference ?? '-'}</div>
          {r.narration && <div className="max-w-[320px] truncate text-[11px] text-slate-500" title={r.narration}>{r.narration}</div>}
        </div>
      ),
    },
    { key: 'amount', header: 'Amount', align: 'right', width: 130, render: (r) => <span className="font-bold text-brand-800">{inr(r.amount)}</span> },
    { key: 'occurred_at', header: 'Date', hideBelow: 'md', render: (r) => fmtWhen(r.occurred_at ?? r.received_at) },
    {
      key: 'evidence_status', header: 'Status', align: 'center', width: 120,
      render: (r) => <StatusBadge status={r.evidence_status} tone={r.evidence_status === 'CAPTURED' ? 'success' : 'danger'} />,
    },
    {
      key: 'matched', header: 'Linked payment', align: 'center', width: 140,
      render: (r) => r.matched_payment_id
        ? <StatusBadge status="Matched" tone="success" />
        : <StatusBadge status="Unmatched" tone="neutral" />,
    },
  ];

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-line bg-white p-4">
        <h3 className="text-sm font-extrabold text-slate-900">Upload a bank statement</h3>
        <p className="mt-1 text-[12.5px] text-slate-600">
          CSV or Excel from any bank. Columns (date, narration, reference / UTR, credit) are detected automatically. Only
          <b> credits</b> are kept, as evidence. Nothing is verified automatically, and uploading the same or an overlapping file again is safe.
        </p>

        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files?.[0]); }}
          className={`mt-3 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${dragging ? 'border-brand-500 bg-brand-50' : 'border-slate-300 bg-slate-50'}`}
        >
          <UploadCloud className="h-7 w-7 text-brand-700" />
          {file ? (
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <FileSpreadsheet className="h-4 w-4 text-brand-700" /> {file.name}
              <span className="text-xs font-normal text-slate-500">({Math.max(1, Math.round(file.size / 1000))} KB)</span>
            </p>
          ) : (
            <p className="text-sm text-slate-600">Drag a .csv / .xlsx file here, or choose one</p>
          )}
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            id="statement-file"
            onChange={(e) => choose(e.target.files?.[0])}
          />
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()} disabled={uploading}>
              Choose file
            </Button>
            <Button size="sm" onClick={upload} isLoading={uploading} disabled={!file}>
              Upload & match
            </Button>
          </div>
        </div>

        {summary && (
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Upload result">
            {[
              ['Credits found', summary.credits_found],
              ['New evidence', summary.new_evidence],
              ['Already uploaded', summary.duplicates_skipped],
              ['Matched to pending', summary.matched_pending_payments],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-xl border border-line bg-white p-3">
                <dt className="text-[11px] font-bold uppercase text-slate-500">{label}</dt>
                <dd className="text-xl font-extrabold text-slate-900">{value as number}</dd>
              </div>
            ))}
            {(summary.invalid_rows ?? 0) > 0 && (
              <p className="col-span-full text-[12px] font-semibold text-amber-700">
                {summary.invalid_rows} row(s) could not be read and were skipped. Check the file if credits are missing.
              </p>
            )}
          </dl>
        )}
      </section>

      <FilterBar open search={search} onSearchChange={setSearch}
        searchPlaceholder="Search this page by reference or narration..."
        onClear={() => { setSource(''); setMatchFilter(''); setSearch(''); }}
        hasActiveFilters={source !== '' || matchFilter !== '' || search !== ''}>
        <FilterSelect label="Source" value={source} onChange={setSource} allLabel="All sources"
          options={[{ value: 'BANK_STATEMENT', label: 'Bank statement' }, { value: 'GATEWAY', label: 'Gateway' }]} />
        <FilterSelect label="Link" value={matchFilter} onChange={setMatchFilter} allLabel="All"
          options={[{ value: 'unmatched', label: 'Unmatched only' }]} />
      </FilterBar>

      <DataTable<EvidenceItem>
        columns={columns}
        rows={visibleRows}
        rowKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={load}
        emptyTitle="No evidence recorded yet"
        emptyDescription="Gateway callbacks and uploaded bank credits appear here."
        footer={
          <Pagination currentPage={page} totalItems={total} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
        }
      />
    </div>
  );
};
