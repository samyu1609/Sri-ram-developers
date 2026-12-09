import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { cn } from '@/utils/cn';
import { usePt } from './i18n';

export interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  pageSizeOptions?: number[];
  className?: string;
}

/** 1 … 4 5 [6] 7 8 … 20  (numbers only, `null` = ellipsis) */
const buildPages = (page: number, total: number): (number | null)[] => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | null)[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(total - 1, page + 1);
  if (start > 2) pages.push(null);
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push(null);
  pages.push(total);
  return pages;
};

const pageBtn =
  'inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-semibold transition-colors cursor-pointer ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 disabled:cursor-not-allowed disabled:opacity-40';

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [5, 10, 25, 50],
  className,
}) => {
  const { pt } = usePt();
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(Math.max(1, currentPage), totalPages);
  const from = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalItems);

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-between gap-3 border-t border-line bg-slate-50 px-4 py-3 text-xs text-slate-700 sm:flex-row sm:px-5',
        className,
      )}
    >
      <label className="flex items-center gap-2.5 font-medium">
        <span>{pt('portal.common.rowsPerPage', 'Rows per page')}:</span>
        <select
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className="h-8 cursor-pointer rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        >
          {pageSizeOptions.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <span className="font-medium tabular-nums">
          {pt('portal.common.showing', 'Showing')} <strong className="text-slate-950">{from}</strong>–
          <strong className="text-slate-950">{to}</strong> {pt('portal.common.of', 'of')}{' '}
          <strong className="text-slate-950">{totalItems}</strong>
        </span>

        <nav className="flex items-center gap-1" aria-label={pt('portal.common.pagination', 'Pagination')}>
          <button
            type="button"
            className={cn(pageBtn, 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100')}
            onClick={() => onPageChange(1)}
            disabled={page <= 1}
            aria-label={pt('portal.common.firstPage', 'First page')}
            title={pt('portal.common.firstPage', 'First page')}
          >
            <ChevronsLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            className={cn(pageBtn, 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100')}
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label={pt('portal.common.previous', 'Previous')}
            title={pt('portal.common.previous', 'Previous')}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          {buildPages(page, totalPages).map((p, i) =>
            p === null ? (
              <span key={`gap-${i}`} className="px-1 text-slate-400" aria-hidden>
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                aria-current={p === page ? 'page' : undefined}
                className={cn(
                  pageBtn,
                  'tabular-nums',
                  p === page
                    ? 'border-brand-800 bg-brand-800 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-brand-50',
                )}
              >
                {p}
              </button>
            ),
          )}

          <button
            type="button"
            className={cn(pageBtn, 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100')}
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            aria-label={pt('portal.common.next', 'Next')}
            title={pt('portal.common.next', 'Next')}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            className={cn(pageBtn, 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100')}
            onClick={() => onPageChange(totalPages)}
            disabled={page >= totalPages}
            aria-label={pt('portal.common.lastPage', 'Last page')}
            title={pt('portal.common.lastPage', 'Last page')}
          >
            <ChevronsRight className="h-3.5 w-3.5" />
          </button>
        </nav>
      </div>
    </div>
  );
};
