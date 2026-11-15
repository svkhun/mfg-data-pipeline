/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans Thai"', '"Segoe UI"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        blue: {
          50: '#f1f4f7',
          100: '#e6edf3',
          200: '#d2dfe9',
          300: '#a9bfd1',
          400: '#829fb8',
          500: '#577e9f',
          600: '#345b7e',
          700: '#2f506e',
          800: '#30485e',
          900: '#263b4e',
        },
        industrial: {
          950: '#070b12',
          900: '#0d131f',
          850: '#111827',
          800: '#1b2436',
          700: '#28354d',
          600: '#3d4d6b',
        },
        mfg: {
          running: '#10b981',
          maintenance: '#f59e0b',
          jam: '#ef4444',
          fault: '#dc2626',
          idle: '#64748b'
        }
      },
    },
  },
  plugins: [],
}
