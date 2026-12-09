import React from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Button } from './Button';
import { usePt } from './i18n';

interface FilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  /** Collapsible: wire to ModuleBanner's search toggle. Defaults to open. */
  open?: boolean;
  /** Extra filters (FilterSelect, FilterDate ...). */
  children?: React.ReactNode;
  onClear?: () => void;
  /** Show the Clear button. Defaults to "search is not empty". */
  hasActiveFilters?: boolean;
  className?: string;
  /** Hide the search box (filters-only bars). */
  hideSearch?: boolean;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  search,
  onSearchChange,
  searchPlaceholder,
  open = true,
  children,
  onClear,
  hasActiveFilters,
  className,
  hideSearch = false,
}) => {
  const { pt } = usePt();
  if (!open) return null;
  const showClear = onClear && (hasActiveFilters ?? search.length > 0);
  const placeholder = searchPlaceholder ?? pt('portal.common.search', 'Search...');

  return (
    <div className={cn('portal-card flex flex-wrap items-end gap-3 p-3.5 animate-fade-in sm:p-4', className)}>
      {!hideSearch && (
      <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          strokeWidth={1.8}
          aria-hidden
        />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="portal-field h-9 pl-9"
        />
      </div>
      )}
      {children}
      {showClear && (
        <Button
          variant="secondary"
          size="md"
          onClick={onClear}
          leftIcon={<X className="h-3.5 w-3.5" />}
        >
          {pt('portal.common.clear', 'Clear')}
        </Button>
      )}
    </div>
  );
};

interface FilterSelectProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  /** Label of the "no filter" option (value ''). Omit to have no empty option. */
  allLabel?: string;
  className?: string;
}

export const FilterSelect: React.FC<FilterSelectProps> = ({ label, value, onChange, options, allLabel, className }) => (
  <label className={cn('block min-w-[140px]', className)}>
    {label && <span className="portal-label mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</span>}
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="portal-field h-9 cursor-pointer py-0"
      aria-label={label ?? allLabel}
    >
      {allLabel !== undefined && <option value="">{allLabel}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  </label>
);

interface FilterDateProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export const FilterDate: React.FC<FilterDateProps> = ({ label, value, onChange, className }) => (
  <label className={cn('block min-w-[140px]', className)}>
    {label && <span className="portal-label mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</span>}
    <input
      type="date"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="portal-field h-9 py-0"
      aria-label={label}
    />
  </label>
);
