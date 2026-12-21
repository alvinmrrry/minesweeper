/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'synergism': {
          'red': '#FF4444',
          'red-50': '#FFE5E5',
          'gold': '#FFD700',
          'gold-50': '#FFF9C4',
          'silver': '#C0C0C0',
          'silver-50': '#F5F5F5',
          'platinum': '#E5E4E2',
          'platinum-50': '#F8F8F7',
          'cyan': '#00FFFF',
          'cyan-50': '#E0FFFF',
          'purple': '#800080',
          'purple-50': '#E6B3E6',
          'blue': '#0000FF',
          'blue-50': '#ADD8E6',
          'green': '#008000',
          'green-50': '#90EE90',
          'pink': '#FFC0CB',
          'pink-50': '#FFE4E1',
          'orange': '#FFA500',
          'orange-50': '#FFE5B3'
        },
        'ui': {
          'border': '#2a2a2a',
          'input': '#505050',
          'ring': '#ffd700',
          'background': '#0a0a0a',
          'background-50': '#151515',
          'foreground': '#ffffff',
        }
      },
      keyframes: {
        'glow': {
          '0%, 100%': { opacity: '1', boxShadow: '0 0 20px var(--glow)' },
          '50%': { opacity: '0.5', boxShadow: '0 0 10px var(--glow)' }
        },
        'pulse': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.5' }
        }
      },
      animation: {
        'glow': 'glow 2s ease-in-out infinite',
        'pulse': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'
      }
    },
  },
  plugins: [],
}
