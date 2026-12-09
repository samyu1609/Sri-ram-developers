import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'glass' | 'gold' | 'flat';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  variant = 'default',
  padding = 'md',
  ...props
}) => {
  const baseStyles = 'rounded-2xl transition-all duration-200';

  const paddingStyles = {
    none: '',
    sm: 'p-4',
    md: 'p-6',
    lg: 'p-8',
  };

  const variantStyles = {
    default: 'bg-white border border-slate-200/90 shadow-sm text-slate-950 font-medium hover:border-emerald-300/80 transition-all',
    glass: 'bg-white/95 backdrop-blur-xl border border-slate-200/90 shadow-md text-slate-950 font-medium',
    gold: 'bg-gradient-to-br from-emerald-50/70 via-white to-emerald-50/50 border border-emerald-200 shadow-md text-slate-950 hover:border-emerald-300',
    flat: 'bg-white border border-slate-200 text-slate-950 font-medium',
  };

  return (
    <div
      className={twMerge(clsx(baseStyles, paddingStyles[padding], variantStyles[variant], className))}
      {...props}
    >
      {children}
    </div>
  );
};
