import React from 'react';
import { cn } from '@/utils/cn';
import { usePt } from './i18n';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

/** The ONE status -> colour map for the whole portal (keys are lower-case). */
const STATUS_TONE: Record<string, StatusTone> = {
  // success (emerald)
  active: 'success',
  approved: 'success',
  paid: 'success',
  completed: 'success',
  verified: 'success',
  success: 'success',
  received: 'success',
  allocated: 'success',
  credited: 'success',
  // pending (amber)
  pending: 'warning',
  draft: 'warning',
  processing: 'warning',
  'pending review': 'warning',
  'pending allocation': 'warning',
  'needs update': 'warning',
  warning: 'warning',
  reserved: 'warning',
  // danger (rose)
  rejected: 'danger',
  failed: 'danger',
  overdue: 'danger',
  suspended: 'danger',
  missing: 'danger',
  // info (blue)
  info: 'info',
  new: 'info',
  available: 'info',
  'not started': 'info',
  // neutral (slate)
  inactive: 'neutral',
  closed: 'neutral',
  cancelled: 'neutral',
};

const TONE_CLASS: Record<StatusTone, string> = {
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  danger: 'bg-rose-50 text-rose-700 border-rose-200',
  info: 'bg-blue-50 text-blue-700 border-blue-200',
  neutral: 'bg-slate-100 text-slate-600 border-slate-200',
};

const DOT_CLASS: Record<StatusTone, string> = {
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  info: 'bg-blue-500',
  neutral: 'bg-slate-400',
};

export const getStatusTone = (status: string): StatusTone =>
  STATUS_TONE[String(status ?? '').trim().toLowerCase()] ?? 'neutral';

interface StatusBadgeProps {
  status: string;
  /** Override the label (already translated) while keeping the colour of `status`. */
  label?: React.ReactNode;
  /** Force a tone instead of looking `status` up in the map. */
  tone?: StatusTone;
  dot?: boolean;
  className?: string;
}

/**
 * Pill badge: tinted background + matching text, 11px bold. Uppercase only
 * for English (`.portal-badge` is neutralised for ta/hi in index.css).
 * Label is translated through `portal.status.<key>` with the raw status as fallback.
 */
export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label, tone, dot = true, className }) => {
  const { pt } = usePt();
  const resolved = tone ?? getStatusTone(status);
  const key = String(status ?? '').trim().toLowerCase().replace(/\s+/g, '_');
  const text = label ?? pt(`portal.status.${key}`, String(status ?? ''));
  return (
    <span
      className={cn(
        'portal-badge inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5',
        'text-[11px] font-bold uppercase leading-5 tracking-wide',
        TONE_CLASS[resolved],
        className,
      )}
    >
      {dot && <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', DOT_CLASS[resolved])} aria-hidden />}
      <span className="min-w-0 break-words" title={typeof text === 'string' ? text : undefined}>
        {text}
      </span>
    </span>
  );
};
