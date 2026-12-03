/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        auto: {
          ink: '#071C19',
          forest: '#102B25',
          card: '#15352D',
          mint: '#B8D8C5',
          racing: '#D7193F',
          paper: '#F5F5F0',
          muted: '#A7B7AE',
          line: '#29463C',
        },
      },
      fontFamily: {
        display: ['Georgia', 'serif'],
        sans: ['Inter', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
