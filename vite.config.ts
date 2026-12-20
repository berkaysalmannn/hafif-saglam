import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { createHash } from 'node:crypto'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

/** Build only: the page may load and contact nothing but itself, so injected code has nowhere to run or send data. */
function contentSecurityPolicy(): Plugin {
  return {
    name: 'kas-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
          (m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`,
        )
        const policy = [
          "default-src 'self'",
          `script-src 'self' ${hashes.join(' ')}`,
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self' data:",
          "connect-src 'self' data: blob:",
          "worker-src 'self'",
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'none'",
        ].join('; ')
        return html.replace('<meta charset="UTF-8" />', `$&\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`)
      },
    },
  }
}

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
    contentSecurityPolicy(),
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
