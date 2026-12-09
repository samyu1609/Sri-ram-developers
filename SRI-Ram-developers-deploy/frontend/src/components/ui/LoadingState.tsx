import React from 'react';
import { Spinner, Skeleton } from './Loading';

export interface LoadingStateProps {
  message?: string;
  variant?: 'spinner' | 'skeleton-cards' | 'skeleton-table';
  count?: number;
  className?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  message = 'Loading data...',
  variant = 'spinner',
  count = 3,
  className = '',
}) => {
  if (variant === 'skeleton-cards') {
    return (
      <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 ${className}`}>
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="p-6 bg-white rounded-2xl border border-navy-100 shadow-sm space-y-4">
            <Skeleton className="h-44 w-full rounded-xl" />
            <Skeleton className="h-6 w-3/4 rounded-md" />
            <Skeleton className="h-4 w-full rounded-md" />
            <Skeleton className="h-4 w-5/6 rounded-md" />
            <div className="flex gap-3 pt-2">
              <Skeleton className="h-10 w-1/2 rounded-xl" />
              <Skeleton className="h-10 w-1/2 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'skeleton-table') {
    return (
      <div className={`bg-white rounded-2xl border border-navy-100 p-6 shadow-sm space-y-4 ${className}`}>
        <div className="flex justify-between items-center pb-2 border-b border-navy-100">
          <Skeleton className="h-7 w-48 rounded-md" />
          <Skeleton className="h-9 w-32 rounded-xl" />
        </div>
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="flex gap-4 items-center py-2">
            <Skeleton className="h-5 w-1/6 rounded-md" />
            <Skeleton className="h-5 w-2/6 rounded-md" />
            <Skeleton className="h-5 w-1/6 rounded-md" />
            <Skeleton className="h-5 w-1/6 rounded-md" />
            <Skeleton className="h-8 w-16 ml-auto rounded-lg" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={`flex flex-col items-center justify-center p-12 text-center rounded-2xl bg-white/80 border border-navy-100 shadow-sm ${className}`}>
      <div className="relative mb-4">
        <Spinner size="lg" />
      </div>
      <p className="text-sm font-medium text-navy-700 animate-pulse">{message}</p>
    </div>
  );
};

