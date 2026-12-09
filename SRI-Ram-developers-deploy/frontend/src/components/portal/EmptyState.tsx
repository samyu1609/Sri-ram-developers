import React from 'react';
import { Inbox, type LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Button } from './Button';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  actionLabel?: string;
  onAction?: () => void;
  /** Render without its own card (inside a table body / card). */
  bare?: boolean;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon: Icon = Inbox,
  actionLabel,
  onAction,
  bare,
  className,
}) => (
  <div
    className={cn(
      'flex flex-col items-center justify-center px-6 py-12 text-center',
      !bare && 'portal-card',
      className,
    )}
  >
    <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-brand-200/70 bg-brand-50 text-brand-700">
      <Icon className="h-10 w-10" strokeWidth={1.5} aria-hidden />
    </div>
    <h3 className="text-sm font-bold text-slate-900">{title}</h3>
    {description && <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-600">{description}</p>}
    {actionLabel && onAction && (
      <Button className="mt-5" size="sm" variant="accent" onClick={onAction}>
        {actionLabel}
      </Button>
    )}
  </div>
);
