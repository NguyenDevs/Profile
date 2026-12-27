import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const fromRoot = (path) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  appType: 'mpa',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: fromRoot('./index.html'),
        projects: fromRoot('./projects.html'),
      },
    },
  },
})
