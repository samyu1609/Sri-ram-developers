import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown, type LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { Skeleton } from './LoadingState';
import { usePt } from './i18n';

export interface DataColumn<T> {
  key: string;
  header: React.ReactNode;
  /** Numbers / currency => 'right'. Status / dates => 'center' is fine. Default 'left'. */
  align?: 'left' | 'center' | 'right';
  width?: string | number;
  /** Cell renderer. Falls back to `row[key]`. */
  render?: (row: T, index: number) => React.ReactNode;
  sortable?: boolean;
  /** Value used for sorting when it differs from `row[key]`. */
  sortValue?: (row: T) => string | number | null | undefined;
  /** Hide the column below a breakpoint (progressive disclosure on phones). */
  hideBelow?: 'sm' | 'md' | 'lg' | 'xl';
  /** Allow text to wrap (long Tamil / address text). Default is single line. */
  wrap?: boolean;
  className?: string;
}

export interface SortState {
  key: string;
  dir: 'asc' | 'desc';
}

export interface DataTableTotals {
  label?: React.ReactNode;
  /** Footer cell content by column key (GlobalPageTotals equivalent). */
  cells: Record<string, React.ReactNode>;
}

export interface DataTableProps<T> {
  columns: DataColumn<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  /** Renders the last, centred, sticky-right actions column. Use <RowActions />. */
  actions?: (row: T) => React.ReactNode;
  actionsHeader?: React.ReactNode;
  actionsWidth?: number | string;

  selectable?: boolean;
  selectedKeys?: string[];
  onSelectionChange?: (keys: string[]) => void;
  onRowClick?: (row: T) => void;

  loading?: boolean;
  skeletonRows?: number;
  error?: string | null;
  onRetry?: () => void;

  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: LucideIcon;
  emptyAction?: { label: string; onClick: () => void };

  totals?: DataTableTotals;
  defaultSort?: SortState;
  /** Slot rendered inside the card under the table (put <Pagination /> here). */
  footer?: React.ReactNode;
  /** Max height of the scroll area; header is sticky inside it. */
  maxHeightClass?: string;
  caption?: string;
  className?: string;
}

const HIDE: Record<NonNullable<DataColumn<unknown>['hideBelow']>, string> = {
  sm: 'hidden sm:table-cell',
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
  xl: 'hidden xl:table-cell',
};
const ALIGN = { left: 'text-left', center: 'text-center', right: 'text-right tabular-nums' } as const;

const compare = (a: unknown, b: unknown): number => {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
};

