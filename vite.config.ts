import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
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
          const dir = resolve(import.meta.dirname, 'public/maps')
          mkdirSync(dir, { recursive: true })
          writeFileSync(resolve(dir, name), Buffer.concat(chunks))
          res.end('ok')
        })
      })
    },
  }
}

/** The 3D model is only the source the map images are rendered from; the app never loads it. */
function dropModel(): Plugin {
  return {
    name: 'kas-drop-model',
    apply: 'build',
    writeBundle: (options) => rmSync(resolve(options.dir ?? 'dist', 'models'), { recursive: true, force: true }),
  }
}

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    saveMaps(),
    dropModel(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,webp,png}'],
        globIgnores: ['models/**'],
      },
      manifest: {
        id: './',
        name: 'MuscleDex: Gym Workout Plan',
        short_name: 'MuscleDex',
        description: 'Muscle map, 300+ exercises and a weekly training plan. Works offline.',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#08090a',
        theme_color: '#08090a',
        categories: ['fitness', 'health', 'sports'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 1200,
  },
})
