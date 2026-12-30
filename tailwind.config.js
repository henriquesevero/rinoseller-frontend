/** @type {import('tailwindcss').Config} */
const token = name => `rgb(var(--${name}) / <alpha-value>)`

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: token('bg'),
        surface: token('surface'),
        alt: token('alt'),
        line: token('line'),
        ink: token('ink'),
        muted: token('muted'),
        subtle: token('subtle'),
        accent: token('accent'),
        onaccent: token('onaccent'),
        flowout: token('flowout'),
        danger: token('danger'),
        success: token('success'),
        warn: token('warn'),
        info: token('info'),
      },
      textColor: { accent: token('accent-text') },
      fontFamily: {
        sans: ['"Instrument Sans"', '-apple-system', 'BlinkMacSystemFont', '"Helvetica Neue"', 'Arial', 'sans-serif'],
      },
      boxShadow: { card: 'var(--card-shadow)' },
    },
  },
  plugins: [],
}
