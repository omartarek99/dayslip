import type { Config } from 'tailwindcss';

// Every color, face, size, radius and shadow the app may use. Values live in src/styles/tokens.css.
const c = (v: string) => `rgb(var(--${v}) / <alpha-value>)`;

export default {
  content: ['./index.html', './ar/index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      paper: c('paper'),
      graphite: { DEFAULT: c('graphite'), soft: c('graphite-soft') },
      ballpoint: c('ballpoint'),
      sticky: { DEFAULT: c('sticky'), ink: c('on-sticky') },
      stamp: c('stamp'),
      rule: c('rule'),
      desk: c('desk'),
      receipt: { paper: 'rgb(var(--r-paper))', ink: 'rgb(var(--r-ink))' },
    },
    fontFamily: {
      sans: ['"Changa Variable"', 'system-ui', 'sans-serif'],
      display: ['Michroma', '"Changa Variable"', 'sans-serif'],
      receipt: ['VT323', '"Noto Kufi Arabic Variable"', 'monospace'],
      'receipt-head': ['Arial', 'Helvetica', '"Changa Variable"', 'sans-serif'],
    },
    fontSize: {
      xs: ['13px', 'var(--lh-xs)'],
      sm: ['15px', 'var(--lh-sm)'],
      base: ['17px', 'var(--lh-base)'],
      lg: ['21px', 'var(--lh-lg)'],
      xl: ['23px', 'var(--lh-xl)'],
      'r-sm': ['20px', 'var(--lh-r-sm)'],
      'r-md': ['22px', 'var(--lh-r-md)'],
      'r-lg': ['40px', 'var(--lh-r-lg)'],
    },
    fontWeight: { normal: '400', semibold: '600' },
    borderRadius: { none: '0', sm: '10px', DEFAULT: '9999px', md: '20px', full: '9999px' },
    boxShadow: {
      none: 'none',
      sheet: '0 12px 40px -12px rgb(0 0 0 / 0.35)',
      lift: '0 8px 20px -8px rgb(0 0 0 / 0.3)',
      receipt: '0 1px 1px rgb(0 0 0 / 0.12), 0 18px 32px -14px rgb(0 0 0 / 0.55)',
    },
    extend: {
      backgroundImage: {
        hatch: 'repeating-linear-gradient(135deg, rgb(var(--rule)) 0 1.5px, transparent 1.5px 9px)',
      },
      maxWidth: { measure: '64ch' },
    },
  },
} satisfies Config;
