import React, { useState } from 'react';
import { AlertTriangle, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from './Button';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  error?: Error | unknown;
  onRetry?: () => void;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  message = 'We encountered an error while processing your request. Please try again.',
  error,
  onRetry,
  className = '',
}) => {
  const [showDetails, setShowDetails] = useState(false);
  const errorDetails = error instanceof Error ? error.stack || error.message : typeof error === 'string' ? error : JSON.stringify(error, null, 2);

  return (
    <div className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl bg-red-50/50 border border-red-200 shadow-sm ${className}`}>
      <div className="w-16 h-16 rounded-2xl bg-red-100/80 border border-red-300 flex items-center justify-center text-red-600 mb-4 shadow-sm">
        <AlertTriangle className="w-8 h-8" />
      </div>
      <h3 className="font-serif text-lg font-bold text-navy-900 mb-1">{title}</h3>
      <p className="text-sm text-navy-600 max-w-md mb-6 leading-relaxed">
        {message}
      </p>

      {onRetry && (
        <Button variant="primary" onClick={onRetry} className="inline-flex items-center gap-2">
          <RefreshCw className="w-4 h-4" />
          <span>Retry Request</span>
        </Button>
      )}

      {errorDetails && (
        <div className="mt-6 w-full max-w-lg text-left">
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="flex items-center gap-1.5 text-xs font-semibold text-navy-500 hover:text-navy-700 mx-auto mb-2"
          >
            <span>{showDetails ? 'Hide Technical Details' : 'Show Technical Details'}</span>
            {showDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          {showDetails && (
            <pre className="p-3 bg-slate-50 text-red-300 rounded-xl text-xs overflow-x-auto max-h-48 font-mono border border-navy-800">
              {errorDetails}
            </pre>
          )}
        </div>
      )}
    </div>
  );
};

