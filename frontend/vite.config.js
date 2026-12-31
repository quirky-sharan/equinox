import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    fs: { allow: ['.', '../backend/help_lines.json'] },
    headers: { 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups' }, // lets the Google window report back
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
  // three.js, loaded only after the page is up. The manifest tells scripts/prerender.mjs which files each page needs.
  build: { chunkSizeWarningLimit: 700, manifest: !isSsrBuild },
  test: { environment: 'node' },
}))
