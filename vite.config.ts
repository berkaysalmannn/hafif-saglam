import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

/** Dev only: lets the map renderer page (?render-maps) save its images into public/maps. */
function saveMaps(): Plugin {
  return {
    name: 'kas-save-maps',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__kas/save', (req, res) => {
        const name = new URL(req.url ?? '', 'http://x').searchParams.get('name') ?? ''
        if (req.method !== 'POST' || !/^[a-z0-9-]+\.(png|webp)$/.test(name)) {
          res.statusCode = 400
          res.end('bad request')
          return
        }
        const chunks: Buffer[] = []
        req.on('data', (c: Buffer) => chunks.push(c))
        req.on('end', () => {
          const dir = resolve(__dirname, 'public/maps')
          mkdirSync(dir, { recursive: true })
          writeFileSync(resolve(dir, name), Buffer.concat(chunks))
          res.end('ok')
        })
      })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), saveMaps()],
  build: {
    chunkSizeWarningLimit: 1200,
  },
})
