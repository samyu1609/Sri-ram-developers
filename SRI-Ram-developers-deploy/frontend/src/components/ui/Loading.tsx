import React from 'react';
import { cn } from '@/utils/cn';

export interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({ size = 'md', className }) => {
  const sizes = {
    sm: 'w-4 h-4 border-2',
    md: 'w-8 h-8 border-3',
    lg: 'w-12 h-12 border-4',
  };

  return (
    <div
      className={cn(
        'animate-spin rounded-full border-emerald-500 border-t-transparent',
        sizes[size],
        className
      )}
    />
  );
};

export const PageLoader: React.FC<{ message?: string }> = ({ message = 'Loading Sri Ram City...' }) => {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 space-y-4">
      <div className="relative flex items-center justify-center">
        <div className="w-16 h-16 rounded-full border-4 border-navy-100 border-t-emerald-500 animate-spin" />
        <div className="absolute font-serif text-xs font-bold text-navy-900 tracking-wider">SRC</div>
      </div>
      <p className="text-sm font-medium text-navy-600 animate-pulse">{message}</p>
    </div>
  );
};

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => {
  return (
    <div className={cn('animate-pulse rounded-md bg-navy-100/70', className)} />
  );
};

