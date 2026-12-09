import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, leftIcon, rightIcon, className, id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-black uppercase tracking-wider text-slate-950 mb-1.5">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <div className="absolute left-3.5 text-brand-800 font-bold pointer-events-none flex items-center">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            className={twMerge(
              clsx(
                'w-full bg-white border-2 text-slate-950 font-semibold rounded-xl text-sm px-3.5 py-2.5 transition-all duration-200 placeholder:text-slate-400 placeholder:font-normal',
                'focus:outline-none focus:border-brand-800 focus:ring-2 focus:ring-emerald-500/20 shadow-xs',
                leftIcon && 'pl-10',
                rightIcon && 'pr-10',
                error ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-500/20' : 'border-slate-300 hover:border-emerald-400',
                className
              )
            )}
            {...props}
          />
          {rightIcon && (
            <div className="absolute right-3.5 text-brand-800 font-bold pointer-events-none flex items-center">
              {rightIcon}
            </div>
          )}
        </div>
        {error && <p className="mt-1 text-xs text-rose-700 font-bold">{error}</p>}
        {helperText && !error && <p className="mt-1 text-xs text-slate-700 font-semibold">{helperText}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
