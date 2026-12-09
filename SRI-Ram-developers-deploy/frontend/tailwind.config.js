/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  // Classes assembled at runtime that the content scanner cannot see.
  safelist: ['action-btn-view', 'action-btn-edit', 'action-btn-delete', 'action-btn-approve', 'action-btn-solid'],
  theme: {
    extend: {
      colors: {
        // ── SRI Ram portal design tokens (single source of truth) ──────────
        // Values live in src/index.css (:root) as RGB channels so opacity
        // modifiers work: bg-brand-800, text-brand-800, ring-brand-500/40 ...
        brand: {
          50: 'rgb(var(--brand-50) / <alpha-value>)',
          100: 'rgb(var(--brand-100) / <alpha-value>)',
          200: 'rgb(var(--brand-200) / <alpha-value>)',
          300: 'rgb(var(--brand-300) / <alpha-value>)',
          400: 'rgb(var(--brand-400) / <alpha-value>)',
          500: 'rgb(var(--brand-500) / <alpha-value>)',
          600: 'rgb(var(--brand-600) / <alpha-value>)',
          700: 'rgb(var(--brand-700) / <alpha-value>)',
          800: 'rgb(var(--brand-800) / <alpha-value>)',
          900: 'rgb(var(--brand-900) / <alpha-value>)',
          950: 'rgb(var(--brand-950) / <alpha-value>)',
        },
        // Brochure gold: used sparingly for brand accents on the public site.
        aurum: {
          50: '#fdf8e7',
          100: '#f9edc4',
          200: '#f2db8a',
          300: '#e9c85a',
          400: '#d9b03c',
          500: '#c09328',
          600: '#9c751f',
          700: '#7a5a1a',
        },
        page: 'rgb(var(--page-bg) / <alpha-value>)',
        card: 'rgb(var(--card-bg) / <alpha-value>)',
        line: 'rgb(var(--border) / <alpha-value>)',
        // Semantic action colours (not brand)
        action: {
          view: '#2563eb',
          edit: '#0f172a',
          delete: '#ef4444',
        },
        // LEGACY aliases (navy / gold are emerald in disguise). Still referenced by the
        // public site and legacy pages; removed in Phase 6. Use `brand-*` for new code.
        // Emerald scale (kept for status/semantic use and public site)
        emerald: {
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
          950: '#042017',
        },
        navy: {
          50: '#f0fdf4',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#065f46',
          850: '#054e3a',
          900: '#064e3b', // Deep Forest Emerald
          950: '#042017', // Deepest Forest Night
        },
        surface: {
          dark: '#042017',
          card: '#064e3b',
          border: '#047857',
          hover: '#065f46',
          light: '#F8FAFC',
        },
        // Luxury Accents: Champagne Gold & Soft Rose
        gold: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          200: '#A7F3D0',
          300: '#6EE7B7',
          400: '#34D399',
          500: '#10B981',
          600: '#059669',
          700: '#047857',
          800: '#065F46',
          900: '#064E3B',
        },
        rose: {
          50: '#fff1f2',
          100: '#ffe4e6',
          200: '#fecdd3',
          300: '#fda4af',
          500: '#f43f5e',
          600: '#e11d48',
        },
        ivory: {
          50: '#FFFFFF',
          100: '#F4FAF6',
          200: '#E6F2EA',
          300: '#CFE3D6',
          400: '#A9C7B4',
          500: '#7FA38F',
        },
        midnight: '#042017',
        royal: '#064e3b',
      },
      fontFamily: {
        serif: ['LiningDigits', '"Playfair Display"', 'Cinzel', 'Georgia', 'Cambria', '"Noto Serif Tamil"', '"Noto Serif Devanagari"', 'serif'],
        sans: ['Inter', 'Manrope', 'system-ui', '-apple-system', '"Noto Sans Tamil"', '"Noto Sans Devanagari"', 'sans-serif'],
        display: ['LiningDigits', 'Outfit', 'Inter', '"Noto Sans Tamil"', '"Noto Sans Devanagari"', 'sans-serif'],
        tamil: ['LiningDigits', '"Noto Sans Tamil"', 'sans-serif'],
        'tamil-serif': ['LiningDigits', '"Noto Serif Tamil"', '"Noto Sans Tamil"', 'serif'],
        'hindi-serif': ['LiningDigits', '"Noto Serif Devanagari"', '"Noto Sans Devanagari"', 'serif'],
        hindi: ['LiningDigits', '"Noto Sans Devanagari"', 'sans-serif'],
      },
      boxShadow: {
        'gold-glow': '0 0 25px rgba(16, 185, 129, 0.35)',
        'emerald-glow': '0 0 25px rgba(16, 185, 129, 0.35)',
        'solar-glow': '0 0 50px rgba(16, 185, 129, 0.3)',
        'luxury': '0 15px 35px -10px rgba(4, 32, 23, 0.25)',
        'card': '0 4px 20px -2px rgba(4, 32, 23, 0.15)',
      },
      animation: {
        'hero-drift': 'heroDrift 28s ease-in-out infinite alternate',
        'fade-in': 'fadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-down': 'slideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'pulse-subtle': 'pulseSubtle 3s infinite ease-in-out',
        'scale-in': 'scaleIn 0.18s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'sheet-up': 'sheetUp 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'backdrop-in': 'backdropIn 0.18s ease-out forwards',
        'intro-ring': 'introRing 1.4s cubic-bezier(0.65, 0, 0.35, 1) 0.15s forwards',
        'intro-crest': 'introCrest 1s cubic-bezier(0.16, 1, 0.3, 1) both',
        'intro-rise': 'introRise 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'intro-lion': 'introLion 0.9s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'intro-line': 'introLine 0.9s ease-out forwards',
        'intro-glow': 'introGlow 3.6s ease-in-out infinite',
        'reveal-up': 'introRise 0.7s cubic-bezier(0.16, 1, 0.3, 1) both',
      },
      keyframes: {
        heroDrift: {
          '0%': { transform: 'scale(1.04) translate3d(0, 0, 0)' },
          '100%': { transform: 'scale(1.13) translate3d(-1.5%, -1%, 0)' },
        },
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          '0%': { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.96) translateY(6px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        sheetUp: {
          '0%': { opacity: '0', transform: 'translateY(24px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        backdropIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        introRing: { '0%': { strokeDashoffset: '1' }, '100%': { strokeDashoffset: '0' } },
        introCrest: { '0%': { opacity: '0', transform: 'scale(0.6) rotate(-8deg)' }, '100%': { opacity: '1', transform: 'scale(1) rotate(0)' } },
        introRise: { '0%': { opacity: '0', transform: 'translateY(14px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        introLion: { '0%': { opacity: '0', transform: 'translateX(24px)' }, '100%': { opacity: '1', transform: 'translateX(0)' } },
        introLine: { '0%': { width: '0' }, '100%': { width: '16rem' } },
        introGlow: { '0%, 100%': { opacity: '0.6', transform: 'translate(-50%, -50%) scale(1)' }, '50%': { opacity: '1', transform: 'translate(-50%, -50%) scale(1.08)' } },
        pulseSubtle: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.8' },
        },
      },
    },
  },
  plugins: [],
}
