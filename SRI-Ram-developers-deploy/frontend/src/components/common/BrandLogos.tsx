import React from 'react';

/**
 * Brand marks used everywhere the company name appears:
 *   [ S crest ]  SRI RAM CITY / HOME DEVELOPERS  [ lion ]
 * Crest always sits on the LEFT of the name, lion always on the RIGHT, directly beside it.
 */
const SIZES = {
  xs: 'h-8 sm:h-9',
  sm: 'h-10 sm:h-11',
  md: 'h-11 sm:h-14',
  lg: 'h-14 sm:h-18',
  xl: 'h-16 sm:h-20 lg:h-24',
  hero: 'h-14 sm:h-20 lg:h-24',
} as const;

export type BrandLogoSize = keyof typeof SIZES;

interface MarkProps {
  size?: BrandLogoSize;
  className?: string;
}

export const CrestMark: React.FC<MarkProps> = ({ size = 'md', className = '' }) => (
  <img
    src="/images/logo-crest.png"
    alt="Sri Ram City Home Developers crest"
    className={`${SIZES[size]} w-auto object-contain shrink-0 drop-shadow-[0_2px_6px_rgba(6,78,59,0.25)] ${className}`}
  />
);

export const LionMark: React.FC<MarkProps> = ({ size = 'md', className = '' }) => (
  <img
    src="/images/logo-lion.png"
    alt="Sri Ram City lion emblem"
    className={`${SIZES[size]} w-auto object-contain shrink-0 drop-shadow-[0_2px_6px_rgba(6,78,59,0.25)] ${className}`}
  />
);

interface LockupProps {
  size?: BrandLogoSize;
  /** Hide the lion on very small screens (keeps the name readable). */
  lionClassName?: string;
  className?: string;
  children: React.ReactNode;
}

/** Crest (left) + name block (children) + lion (right). */
export const BrandLockup: React.FC<LockupProps> = ({ size = 'md', lionClassName = '', className = '', children }) => (
  <div className={`flex items-center gap-2.5 sm:gap-3 min-w-0 ${className}`}>
    <CrestMark size={size} />
    <div className="min-w-0">{children}</div>
    <LionMark size={size} className={lionClassName} />
  </div>
);
