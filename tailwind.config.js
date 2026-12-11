/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        nh: {
          ink: '#1a3338',
          inkHover: '#244148',
          text: '#0a1217',
          body: '#404040',
          muted: '#5b6b70',
          faint: '#8a979b',
          accent: '#0fddcc',
          accentText: '#0f766e',
          primary: '#059669',
          primaryHover: '#047857',
          line: '#e3e7e7',
          lineSoft: '#eef1f1',
          sunk: '#f4f6f6',
          blueCard: '#eef3fb',
          violetCard: '#f3effa',
          mintCard: '#e3f6ec',
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace']
      }
    },
  },
  plugins: [],
};
