/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        torn: {
          background: '#0f172a',
          surface: '#15223b',
          accent: '#38bdf8',
          success: '#22c55e',
          danger: '#ef4444'
        }
      }
    }
  },
  plugins: []
};
