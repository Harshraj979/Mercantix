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
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      colors: {
        paper: '#F7F4EE',
        linen: '#FDFBF7',
        sand: '#EFE9DF',
        ink: {
          DEFAULT: '#1F1B16',
          secondary: '#5E554A',
          muted: '#7B7266',
        },
        ember: {
          DEFAULT: '#B44C2E',
          hover: '#9A3D22',
        },
        primary: {
          50: '#FDF6F3',
          100: '#FAEAE3',
          500: '#C95D3D',
          600: '#B44C2E',
          700: '#9A3D22',
        },
      },
      transitionTimingFunction: {
        craft: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
