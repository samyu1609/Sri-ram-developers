import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

export type PortalButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'accent'
  /** legacy alias of `accent` (old ui/common Button name) */
  | 'gold';
export type PortalButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: PortalButtonVariant;
  size?: PortalButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANTS: Record<Exclude<PortalButtonVariant, 'gold'>, string> = {
  primary: 'bg-brand-800 text-white hover:bg-brand-900 border border-brand-800 shadow-sm',
  secondary: 'bg-white text-slate-800 hover:bg-slate-50 border border-slate-300 shadow-sm',
  outline: 'bg-transparent text-brand-800 hover:bg-brand-50 border border-brand-800/30',
  ghost: 'bg-transparent text-slate-700 hover:bg-brand-50 hover:text-brand-800 border border-transparent',
  danger: 'bg-rose-600 text-white hover:bg-rose-700 border border-rose-600 shadow-sm',
  accent:
    'bg-brand-500 text-white hover:bg-brand-600 border border-brand-500 shadow-[0_4px_14px_rgba(16,185,129,0.4)]',
};

/** Height scale: sm 32px, md 36px, lg 44px. */
const SIZES: Record<PortalButtonSize, string> = {
  sm: 'min-h-8 py-1 px-3 text-xs gap-1.5',
  md: 'min-h-9 py-1.5 px-4 text-[13px] gap-2',
  lg: 'min-h-11 py-2 px-6 text-sm gap-2.5',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      fullWidth,
      className,
      children,
      disabled,
      type = 'button',
      ...props
    },
    ref,
  ) => {
    const resolved = variant === 'gold' ? 'accent' : variant;
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        className={cn(
          'inline-flex max-w-full select-none items-center justify-center rounded-lg text-center font-semibold leading-tight',
          'transition-all duration-150 active:scale-[0.98] cursor-pointer',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:ring-offset-1',
          'disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
          VARIANTS[resolved],
          SIZES[size],
          fullWidth && 'w-full',
          className,
        )}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
        ) : (
          leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>
        )}
        {children != null && <span className="min-w-0 break-words">{children}</span>}
        {!isLoading && rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
      </button>
    );
  },
);
Button.displayName = 'PortalButton';
