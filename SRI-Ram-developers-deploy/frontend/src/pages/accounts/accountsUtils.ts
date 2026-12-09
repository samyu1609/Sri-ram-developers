import { formatINR } from '@/utils/formatters';

/** Readable message from an API error (api.ts already maps server errors to Error.message). */
export const errMsg = (e: unknown, fallback = 'Something went wrong. Please try again.'): string => {
  const m = (e as { message?: unknown } | null)?.message;
  return typeof m === 'string' && m.trim() ? m : fallback;
};

/** Money arrives as a decimal string. Display only: all arithmetic below is done in integer paise. */
export const inr = (amount: string | number | null | undefined): string => {
  if (amount === null || amount === undefined || amount === '') return '-';
  const n = Number(amount);
  return Number.isFinite(n) ? formatINR(n) : '-';
};

/** "1234.5" -> 123450 (integer paise). Returns null for anything that is not a plain amount with <= 2 decimals. */
export const toPaise = (value: string | number | null | undefined): number | null => {
  const s = String(value ?? '').trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  return Number(whole) * 100 + Number((frac + '00').slice(0, 2));
};

export const fromPaise = (paise: number): string => {
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(Math.round(paise));
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
};

/** What can still be refunded on a payment, in paise. */
export const refundablePaise = (amount: string, refunded: string): number =>
  Math.max((toPaise(amount) ?? 0) - (toPaise(refunded) ?? 0), 0);

export const fmtWhen = (iso?: string | null): string => {
  if (!iso) return '-';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '-'
    : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/** Show only the last 4 digits of an account number in lists. */
export const maskAccount = (n: string): string => (n.length > 4 ? `${'•'.repeat(n.length - 4)}${n.slice(-4)}` : n);
