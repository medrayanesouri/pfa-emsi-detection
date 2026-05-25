/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        emsi: {
          green: {
            50: '#f1fcf5',
            100: '#e0f7e8',
            200: '#c2f0d3',
            500: '#10b981', // Neon bright green for boxes/indicators
            600: '#0b8b5c', // Medium brand green
            700: '#076945', // Primary brand deep green
            800: '#065236',
            900: '#053e2a',
            950: '#022116', // Sleek background deep green
          },
          gold: {
            50: '#fefcf3',
            100: '#fdf7e3',
            300: '#f9e29a',
            500: '#d4af37', // Brand Luxury Gold
            600: '#b89429',
            700: '#94731c',
            800: '#705414',
            950: '#2b1e03',
          },
          dark: {
            800: '#0f172a', // Dark Slate Blue
            900: '#0b0f19', // Premium Deep Dark
            950: '#05070c', // Pure elegant black-blue
          }
        }
      },
      boxShadow: {
        'neon-green': '0 0 15px rgba(16, 185, 129, 0.4)',
        'neon-gold': '0 0 15px rgba(212, 175, 55, 0.4)',
        'glass': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.05)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow-pulse': 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        glow: {
          '0%': { boxShadow: '0 0 5px rgba(16, 185, 129, 0.2)' },
          '100%': { boxShadow: '0 0 20px rgba(16, 185, 129, 0.6)' },
        }
      }
    },
  },
  plugins: [],
}
