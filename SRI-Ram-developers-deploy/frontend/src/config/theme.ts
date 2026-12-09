/**
 * Design tokens for places Tailwind classes cannot reach
 * (SVG attributes, chart libraries, print/export HTML templates).
 *
 * Keep in sync with the CSS variables in `index.css` (:root) and the
 * `brand` scale in `tailwind.config.js`. In JSX class names always use
 * Tailwind tokens (`bg-brand-800`) instead of these constants.
 */
export const BRAND = {
  50: '#ecfdf5',
  100: '#d1fae5',
  200: '#a7f3d0',
  300: '#6ee7b7',
  400: '#34d399',
  500: '#10b981',
  600: '#059669',
  700: '#047857',
  800: '#065f46',
  900: '#064e3b',
  950: '#022c22',
} as const;

export const PAGE_BG = '#f4faf6';
export const CARD_BG = '#ffffff';
export const BORDER = '#e2e8f0';

/** Semantic (non-brand) colours: actions and status. */
export const SEMANTIC = {
  view: '#2563eb',
  edit: '#0f172a',
  delete: '#ef4444',
  warning: '#f59e0b',
  danger: '#e11d48',
  info: '#3b82f6',
  neutral: '#64748b',
} as const;

/** Ordered palette for donut / referral-level style charts (brand first, then tints). */
export const CHART_PALETTE = [
  BRAND[800],
  BRAND[500],
  BRAND[400],
  BRAND[700],
  BRAND[300],
  BRAND[600],
  BRAND[200],
] as const;
