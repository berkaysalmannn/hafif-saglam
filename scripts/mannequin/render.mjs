// Renders exercise clips with the mannequin: node scripts/mannequin/render.mjs <move> <out.mp4> | --sheet <out.png> <move:t,...>
// Needs ffmpeg, Edge or Chrome, and MakeHuman's CC0 files in .art/mh (base.obj, default.mhskel, default_weights.mhw, three .target files).
import { createServer } from 'vite'
import { spawn, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
const slot = Number(process.env.SLOT ?? 0) // lets several renders run side by side
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mannequin-'))
const page = '<!doctype html><body style="margin:0"><script type="module" src="/scripts/mannequin/scene.js"></script>'
const serve = { name: 'mannequin', configureServer(s) { s.middlewares.use((q, r, next) => {
  const u = q.url.split('?')[0]
  if (u === '/mannequin') { r.setHeader('content-type', 'text/html'); return r.end(page) }
  if (u.startsWith('/mh/')) return r.end(fs.readFileSync('.art/mh/' + path.basename(u)))
  next()
}) } }
const srv = await createServer({ configFile: false, root: process.cwd(), logLevel: 'error', server: { port: 5311 + slot }, plugins: [serve], cacheDir: path.join(tmp, 'vite'), optimizeDeps: { noDiscovery: true, include: ['three'] } })
await srv.listen()
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(fs.existsSync)
const br = spawn(exe, ['--headless=new', `--remote-debugging-port=${9391 + slot}`, '--use-angle=d3d11', '--enable-gpu', '--force_high_performance_gpu', `--user-data-dir=${tmp}/p`, '--no-first-run', 'about:blank'])
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let tab
for (let i = 0; i < 60 && !tab; i++) { try { tab = (await (await fetch(`http://127.0.0.1:${9391 + slot}/json`)).json()).find((x) => x.type === 'page') } catch { await wait(250) } }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r))
let n = 0; const open = {}
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) open[d.id](d.result); else if (d.method === 'Runtime.exceptionThrown') console.log('ERR', d.params.exceptionDetails.exception?.description?.slice(0, 500)); else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') console.log('LOG', d.params.args.map((a) => a.value).join(' ').slice(0, 600)) }
const send = (method, params = {}) => new Promise((r) => { open[++n] = r; ws.send(JSON.stringify({ id: n, method, params })) })
const js = async (e) => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value }
try {
  await send('Runtime.enable'); await send('Page.navigate', { url: `http://localhost:${5311 + slot}/mannequin` })
  for (let i = 0; !(await js('window.ready===true')); i++) { if (i > 120) throw new Error('scene did not load'); await wait(500) }
  const save = (f, u) => fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'))
  const [a, b, c] = process.argv.slice(2)
  if (a === '--sheet') {
    const shots = c.split(','); let last
    for (const [i, s] of shots.entries()) { const [id, t] = s.split(':'); if (id !== last) await js(`load('${(last = id)}')`); const [u, info] = await js(`frame(${t ?? 0})`); save(`${tmp}/s${i}.jpg`, u); if (info) console.log(s, JSON.stringify(info)) }
    const cols = Math.min(shots.length, Number(process.env.COLS ?? 4))
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${tmp}/s%d.jpg`, '-vf', `${process.argv[6] ? 'crop=ih:ih,' : ''}scale=${process.argv[5] ?? 760}:-1:flags=lanczos,tile=${cols}x${Math.ceil(shots.length / cols)}`, '-frames:v', '1', b])
  } else if (a === '--eval') console.log(await js(b))
  else for (const id of a.split(',')) {
    // Several moves at once: <a,b,c> <folder>
    const out = a.includes(',') ? `${b}/${id}.mp4` : b, seconds = await js(`load('${id}')`), N = Math.round(seconds * 15)
    for (let i = 0; i < N; i++) save(`${tmp}/f${i}.jpg`, (await js(`frame(${i / N})`))[0])
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '15', '-i', `${tmp}/f%d.jpg`, '-vf', 'scale=1280:-2:flags=lanczos', '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', out])
    console.log(id, `${seconds}s, ${N} frames`)
  }
} finally { br.kill(); await srv.close(); await wait(500); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }) }
process.exit(0)
