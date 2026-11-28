/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      colors: {
        canvas: '#F9F9FB',
        surface: '#FFFFFF',
        well: '#F0F1F5',
        edge: '#E2E4EC',
        ink: {
          DEFAULT: '#111116',
          secondary: '#555566',
          muted: '#888899',
        },
        accent: {
          DEFAULT: '#E5484D',
          hover: '#CD2B31',
        },
        ok: '#16A34A',
        danger: '#DC2626',
        warn: '#D97706',
      },
      transitionTimingFunction: {
        craft: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
