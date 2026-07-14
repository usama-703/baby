/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ivory: '#fcf8f0',
        cream: '#f7ebd4',
        beige: '#e7d3b2',
        gold: '#c79b44',
        emerald: '#2b6a4f',
        charcoal: '#2b2a28',
      },
      fontFamily: {
        display: ['"Iowan Old Style"', 'Georgia', 'serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 15px 40px rgba(43, 106, 79, 0.12)',
      },
    },
  },
  plugins: [],
};
