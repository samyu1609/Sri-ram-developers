import React from 'react';
import { cn } from '@/utils/cn';

/** Accent palette for the 4px left border + tinted icon box. Brand first; the rest are semantic. */
export type KpiAccent = 'brand' | 'blue' | 'amber' | 'rose' | 'slate' | 'teal' | 'violet';

const ACCENT: Record<KpiAccent, { border: string; icon: string }> = {
  brand: { border: 'border-l-brand-500', icon: 'bg-brand-50 text-brand-700' },
  blue: { border: 'border-l-blue-500', icon: 'bg-blue-50 text-blue-600' },
  amber: { border: 'border-l-amber-500', icon: 'bg-amber-50 text-amber-600' },
  rose: { border: 'border-l-rose-500', icon: 'bg-rose-50 text-rose-600' },
  slate: { border: 'border-l-slate-400', icon: 'bg-slate-100 text-slate-600' },
  teal: { border: 'border-l-teal-500', icon: 'bg-teal-50 text-teal-600' },
  violet: { border: 'border-l-violet-500', icon: 'bg-violet-50 text-violet-600' },
};

export interface KpiItem {
  id: string;
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Preferred: pick an accent. */
  accent?: KpiAccent;
  /** Legacy escape hatches (existing pages pass Tailwind classes). Win over `accent`. */
  borderL?: string;
  iconWrap?: string;
  isActive?: boolean;
  /** Present => the card is a button that filters the list. */
  onClick?: () => void;
}

interface KpiGridProps {
  items: KpiItem[];
  className?: string;
}

/** 2 columns on phones, 3 on tablets, up to 4 / 5 / 6 on desktops depending on item count. */
const colsFor = (n: number) =>
  n <= 4
    ? 'grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4'
    : n === 5
      ? 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-5'
      : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-6';

export const KpiGrid: React.FC<KpiGridProps> = ({ items, className }) => (
  <div className={cn('grid gap-3.5', colsFor(items.length), className)}>
    {items.map((card) => {
      const Icon = card.icon;
      const interactive = Boolean(card.onClick);
      const accent = ACCENT[card.accent ?? 'brand'];
      return (
        <div
          key={card.id}
          role={interactive ? 'button' : undefined}
          tabIndex={interactive ? 0 : undefined}
          aria-pressed={interactive ? Boolean(card.isActive) : undefined}
          onClick={card.onClick}
          onKeyDown={(e) => {
            if (interactive && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              card.onClick?.();
            }
          }}
          className={cn(
            'flex min-w-0 items-center gap-3 rounded-2xl border border-l-4 border-line bg-card p-3.5 text-left shadow-card transition-all sm:p-4',
            card.borderL ?? accent.border,
            interactive &&
              'cursor-pointer hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50',
            card.isActive && 'ring-2 ring-brand-500/35',
          )}
        >
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
              card.iconWrap ?? accent.icon,
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="break-words text-[11px] font-bold leading-snug text-slate-600" title={card.label}>
              {card.label}
            </div>
            <div className="mt-0.5 break-words text-xl font-extrabold leading-tight text-slate-950 tabular-nums sm:text-2xl">
              {card.value}
            </div>
            {card.sub && (
              <div className="mt-0.5 break-words text-[10px] font-medium leading-snug text-slate-600" title={card.sub}>
                {card.sub}
              </div>
            )}
          </div>
        </div>
      );
    })}
  </div>
);
