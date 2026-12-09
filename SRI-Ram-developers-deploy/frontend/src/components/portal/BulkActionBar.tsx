import React from 'react';
import { Trash2, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Button } from './Button';
import { usePt } from './i18n';

interface BulkActionBarProps {
  /** Number of selected rows. The bar renders nothing when 0. */
  count: number;
  onClear: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
  /** Extra bulk actions (export selected, approve selected ...). */
  children?: React.ReactNode;
  className?: string;
}

/** Visible only while rows are selected; sits between FilterBar and DataTable. */
export const BulkActionBar: React.FC<BulkActionBarProps> = ({
  count,
  onClear,
  onDelete,
  deleteLabel,
  children,
  className,
}) => {
  const { pt } = usePt();
  if (count <= 0) return null;
  return (
    <div
      role="region"
      aria-live="polite"
      className={cn(
        'flex flex-col gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between animate-fade-in',
        className,
      )}
    >
      <div className="flex items-center gap-3 text-xs font-bold text-brand-900">
        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-800 px-2 text-[11px] text-white tabular-nums">
          {count}
        </span>
        <span>{pt('portal.common.selected', 'selected')}</span>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-white hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
        >
          <X className="h-3 w-3" aria-hidden />
          {pt('portal.common.clearSelection', 'Clear selection')}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        {onDelete && (
          <Button size="sm" variant="danger" leftIcon={<Trash2 className="h-3.5 w-3.5" />} onClick={onDelete}>
            {deleteLabel ?? pt('portal.common.deleteSelected', 'Delete selected')}
          </Button>
        )}
      </div>
    </div>
  );
};
