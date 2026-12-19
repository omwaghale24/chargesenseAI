/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        dark: {
          950: '#050709',
          900: '#080B12',
          850: '#0D1117',
          800: '#111827',
          750: '#161D2B',
          700: '#1F2937',
          600: '#374151',
          500: '#4B5563',
        },
        brand: {
          DEFAULT: '#00E676', // Electric Green (Ecogears-inspired vivid)
          light: '#69F0AE',
          dark: '#00C853',
          muted: '#00E67620',
        },
        electric: {
          DEFAULT: '#00E676',
          cyan: '#00BCD4',
          blue: '#2979FF',
          purple: '#AA00FF',
          orange: '#FF6D00',
        },
        ev: {
          green: '#00E676',
          cyan: '#00BCD4',
          blue: '#2979FF',
          purple: '#9C27B0',
          gold: '#FFD600',
          red: '#FF1744',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Space Grotesk', 'sans-serif'],
        space: ['Space Grotesk', 'Plus Jakarta Sans', 'sans-serif'],
      },
      animation: {
        'fade-up': 'fadeUp 0.6s ease forwards',
        'fade-in': 'fadeIn 0.4s ease forwards',
        'slide-right': 'slideRight 0.5s ease forwards',
        'glow-pulse': 'glowPulse 2s ease-in-out infinite',
        'ticker': 'ticker 30s linear infinite',
        'float': 'float 3s ease-in-out infinite',
        'shimmer': 'shimmer 2s infinite',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideRight: {
          '0%': { opacity: '0', transform: 'translateX(-20px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        glowPulse: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(0,230,118,0.3)' },
          '50%': { boxShadow: '0 0 40px rgba(0,230,118,0.6)' },
        },
        ticker: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
}
