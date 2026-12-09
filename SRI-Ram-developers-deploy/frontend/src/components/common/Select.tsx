import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { ChevronDown } from 'lucide-react';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: (SelectOption | string)[];
  error?: string;
  helperText?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, options, error, helperText, className, id, ...props }, ref) => {
    const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={selectId} className="block text-xs font-black uppercase tracking-wider text-slate-950 mb-1.5">
            {label}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            className={twMerge(
              clsx(
                'w-full bg-white border-2 text-slate-950 font-semibold rounded-xl text-sm px-3.5 py-2.5 pr-10 appearance-none transition-all duration-200 cursor-pointer shadow-xs',
                'focus:outline-none focus:border-brand-800 focus:ring-2 focus:ring-emerald-500/20',
                error ? 'border-rose-500' : 'border-slate-300 hover:border-emerald-400',
                className
              )
            )}
            {...props}
          >
            {options.map((opt) => {
              const val = typeof opt === 'string' ? opt : opt.value;
              const lbl = typeof opt === 'string' ? opt : opt.label;
              return (
                <option key={val} value={val} className="bg-white text-slate-950 font-bold">
                  {lbl}
                </option>
              );
            })}
          </select>
          <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-brand-800 font-bold pointer-events-none">
            <ChevronDown className="w-4 h-4 stroke-[2.5]" />
          </div>
        </div>
        {error && <p className="mt-1 text-xs text-rose-700 font-bold">{error}</p>}
        {helperText && !error && <p className="mt-1 text-xs text-slate-700 font-semibold">{helperText}</p>}
      </div>
    );
  }
);

Select.displayName = 'Select';
