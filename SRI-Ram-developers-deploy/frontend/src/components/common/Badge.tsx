import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { UserRole, MembershipLevel } from '../../types';
import { ShieldCheck, Award } from 'lucide-react';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?:
    | 'default'
    | 'success'
    | 'warning'
    | 'danger'
    | 'info'
    | 'gold'
    | 'silver'
    | 'diamond'
    | 'primary'
    | 'purple';
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  className,
  variant = 'default',
  size = 'sm',
  ...props
}) => {
  const baseStyles = 'inline-flex items-center font-black rounded-full tracking-wide';

  const sizeStyles = {
    sm: 'text-[11px] px-2.5 py-0.5 gap-1',
    md: 'text-xs px-3 py-1 gap-1.5',
  };

  const variantStyles = {
    default: 'bg-slate-100 text-slate-950 border-2 border-slate-300',
    success: 'bg-emerald-100 text-emerald-950 border-2 border-emerald-500 font-black',
    warning: 'bg-amber-100 text-amber-950 border-2 border-amber-500 font-black',
    danger: 'bg-rose-100 text-rose-950 border-2 border-rose-500 font-black',
    info: 'bg-emerald-100 text-emerald-950 border-2 border-emerald-500 font-black',
    gold: 'bg-amber-100 text-amber-950 border-2 border-amber-500 shadow-xs font-black',
    silver: 'bg-slate-100 text-slate-950 border-2 border-slate-400 font-black',
    diamond: 'bg-emerald-100 text-emerald-950 border-2 border-emerald-500 font-black',
    primary: 'bg-emerald-200 text-emerald-950 border-2 border-emerald-600 font-black',
    purple: 'bg-emerald-100 text-emerald-950 border-2 border-emerald-500 font-black',
  };

  return (
    <span className={twMerge(clsx(baseStyles, sizeStyles[size], variantStyles[variant], className))} {...props}>
      {children}
    </span>
  );
};

export const getStatusBadgeVariant = (status: string) => {
  switch (status?.toLowerCase()) {
    case 'active':
    case 'approved':
    case 'verified':
    case 'kyc_verified':
    case 'completed':
    case 'allocated':
    case 'available':
    case 'booked':
    case 'registered':
    case 'agreement_signed':
    case 'converted':
    case 'paid':
      return 'success';
    case 'pending':
    case 'processing':
    case 'in_progress':
    case 'under_review':
    case 'warm':
    case 'scheduled':
    case 'confirmed':
    case 'site_visit_scheduled':
    case 'calculated':
    case 'partially_paid':
      return 'warning';
    case 'rejected':
    case 'cancelled':
    case 'failed':
    case 'blocked':
    case 'suspended':
    case 'hot':
    case 'no_show':
      return 'danger';
    case 'cold':
    case 'closed':
      return 'silver';
    default:
      return 'default';
  }
};

export const getLevelBadgeVariant = (level: MembershipLevel | string): BadgeProps['variant'] => {
  switch (level?.toLowerCase()) {
    case 'primary':
    case 'stage 1':
      return 'info';
    case 'silver':
    case 'platinum':
    case 'stage 2':
      return 'silver';
    case 'gold':
    case 'diamond':
    case 'stage 3':
      return 'gold';
    case 'apex iv':
    case 'v':
    case 'stage 4':
    case 'stage 5':
      return 'primary';
    case 'apex vi':
    case 'vi':
    case 'stage 6':
      return 'purple';
    default:
      return 'default';
  }
};

