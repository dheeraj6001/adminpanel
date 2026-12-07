import process from 'node:process'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // In dev, /auth, /api and /assets are proxied to the backend so calls stay
  // same-origin and need no CORS. The base URL comes from VITE_API_URL
  // (.env.development); VITE_BACKEND_URL, if set, overrides it for the proxy only.
  const target = (env.VITE_BACKEND_URL || env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '')

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 8102,
      proxy: Object.fromEntries(['/auth', '/api', '/assets'].map((p) => [p, { target, changeOrigin: true }])),
    },
  }
})
