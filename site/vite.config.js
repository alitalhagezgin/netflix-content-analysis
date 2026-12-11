import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves a project site from /<repo-name>/. The deploy workflow
// sets BASE_PATH from the repository name; locally we default to this repo's name.
export default defineConfig({
  plugins: [react()],
  base: process.env.BASE_PATH ?? '/netflix-content-analysis/',
  // Recharts alone is ~400 kB minified; one bundle is fine for a single static page.
  build: { chunkSizeWarningLimit: 800 },
})