export const RoleBadge: React.FC<{ role: UserRole | string; size?: 'sm' | 'md' }> = ({ role, size = 'sm' }) => {
  const norm = role?.toUpperCase() || 'CUSTOMER';

  const roleConfigs: Record<string, { bg: string; text: string; border: string; label: string }> = {
    SUPER_ADMIN: {
      bg: 'bg-rose-100',
      text: 'text-rose-950',
      border: 'border-rose-500',
      label: 'SUPER ADMIN',
    },
    ADMIN: {
      bg: 'bg-rose-100',
      text: 'text-rose-950',
      border: 'border-rose-400',
      label: 'ADMIN',
    },
    DIRECTOR: {
      bg: 'bg-amber-100',
      text: 'text-amber-950',
      border: 'border-amber-400',
      label: 'DIRECTOR',
    },
    ACCOUNTS: {
      bg: 'bg-amber-100',
      text: 'text-amber-950',
      border: 'border-amber-500',
      label: 'ACCOUNTS',
    },
    SALES_EXEC: {
      bg: 'bg-emerald-100',
      text: 'text-emerald-950',
      border: 'border-emerald-500',
      label: 'SALES EXEC',
    },
    STAFF: {
      bg: 'bg-emerald-100',
      text: 'text-emerald-950',
      border: 'border-emerald-400',
      label: 'STAFF',
    },
    LEADER: { bg: 'bg-amber-100', text: 'text-amber-950', border: 'border-amber-400', label: 'LEADER' },
    MEMBER: { bg: 'bg-emerald-100', text: 'text-emerald-950', border: 'border-emerald-400', label: 'MEMBER' },
    RERA_AGENT: {
      bg: 'bg-slate-100',
      text: 'text-slate-900',
      border: 'border-slate-400',
      label: 'RERA AGENT',
    },
    CUSTOMER: {
      bg: 'bg-emerald-100',
      text: 'text-emerald-950',
      border: 'border-emerald-400',
      label: 'BUYER',
    },
  };

  const config = roleConfigs[norm] || roleConfigs.CUSTOMER;
  const padding = size === 'sm' ? 'px-2.5 py-0.5 text-[10px]' : 'px-3 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono font-black tracking-wider rounded-md border-2 uppercase ${config.bg} ${config.text} ${config.border} ${padding}`}
      title={`System User Role: ${config.label}`}
    >
      <ShieldCheck className={size === 'sm' ? 'w-3.5 h-3.5 shrink-0 stroke-[2.5]' : 'w-4 h-4 shrink-0 stroke-[2.5]'} />
      {config.label}
    </span>
  );
};

export const MembershipBadge: React.FC<{ level: MembershipLevel | string; size?: 'sm' | 'md' }> = ({
  level,
  size = 'sm',
}) => {
  const norm = level?.toUpperCase() || 'PRIMARY';

  const levelConfigs: Record<string, { bg: string; text: string; border: string; label: string }> = {
    PRIMARY: {
      bg: 'bg-slate-100',
      text: 'text-slate-950',
      border: 'border-slate-400',
      label: 'PRIMARY',
    },
    SILVER: {
      bg: 'bg-slate-100',
      text: 'text-slate-950',
      border: 'border-slate-400',
      label: 'SILVER TIER',
    },
    GOLD: {
      bg: 'bg-amber-100',
      text: 'text-amber-950',
      border: 'border-amber-500',
      label: 'GOLD CLUB',
    },
    DIAMOND: {
      bg: 'bg-emerald-100',
      text: 'text-emerald-950',
      border: 'border-emerald-500',
      label: 'DIAMOND',
    },
    V: {
      bg: 'bg-emerald-100',
      text: 'text-emerald-950',
      border: 'border-emerald-500',
      label: 'STAGE V',
    },
    VI: {
      bg: 'bg-gradient-to-r from-emerald-100 to-emerald-100',
      text: 'text-emerald-950',
      border: 'border-emerald-500 font-black',
      label: 'APEX VI',
    },
  };

  const config = levelConfigs[norm] || levelConfigs.PRIMARY;
  const padding = size === 'sm' ? 'px-3 py-0.5 text-[10px]' : 'px-3.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-black rounded-full border-2 ${config.bg} ${config.text} ${config.border} ${padding}`}
      title={`Membership Tier: ${config.label}`}
    >
      <Award className={size === 'sm' ? 'w-3.5 h-3.5 text-emerald-800 shrink-0 stroke-[2.5]' : 'w-4 h-4 text-emerald-800 shrink-0 stroke-[2.5]'} />
      {config.label}
    </span>
  );
};
