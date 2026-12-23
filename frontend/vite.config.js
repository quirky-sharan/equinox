import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    headers: { 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups' }, // lets the Google window report back
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
  build: { chunkSizeWarningLimit: 700 }, // three.js, loaded only after the page is up
  test: { environment: 'node' },
})
