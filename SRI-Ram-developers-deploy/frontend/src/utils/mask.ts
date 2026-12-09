/**
 * Privacy helpers – show only the last 4 characters of sensitive IDs.
 *   Aadhaar : XXXX XXXX 9127
 *   PAN     : XXXXXX920K  (last 4 visible)
 */
const clean = (v: string) => (v || '').replace(/\s+/g, '');

export const maskAadhaar = (value?: string): string => {
  const v = clean(value || '');
  if (!v) return '';
  if (v.length <= 4) return v;
  const last4 = v.slice(-4);
  const hidden = 'X'.repeat(Math.max(v.length - 4, 8));
  const full = hidden + last4;
  return full.replace(/(.{4})(?=.)/g, '$1 ').trim();
};

export const maskPan = (value?: string): string => {
  const v = clean(value || '').toUpperCase();
  if (!v) return '';
  if (v.length <= 4) return v;
  return 'X'.repeat(v.length - 4) + v.slice(-4);
};

/** Age in completed years from an ISO date (yyyy-mm-dd). Returns '' if invalid. */
export const calcAge = (dob?: string): string => {
  if (!dob) return '';
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age >= 0 ? String(age) : '';
};
