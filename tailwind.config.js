/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: '#FAF6F0',
          warm: '#F3ECE1',
          card: '#FFFDF9',
          border: '#E5DAC8',
        },
        espresso: {
          DEFAULT: '#2C221E',
          muted: '#61524A',
          soft: '#8A796F',
        },
        terracotta: {
          DEFAULT: '#B85D3B',
          hover: '#9E4B2D',
          light: '#F5E4DC',
        },
        sage: {
          DEFAULT: '#5A6B53',
          light: '#E8EFE5',
        },
        charcoal: {
          DEFAULT: '#1C1815',
          surface: '#25201C',
          elevated: '#302924',
          border: '#3F352E',
        },
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Lora', 'Georgia', 'serif'],
        editorial: ['Lora', 'Georgia', 'serif'],
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
      boxShadow: {
        heirloom: '0 4px 20px -4px rgba(44, 34, 30, 0.08), 0 1px 3px rgba(44, 34, 30, 0.05)',
        'heirloom-lg': '0 14px 36px -8px rgba(44, 34, 30, 0.14), 0 4px 12px rgba(44, 34, 30, 0.06)',
      },
    },
  },
  plugins: [],
};
