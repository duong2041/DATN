import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
 plugins: [react()], cacheDir: '.vite-system-production',
 server: { port: 3001, strictPort: true, proxy: {
  '/api': { target: process.env.API_PROXY_TARGET || 'http://localhost:5000', changeOrigin: true },
  '/uploads': { target: process.env.API_PROXY_TARGET || 'http://localhost:5000', changeOrigin: true },
 } },
})