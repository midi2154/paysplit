/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Figma "Gray" ramp, used as the app's ink/text scale.
        ink: {
          950: '#171918',
          900: '#1f201f',
          800: '#2a2b2a',
          700: '#464646',
          600: '#555653',
          500: '#7c7c7c',
          400: '#9a9a9a',
          300: '#c2c2c2',
          200: '#d7d7d7',
          100: '#ebebeb',
          50: '#f5f5f5',
        },
        // Figma canvas tints.
        mist: {
          50: '#fbfdff',
          100: '#f7f7f7',
          200: '#efefef',
        },
        // Figma primary blue ramp (Blue 500 is the primary action colour).
        brand: {
          50: '#ebf6fe',
          100: '#d6edfd',
          150: '#c2e5fc',
          200: '#addcfb',
          300: '#85caf9',
          400: '#5cb9f7',
          500: '#33a7f5',
          600: '#2986c4',
          700: '#1f6493',
          800: '#144362',
          900: '#0f324a',
        },
        line: '#e4e4e4',
        charcoal: '#171918',
        surface: '#fbfdff',
        gold: '#ff9538',
        danger: '#ff383c',
        warn: '#ff9538',
        success: '#34c759',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'Arimo', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 0 1px rgba(0, 0, 0, 0.25)',
        soft: '0 0 1px rgba(0, 0, 0, 0.25)',
      },
      borderRadius: {
        xl2: '1.25rem',
      },
    },
  },
  plugins: [],
};
