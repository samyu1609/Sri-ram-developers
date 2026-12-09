import React, { useId, useState } from 'react';
import { cn } from '@/utils/cn';

/**
 * Small, dependency-free visual kit for the Leader and Member dashboards (pure SVG + Tailwind).
 * Every component renders from plain numbers passed in by the page, so nothing here invents data.
 */

export const Panel: React.FC<{
  title: string;
  hint?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ title, hint, action, className, children }) => (
  <section className={cn('rounded-2xl border border-slate-200 bg-white shadow-sm', className)}>
    <header className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 px-5 py-4">
      <div className="min-w-0">
        <h2 className="text-sm font-bold text-slate-900">{title}</h2>
        {hint ? <p className="mt-0.5 text-xs text-slate-500">{hint}</p> : null}
      </div>
      {action}
    </header>
    <div className="p-5">{children}</div>
  </section>
);

/** Circular progress. `value` of `max`; the centre shows the label, the caption sits underneath. */
export const Ring: React.FC<{
  value: number;
  max: number;
  size?: number;
  label: string;
  caption?: string;
  /** Tailwind stroke class for the filled arc. */
  strokeClass?: string;
  trackClass?: string;
  textClass?: string;
}> = ({ value, max, size = 132, label, caption, strokeClass = 'stroke-amber-300', trackClass = 'stroke-white/15', textClass = 'text-white' }) => {
  const stroke = 11;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ratio = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label}${caption ? ` ${caption}` : ''}`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={trackClass} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${c * ratio} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            className={cn(strokeClass, 'transition-[stroke-dasharray] duration-700')}
          />
        </svg>
        <div className={cn('absolute inset-0 flex flex-col items-center justify-center leading-tight', textClass)}>
          <span className="text-2xl font-extrabold tabular-nums">{label}</span>
        </div>
      </div>
      {caption ? <span className={cn('text-[11px] font-semibold opacity-80', textClass)}>{caption}</span> : null}
    </div>
  );
};

export type LevelRow = { level: number; filled: number; slots: number };

/**
 * One bar per binary-tree level. The bar is the share of that level's slots that are filled, so a Leader can
 * see at a glance which generation still has room (level n has 2^n slots).
 */
export const LevelStack: React.FC<{ levels: LevelRow[]; levelLabel: (n: number) => string }> = ({ levels, levelLabel }) => (
  <ul className="space-y-2.5">
    {levels.map((row) => {
      const pct = row.slots > 0 ? Math.min(100, Math.round((row.filled / row.slots) * 100)) : 0;
      const full = row.filled >= row.slots;
      return (
        <li key={row.level} className="grid grid-cols-[4.5rem_1fr_5.5rem] items-center gap-3 text-xs">
          <span className="font-semibold text-slate-700">{levelLabel(row.level)}</span>
          <div
            className="h-3 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={row.slots}
            aria-valuenow={row.filled}
            aria-label={levelLabel(row.level)}
          >
            <div
              className={cn('h-full rounded-full transition-[width] duration-700', full ? 'bg-brand-700' : 'bg-brand-400')}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-right font-semibold tabular-nums text-slate-600">
            {row.filled} / {row.slots}
          </span>
        </li>
      );
    })}
  </ul>
);

export type BarItem = { key: string; label: string; value: number; barClass: string };

/** Horizontal comparison bars scaled to the largest value in the list. */
export const StatusBars: React.FC<{ items: BarItem[]; emptyText: string }> = ({ items, emptyText }) => {
  const max = Math.max(0, ...items.map((i) => i.value));
  if (max === 0) return <p className="py-6 text-center text-sm text-slate-500">{emptyText}</p>;
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.key} className="text-xs">
          <div className="mb-1 flex justify-between">
            <span className="font-medium text-slate-700">{i.label}</span>
            <span className="font-bold tabular-nums text-slate-900">{i.value}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div className={cn('h-full rounded-full transition-[width] duration-700', i.barClass)} style={{ width: `${(i.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
};

export type SeriesPoint = { date: string; count: number; amount?: string };

/** Area + line chart for one daily series. `metric` picks count or the money amount (string from the API). */
export const TrendChart: React.FC<{
  data: SeriesPoint[];
  metric: 'count' | 'amount';
  format: (n: number) => string;
  emptyText: string;
  height?: number;
  colorClass?: string;
}> = ({ data, metric, format, emptyText, height = 200, colorClass = 'text-brand-600' }) => {
  const gid = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const values = data.map((d) => (metric === 'amount' ? Number(d.amount || 0) : d.count));
  const total = values.reduce((a, b) => a + b, 0);
  if (data.length === 0 || total === 0) return <p className="py-10 text-center text-sm text-slate-500">{emptyText}</p>;

  const W = 640;
  const padL = 8;
  const padR = 8;
  const padT = 14;
  const padB = 24;
  const innerW = W - padL - padR;
  const innerH = height - padT - padB;
  const max = Math.max(...values) * 1.15 || 1;
  const x = (i: number) => padL + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const y = (v: number) => padT + innerH - (v / max) * innerH;
  const line = values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(values.length - 1).toFixed(1)},${padT + innerH} L${x(0).toFixed(1)},${padT + innerH} Z`;
  const shown = hover ?? values.length - 1;

  return (
    <div className={colorClass}>
      <div className="mb-2 flex items-baseline justify-between text-xs">
        <span className="font-semibold text-slate-600">{data[shown].date}</span>
        <span className="text-base font-extrabold tabular-nums text-slate-900">{format(values[shown])}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${height}`} className="h-auto w-full" role="img" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={padL} x2={W - padR} y1={padT + innerH * f} y2={padT + innerH * f} className="stroke-slate-100" strokeWidth="1" />
        ))}
        <path d={area} fill={`url(#${gid})`} />
        <path d={line} fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
        {values.map((v, i) => (
          <rect
            key={data[i].date}
            x={x(i) - innerW / Math.max(values.length, 1) / 2}
            y={padT}
            width={innerW / Math.max(values.length, 1)}
            height={innerH}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
          >
            <title>{`${data[i].date}: ${format(v)}`}</title>
          </rect>
        ))}
        <circle cx={x(shown)} cy={y(values[shown])} r="4.5" fill="currentColor" className="stroke-white" strokeWidth="2" />
        <text x={padL} y={height - 6} className="fill-slate-400 text-[10px]">{data[0].date}</text>
        <text x={W - padR} y={height - 6} textAnchor="end" className="fill-slate-400 text-[10px]">{data[data.length - 1].date}</text>
      </svg>
    </div>
  );
};

/** Compact segmented control used for the 7 / 30 / 90 day selector. */
export const RangeTabs: React.FC<{
  options: { value: number; label: string }[];
  value: number;
  onChange: (v: number) => void;
  ariaLabel: string;
}> = ({ options, value, onChange, ariaLabel }) => (
  <div role="group" aria-label={ariaLabel} className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        aria-pressed={o.value === value}
        onClick={() => onChange(o.value)}
        className={cn('rounded-md px-3 py-1.5 transition-colors', o.value === value ? 'bg-brand-800 text-white' : 'text-slate-600 hover:bg-slate-50')}
      >
        {o.label}
      </button>
    ))}
  </div>
);
