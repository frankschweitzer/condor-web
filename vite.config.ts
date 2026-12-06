/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The API lives behind /api: Firebase Hosting rewrites /api/** to the Cloud
// Run service (firebase.json). `npm run dev` proxies the same path, to the dev
// Cloud Run service by default or to API_PROXY_TARGET (e.g. a local
// condor-api on http://localhost:8080).
const apiTarget = process.env.API_PROXY_TARGET ?? 'https://condor-api-hpgw2rr6aq-uc.a.run.app'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
  },
})
