import React from 'react';
import { cn } from '@/utils/cn';

interface FormSectionProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  /** Columns at the widest breakpoint. Forms are 1 col on phones, 2 on md, 3 on xl by default. */
  columns?: 1 | 2 | 3 | 4;
  /** Right side of the header (e.g. a "Copy from billing" link). */
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

const GRID: Record<NonNullable<FormSectionProps['columns']>, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 md:grid-cols-2',
  3: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3',
  4: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4',
};

/** Titled card with an icon and a responsive 12-col-style field grid. */
export const FormSection: React.FC<FormSectionProps> = ({
  title,
  description,
  icon,
  columns = 3,
  actions,
  className,
  children,
}) => (
  <section className={cn('portal-card overflow-hidden', className)}>
    <header className="flex items-center justify-between gap-3 border-b border-line bg-brand-50/60 px-4 py-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        {icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-800 text-white [&>svg]:h-4 [&>svg]:w-4">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="break-words font-sans text-sm font-bold leading-snug text-slate-950" title={title}>
            {title}
          </h2>
          {description && <p className="break-words text-[11px] leading-snug text-slate-500">{description}</p>}
        </div>
      </div>
      {actions}
    </header>
    <div className={cn('grid gap-4 p-4 sm:p-5', GRID[columns])}>{children}</div>
  </section>
);
