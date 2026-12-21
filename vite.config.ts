import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/minesweeper/' : '/',
  plugins: [react()],
  server: {
    port: 3000,
    hmr: {
      port: 3001,
    },
  },
  build: {
    target: 'es2022',
    minify: 'terser',
    sourcemap: true,
  },
  optimizeDeps: {
    include: ['zustand', 'i18next', 'decimal.js', 'react-hot-toast'],
  },
}))
