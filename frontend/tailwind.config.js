/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        royal: {
          950: '#040711',
          900: '#070B18',
          800: '#0D1428',
          700: '#141E3A',
        },
        electric: {
          400: '#38BDF8',
          500: '#2563EB',
          600: '#1D4ED8',
        },
      },
      boxShadow: {
        glow: '0 0 40px -10px rgba(37, 99, 235, 0.45)',
        cyanGlow: '0 0 32px -8px rgba(6, 182, 212, 0.4)',
      },
    },
  },
  plugins: [],
}
