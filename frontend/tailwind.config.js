/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          900: '#0a0e1a',
          800: '#0f1629',
          700: '#1a2340',
          600: '#243058',
          500: '#2e3d6e',
        }
      }
    }
  },
  plugins: []
};
