/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#07120f',
          900: '#0b1a16',
          800: '#10241e',
          700: '#17332b',
          600: '#21473b',
        },
        mist: {
          50: '#f6f8f7',
          100: '#eef3f1',
          200: '#dce6e2',
        },
        brand: {
          50: '#eafaf1',
          100: '#cdf3de',
          200: '#9fe7c2',
          300: '#68d6a1',
          400: '#35bf80',
          500: '#17a368',
          600: '#0d8354',
          700: '#0c6744',
          800: '#0c5238',
          900: '#0a4430',
        },
        gold: '#f4c95d',
        danger: '#d64545',
        warn: '#b7791f',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(7,18,15,0.06), 0 8px 30px rgba(7,18,15,0.06)',
      },
      borderRadius: {
        xl2: '1.25rem',
      },
    },
  },
  plugins: [],
};
