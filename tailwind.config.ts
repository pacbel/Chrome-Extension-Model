import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './pages/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
    './src/**/*.{js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f2f6ff',
          100: '#e2ecff',
          200: '#c3d7ff',
          300: '#9cbaff',
          400: '#6f95ff',
          500: '#4169ff',
          600: '#2e4edb',
          700: '#233cb0',
          800: '#1e3390',
          900: '#1e2c76'
        }
      }
    }
  },
  plugins: []
};

export default config;
