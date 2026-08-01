import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// ─────────────────────────────────────────────────────────────────────────────
// EK SERVER setup:
//   `npm run build` → frontend backend ke public/crm-static/ me build hota hai,
//   phir backend (port 4000) hi poora CRM + API dono serve karta hai. Ek hi server.
//
//   Dev mode (`npm run dev:frontend`) me abhi bhi alag port + proxy chalta hai
//   (fast hot-reload ke liye) — par asli "ek server" build wala hai.
// ─────────────────────────────────────────────────────────────────────────────
export default defineConfig(({ command }) => ({
  // Production build backend ke /crm-static/ path pe serve hoti hai; dev me root.
  base: command === 'build' ? '/crm-static/' : '/',
  plugins: [react(), tailwindcss()],
  build: {
    // Build seedha backend ke public folder me — wahan se backend serve karta hai.
    outDir: '../first-owner-crm-backend/public/crm-static',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    open: true,
    // Dev me /api calls backend (4000) pe proxy hoti hain (CORS ka jhanjhat nahi).
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },
}))
