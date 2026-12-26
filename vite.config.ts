import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
  const siteUrl = (env.VITE_SITE_URL || (host ? `https://${host}` : 'http://localhost:3000')).replace(/\/$/, '')
  return {
    root: 'frontend',
    envDir: '..',
    plugins: [react(), { name: 'evio-social-preview', transformIndexHtml: html => html.replaceAll('__EVIO_SITE_URL__', siteUrl) }],
    build: {
      outDir: '../dist',
      emptyOutDir: true,
    },
    server: {
      port: 3000,
      open: false,
    },
  }
})
