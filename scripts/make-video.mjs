// Turns a raw exercise clip into the looping picture the app shows:
//   node scripts/make-video.mjs <clip.mp4> <exercise_id> [from+length in seconds] [crop w:h:x:y]
// Finds one full repetition whose first and last frame match, drops the sound, writes public/videos/<id>.avif (moving)
// and <id>-still.webp, and lists the exercise in src/data/videos.json. Needs ffmpeg. Check the form before adding a clip.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const [clip, id, cut, crop] = process.argv.slice(2)
const ids = JSON.parse(fs.readFileSync('src/data/exercises.json', 'utf8')).map((e) => e.id)
if (!clip || !ids.includes(id)) throw new Error(`usage: make-video.mjs <clip.mp4> <exercise_id>; unknown id "${id}"`)
const FPS = 12, w = 96, h = 54
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { maxBuffer: 1e9 })
const raw = ff('-i', clip, '-vf', `fps=${FPS},scale=${w}:${h},format=gray`, '-f', 'rawvideo', '-')
const n = Math.floor(raw.length / (w * h)), at = (i) => raw.subarray(i * w * h, (i + 1) * w * h)
const diff = (a, b) => { let d = 0; for (let k = 0; k < w * h; k++) d += (a[k] - b[k]) ** 2; return Math.sqrt(d / (w * h)) }
let best = [Infinity, 0, n - 1]
for (let a = 0; a < Math.min(FPS * 2, n); a++)
  for (let b = a + FPS * 2.5; b < Math.min(n, a + FPS * 6.5); b++) {
    // The middle of the loop must differ clearly, or nothing moves in it
    const d = diff(at(a), at(b)), mid = diff(at(a), at(Math.round((a + b) / 2)))
    if (mid < 4) continue
    const score = d + a * 0.01
    if (score < best[0]) best = [score, a, b]
  }
const [score, a, b] = best
const [from, len] = cut ? cut.split('+').map(Number) : [a / FPS, (b - a) / FPS]
const vf = [crop && `crop=${crop}`, 'scale=640:-2:flags=lanczos'].filter(Boolean).join(',')
fs.mkdirSync('public/videos', { recursive: true })
ff('-ss', `${from}`, '-t', `${len}`, '-i', clip, '-vf', `${vf},fps=${FPS + 3},format=yuv420p`, '-an', '-c:v', 'libsvtav1', '-crf', '23', '-preset', '4', '-g', '600', '-loop', '0', `public/videos/${id}.avif`)
ff('-ss', `${from}`, '-i', clip, '-vf', vf, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '80', `public/videos/${id}-still.webp`)
const list = 'src/data/videos.json', have = fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, 'utf8')) : []
fs.writeFileSync(list, JSON.stringify([...new Set([...have, id])].sort(), null, 2) + '\n')
console.log(id, `loop ${from.toFixed(2)}s + ${len.toFixed(2)}s, seam ${score.toFixed(2)},`, Math.round(fs.statSync(`public/videos/${id}.avif`).size / 1024), 'KB')
