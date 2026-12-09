import React from 'react';
import { Inbox } from 'lucide-react';
import { Button } from './Button';

interface EmptyStateProps {
  title: string;
  description?: string;
  actionText?: string;
  onAction?: () => void;
  secondaryActionText?: string;
  onSecondaryAction?: () => void;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionText,
  onAction,
  secondaryActionText,
  onSecondaryAction,
  icon,
}) => {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-white/10 bg-white">
      <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-600 mb-4 shadow-inner">
        {icon || <Inbox className="w-8 h-8 text-emerald-500/60" />}
      </div>
      <h3 className="text-base font-bold text-slate-900 tracking-wide">{title}</h3>
      {description && (
        <p className="text-xs text-slate-600 max-w-sm mt-1 mb-6 leading-relaxed">
          {description}
        </p>
      )}
      <div className="flex items-center gap-3">
        {secondaryActionText && onSecondaryAction && (
          <Button variant="secondary" size="sm" onClick={onSecondaryAction}>
            {secondaryActionText}
          </Button>
        )}
        {actionText && onAction && (
          <Button variant="gold" size="sm" onClick={onAction}>
            {actionText}
          </Button>
        )}
      </div>
    </div>
  );
};
