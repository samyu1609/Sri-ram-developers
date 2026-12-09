import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';
import { usePt } from './i18n';

interface LoadingStateProps {
  label?: string;
  bare?: boolean;
  className?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({ label, bare, className }) => {
  const { pt } = usePt();
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center gap-3 px-6 py-14 text-slate-600',
        !bare && 'portal-card',
        className,
      )}
    >
      <Loader2 className="h-8 w-8 animate-spin text-brand-700" aria-hidden />
      <p className="text-xs font-semibold">{label ?? pt('portal.common.loading', 'Loading...')}</p>
    </div>
  );
};

/** Skeleton block for card/KPI placeholders. */
export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('animate-pulse rounded-md bg-slate-200/70', className)} aria-hidden />
);