/**
 * THE portal table. Typed columns, sticky brand-50 header, zebra rows, 1px grid lines,
 * checkbox column, centred actions column, sortable headers, totals row,
 * and built-in skeleton / empty / error states. Scrolls horizontally INSIDE its card only.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  actions,
  actionsHeader,
  actionsWidth = 132,
  selectable,
  selectedKeys = [],
  onSelectionChange,
  onRowClick,
  loading,
  skeletonRows = 6,
  error,
  onRetry,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  emptyAction,
  totals,
  defaultSort,
  footer,
  maxHeightClass = 'max-h-[68vh]',
  caption,
  className,
}: DataTableProps<T>) {
  const { pt } = usePt();
  const [sort, setSort] = useState<SortState | null>(defaultSort ?? null);

  const sortedRows = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return rows;
    const val = (r: T) => (col.sortValue ? col.sortValue(r) : (r as Record<string, unknown>)[col.key]);
    const out = [...rows].sort((a, b) => compare(val(a), val(b)));
    return sort.dir === 'desc' ? out.reverse() : out;
  }, [rows, columns, sort]);

  const selected = useMemo(() => new Set(selectedKeys), [selectedKeys]);
  const keys = useMemo(() => sortedRows.map((r, i) => rowKey(r, i)), [sortedRows, rowKey]);
  const allSelected = keys.length > 0 && keys.every((k) => selected.has(k));
  const someSelected = !allSelected && keys.some((k) => selected.has(k));

  const headCheckbox = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (headCheckbox.current) headCheckbox.current.indeterminate = someSelected;
  }, [someSelected]);

  const toggleAll = () => onSelectionChange?.(allSelected ? [] : keys);
  const toggleOne = (key: string) =>
    onSelectionChange?.(selected.has(key) ? selectedKeys.filter((k) => k !== key) : [...selectedKeys, key]);

  const toggleSort = (key: string) =>
    setSort((s) => (s?.key === key ? (s.dir === 'asc' ? { key, dir: 'desc' } : null) : { key, dir: 'asc' }));

  const colCount = columns.length + (selectable ? 1 : 0) + (actions ? 1 : 0);

  const th =
    'sticky top-0 z-10 whitespace-nowrap border-b border-r border-slate-200 bg-brand-50 px-3 py-2.5 text-[12px] font-bold text-brand-800 last:border-r-0';
  const td = 'border-b border-r border-slate-200 px-3 py-2.5 text-[12px] text-slate-800 last:border-r-0';
  const checkbox = 'h-4 w-4 cursor-pointer rounded border-slate-300 accent-brand-800';

  const rowBg = (isSelected: boolean, idx: number, sticky: boolean) =>
    isSelected
      ? sticky
        ? 'bg-brand-100'
        : 'bg-brand-100/60'
      : cn(
          idx % 2 === 1 ? 'bg-slate-50' : 'bg-white',
          sticky ? 'group-hover:bg-brand-50' : 'group-hover:bg-brand-50/60',
        );

  const stateRow = (content: React.ReactNode) => (
    <tr>
      <td colSpan={colCount} className="bg-white p-0">
        {content}
      </td>
    </tr>
  );

  return (
    <div className={cn('portal-card overflow-hidden', className)}>
      <div className={cn('portal-scroll overflow-auto', maxHeightClass)}>
        <table className="w-full border-separate border-spacing-0 text-left text-[12px]">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {selectable && (
                <th className={cn(th, 'w-10 text-center')} scope="col">
                  <input
                    ref={headCheckbox}
                    type="checkbox"
                    className={checkbox}
                    checked={allSelected}
                    onChange={toggleAll}
                    disabled={keys.length === 0}
                    aria-label={pt('portal.common.selectAll', 'Select all rows')}
                  />
                </th>
              )}
              {columns.map((col) => {
                const active = sort?.key === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    style={col.width != null ? { width: col.width, minWidth: col.width } : undefined}
                    aria-sort={active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={cn(th, ALIGN[col.align ?? 'left'], col.hideBelow && HIDE[col.hideBelow])}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={cn(
                          'inline-flex cursor-pointer items-center gap-1 font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 rounded',
                          col.align === 'right' && 'flex-row-reverse',
                        )}
                      >
                        <span>{col.header}</span>
                        {active ? (
                          sort!.dir === 'asc' ? (
                            <ArrowUp className="h-3 w-3" aria-hidden />
                          ) : (
                            <ArrowDown className="h-3 w-3" aria-hidden />
                          )
                        ) : (
                          <ChevronsUpDown className="h-3 w-3 opacity-40" aria-hidden />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
              {actions && (
                <th
                  scope="col"
                  style={{ width: actionsWidth, minWidth: actionsWidth }}
                  className={cn(th, 'text-center max-sm:right-0 max-sm:z-20')}
                >
                  {actionsHeader ?? pt('portal.common.actions', 'Actions')}
                </th>
              )}
            </tr>
          </thead>

          <tbody>
            {error
              ? stateRow(<ErrorState bare message={error} onRetry={onRetry} />)
              : loading
                ? Array.from({ length: skeletonRows }, (_, r) => (
                    <tr key={`sk-${r}`}>
                      {Array.from({ length: colCount }, (_, c) => (
                        <td key={c} className={cn(td, 'bg-white')}>
                          <Skeleton className="h-4 w-full max-w-[160px]" />
                        </td>
                      ))}
                    </tr>
                  ))
                : sortedRows.length === 0
                  ? stateRow(
                      <EmptyState
                        bare
                        icon={emptyIcon}
                        title={emptyTitle ?? pt('portal.common.noRecords', 'No records found')}
                        description={
                          emptyDescription ?? pt('portal.common.noRecordsHint', 'Try changing the search or filters.')
                        }
                        actionLabel={emptyAction?.label}
                        onAction={emptyAction?.onClick}
                      />,
                    )
                  : sortedRows.map((row, idx) => {
                      const key = keys[idx];
                      const isSelected = selected.has(key);
                      return (
                        <tr
                          key={key}
                          onClick={onRowClick ? () => onRowClick(row) : undefined}
                          aria-selected={selectable ? isSelected : undefined}
                          className={cn('group', onRowClick && 'cursor-pointer')}
                        >
                          {selectable && (
                            <td className={cn(td, 'w-10 text-center', rowBg(isSelected, idx, false))}>
                              <input
                                type="checkbox"
                                className={checkbox}
                                checked={isSelected}
                                onClick={(e) => e.stopPropagation()}
                                onChange={() => toggleOne(key)}
                                aria-label={pt('portal.common.selectRow', 'Select row')}
                              />
                            </td>
                          )}
                          {columns.map((col) => {
                            const content = col.render
                              ? col.render(row, idx)
                              : ((row as Record<string, unknown>)[col.key] as React.ReactNode);
                            return (
                              <td
                                key={col.key}
                                className={cn(
                                  td,
                                  ALIGN[col.align ?? 'left'],
                                  col.wrap ? 'whitespace-normal break-words' : 'whitespace-nowrap',
                                  col.hideBelow && HIDE[col.hideBelow],
                                  rowBg(isSelected, idx, false),
                                  col.className,
                                )}
                              >
                                {content ?? '—'}
                              </td>
                            );
                          })}
                          {actions && (
                            <td
                              onClick={(e) => e.stopPropagation()}
                              className={cn(
                                td,
                                'text-center max-sm:sticky max-sm:right-0',
                                rowBg(isSelected, idx, true),
                              )}
                            >
                              {actions(row)}
                            </td>
                          )}
                        </tr>
                      );
                    })}
          </tbody>

          {totals && !loading && !error && sortedRows.length > 0 && (
            <tfoot>
              <tr>
                {selectable && <td className="border-t-2 border-brand-800/30 bg-brand-50" />}
                {columns.map((col, i) => (
                  <td
                    key={col.key}
                    className={cn(
                      'whitespace-nowrap border-r border-t-2 border-slate-200 border-t-brand-800/30 bg-brand-50 px-3 py-2.5 text-[12px] font-bold text-brand-900 last:border-r-0',
                      ALIGN[col.align ?? 'left'],
                      col.hideBelow && HIDE[col.hideBelow],
                    )}
                  >
                    {totals.cells[col.key] ?? (i === 0 ? (totals.label ?? pt('portal.common.total', 'Total')) : null)}
                  </td>
                ))}
                {actions && <td className="border-t-2 border-brand-800/30 bg-brand-50" />}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {footer}
    </div>
  );
}
