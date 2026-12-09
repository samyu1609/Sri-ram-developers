import React from 'react';
import { cn } from '@/utils/cn';

interface PageShellProps {
  children: React.ReactNode;
  className?: string;
  /** Remove the max-width cap (rare: full-bleed reports). */
  fluid?: boolean;
}

/**
 * Wrapper every portal page renders inside: max width, 24px vertical rhythm,
 * fade-in. `min-w-0` keeps wide tables from forcing page-level horizontal scroll.
 */
export const PageShell: React.FC<PageShellProps> = ({ children, className, fluid }) => (
  <div
    className={cn(
      'mx-auto w-full min-w-0 space-y-6 animate-fade-in',
      !fluid && 'max-w-[1600px]',
      className,
    )}
  >
    {children}
  </div>
);
