import { cpSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const fromRoot = (path) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: fromRoot('./index.html'),
        projects: fromRoot('./projects.html'),
        clock: fromRoot('./clock.html'),
      },
    },
  },
  plugins: [
    {
      name: 'copy-wallpaper-engine-project',
      closeBundle() {
        cpSync(fromRoot('./NguyenDevs'), fromRoot('./dist/NguyenDevs'), { recursive: true })
      },
    },
  ],
})
