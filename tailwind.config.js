/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: '#FAF5ED',
          warm: '#F3EADC',
          card: '#FFFDF9',
          border: '#DFD5C6',
        },
        espresso: {
          DEFAULT: '#231F20',
          muted: '#594D46',
          soft: '#665850',
        },
        terracotta: {
          DEFAULT: '#7A2E22',
          hover: '#612319',
          light: '#F6ECEA',
        },
        sage: {
          DEFAULT: '#4A5D43',
          light: '#E9EFE6',
        },
        brass: {
          DEFAULT: '#C69C53',
          light: '#F7EFE0',
        },
        charcoal: {
          DEFAULT: '#181513',
          surface: '#221E1B',
          elevated: '#2C2622',
          border: '#3D342E',
        },
      },
      fontFamily: {
        serif: ['"Fraunces"', 'Lora', 'Georgia', 'serif'],
        editorial: ['Lora', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
      boxShadow: {
        heirloom: '0 4px 20px -4px rgba(35, 31, 32, 0.08), 0 1px 3px rgba(35, 31, 32, 0.05)',
        'heirloom-lg': '0 14px 36px -8px rgba(35, 31, 32, 0.14), 0 4px 12px rgba(35, 31, 32, 0.06)',
      },
    },
  },
  plugins: [],
};
