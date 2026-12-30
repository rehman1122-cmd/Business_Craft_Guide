/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      opacity: {
        8: '0.08',
      },
      colors: {
        pine: '#0c3b2e',
        moss: '#1f6b4a',
        brass: '#b08d4a',
        'brass-ink': '#6d5420',
        sand: '#f3efe6',
        paper: '#fbf9f4',
        ink: '#14221c',
        line: '#e4ddd0',
        rust: '#8c3d2f',
      },
      fontFamily: {
        sans: ['Outfit', 'system-ui', 'sans-serif'],
        serif: ['Fraunces', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 16px 40px -28px rgba(20, 34, 28, 0.45)',
        'card-dark': '0 16px 40px -28px rgba(0, 0, 0, 0.6)',
      },
    },
  },
  plugins: [],
}
