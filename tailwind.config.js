/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#06C167',
          dark: '#05A357',
          light: '#E8FAF0',
          accent: '#111110',
          muted: '#F6F6F6'
        },
        // Customer app: deep green for actions, yellow for highlights
        forest: '#0A4A35',
        sun: '#FFC72C',
        caution: '#E8950A',
        critical: '#E54D2E'
      },
      fontFamily: {
        outfit: ['Outfit', 'sans-serif'],
        inter: ['Inter', 'sans-serif']
      },
      boxShadow: {
        'mobile-frame': '0 25px 60px -15px rgba(0, 0, 0, 0.35), 0 0 0 12px #1c1c1e, 0 0 0 14px #3a3a3c',
        'bottom-bar': '0 -4px 20px rgba(0, 0, 0, 0.06)',
        'card-soft': '0 4px 16px rgba(0, 0, 0, 0.04)',
        // Tailwind v4 names used throughout the components
        xs: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        '2xs': '0 1px rgba(0, 0, 0, 0.05)'
      },
      backdropBlur: {
        xs: '2px'
      }
    },
  },
  plugins: [],
}
