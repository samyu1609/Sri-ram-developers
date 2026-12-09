import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Button } from './Button';
import { usePt } from './i18n';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  bare?: boolean;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({ title, message, onRetry, bare, className }) => {
  const { pt } = usePt();
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center px-6 py-12 text-center',
        !bare && 'portal-card',
        className,
      )}
    >
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
        <AlertTriangle className="h-10 w-10" strokeWidth={1.5} aria-hidden />
      </div>
      <h3 className="text-sm font-bold text-slate-900">
        {title ?? pt('portal.common.errorTitle', 'Something went wrong')}
      </h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-600">
        {message ?? pt('portal.common.errorMessage', 'We could not load this data. Please try again.')}
      </p>
      {onRetry && (
        <Button
          className="mt-5"
          size="sm"
          variant="secondary"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={onRetry}
        >
          {pt('portal.common.retry', 'Retry')}
        </Button>
      )}
    </div>
  );
};
