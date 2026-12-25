// Stops a push that would publish keys, passwords, private files or personal details.
//   node scripts/check-secrets.mjs            checks every tracked file
//   (as .githooks/pre-push)                   also checks every commit about to be pushed
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

const git = (...a) => execFileSync('git', a, { encoding: 'latin1', maxBuffer: 1e9 })
const PUBLIC_MAIL = /^(gridfoxstudio@gmail\.com|noreply@anthropic\.com)$/i
const FILES = /(^|\/)\.env|\.(jks|keystore|p12|pfx|pem|key|aab|apk)$|(^|\/)(keystore|key|local)\.properties$|(^|\/)(google-services|client_secret[^/]*|credentials)\.json$/i
const TEXT = [
  ['Google API key', /AIza[\w-]{35}/],
  ['Google token', /ya29\.[\w-]{20}/],
  ['Google client secret', /GOCSPX-[\w-]{20}/],
  ['GitHub token', /gh[pousr]_\w{30}|github_pat_\w{20}/],
  ['API key', /\bsk-[\w-]{24}/],
  ['AWS key', /\bAKIA[0-9A-Z]{16}\b/],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['signing password', /(storePassword|keyPassword)\s*[=:]\s*["']?(?!keyProps)[^\s"'()]{4}/],
  ['personal folder', /[A-Z]:[\\/]+Users[\\/]+\w+/i],
]
const MAIL = /[\w.%+-]+@(gmail|hotmail|outlook|icloud|yahoo)\.com/gi

const found = new Set()
const checkText = (where, text) => {
  for (const [what, re] of TEXT) if (re.test(text)) found.add(`${what} in ${where}`)
  for (const mail of text.match(MAIL) ?? []) if (!PUBLIC_MAIL.test(mail)) found.add(`personal e-mail in ${where}`)
}
const SELF = 'scripts/check-secrets.mjs'
for (const f of git('ls-files', '-z').split('\0').filter(Boolean)) {
  if (FILES.test(f)) found.add(`private file ${f}`)
  if (f !== SELF && fs.existsSync(f)) checkText(f, fs.readFileSync(f, 'latin1'))
}

// git gives a pre-push hook "<local ref> <local sha> <remote ref> <remote sha>" lines
const input = process.argv.includes('--push') ? fs.readFileSync(0, 'utf8').trim() : ''
for (const line of input.split('\n').filter(Boolean)) {
  const [, local, , remote] = line.split(' ')
  if (/^0+$/.test(local)) continue
  const range = /^0+$/.test(remote) ? [local, '--not', '--remotes'] : [`${remote}..${local}`]
  for (const sha of git('rev-list', ...range).split('\n').filter(Boolean)) {
    const short = `commit ${sha.slice(0, 7)}`
    checkText(short, git('show', '-s', '--format=%an %ae %cn %ce %B', sha))
    for (const f of git('show', '--name-only', '--format=', sha).split('\n')) if (FILES.test(f)) found.add(`private file ${f} in ${short}`)
    checkText(short, git('show', '--format=', '--no-color', '-U0', sha, '--', '.', `:!${SELF}`).replace(/^-.*$/gm, ''))
  }
}

// Names the place only, never the value itself.
if (found.size) {
  console.error(`Push stopped, private data found:\n  ${[...found].join('\n  ')}`)
  process.exit(1)
}
console.log('no private data found')
