import type { ModuleId } from '@/config/modules';

/**
 * Top-navbar colour per module.
 * The Header reads the module matched from the URL (getModuleByPath) and paints
 * its top bar, tinted background, accent line and breadcrumb with these colours.
 *
 * `solid`  - strong colour: top bar + accent line + title chip (white text on it is AA-safe)
 * `deep`   - darker shade: gradient end + breadcrumb text
 * `tint`   - very light wash used as the header background (dark text on it stays readable)
 * `border` - light border colour under the header
 *
 * Plain hex values (not Tailwind classes) because they are applied through inline styles,
 * so a new colour never needs a Tailwind safelist entry.
 */
export interface NavTheme {
  solid: string;
  deep: string;
  tint: string;
  border: string;
}

const T = {
  emerald: { solid: '#047857', deep: '#064e3b', tint: '#ecfdf5', border: '#a7f3d0' },
  blue:    { solid: '#1d4ed8', deep: '#1e3a8a', tint: '#eff6ff', border: '#bfdbfe' },
  violet:  { solid: '#6d28d9', deep: '#4c1d95', tint: '#f5f3ff', border: '#ddd6fe' },
  amber:   { solid: '#b45309', deep: '#78350f', tint: '#fffbeb', border: '#fde68a' },
  teal:    { solid: '#0f766e', deep: '#134e4a', tint: '#f0fdfa', border: '#99f6e4' },
  rose:    { solid: '#be123c', deep: '#881337', tint: '#fff1f2', border: '#fecdd3' },
  slate:   { solid: '#334155', deep: '#0f172a', tint: '#f8fafc', border: '#cbd5e1' },
  indigo:  { solid: '#4338ca', deep: '#312e81', tint: '#eef2ff', border: '#c7d2fe' },
  orange:  { solid: '#c2410c', deep: '#7c2d12', tint: '#fff7ed', border: '#fed7aa' },
  cyan:    { solid: '#0e7490', deep: '#164e63', tint: '#ecfeff', border: '#a5f3fc' },
} as const satisfies Record<string, NavTheme>;

export const DEFAULT_NAV_THEME: NavTheme = T.emerald;

/** One distinct colour per module so the user always knows which area they are in. */
export const MODULE_NAV_THEME: Record<ModuleId, NavTheme> = {
  dashboard: T.emerald,
  users: T.slate,
  leaders: T.indigo,
  memberOnboarding: T.teal,
  portfolio: T.cyan,
  myLeader: T.indigo,
  myDownline: T.violet,
  myRecords: T.blue,
  customers: T.teal,
  investments: T.blue,
  team: T.violet,
  levels: T.amber,
  commission: T.amber,
  land: T.orange,
  payments: T.blue,
  accountsDesk: T.cyan,
  verification: T.rose,
  reports: T.indigo,
  settings: T.slate,
  audit: T.rose,
  meetings: T.violet,
  cms: T.teal,
  profile: T.emerald,
};

export const navThemeFor = (id?: ModuleId | null): NavTheme =>
  (id && MODULE_NAV_THEME[id]) || DEFAULT_NAV_THEME;
