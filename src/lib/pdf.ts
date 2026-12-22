/**
 * A small PDF writer. Pages are drawn on a canvas, so every alphabet the app font covers prints correctly,
 * and app data can travel inside the file so the same PDF can be imported again.
 */
const W = 595
const H = 842
const M = 42
const SCALE = 200 / 72
const DATA_MARK = '%MUSCLEDEX-DATA '

/** The light theme's own colours, whatever theme is on screen: paper is white. */
function printColors() {
  const el = document.createElement('div')
  el.dataset.theme = 'light'
  document.body.append(el)
  const css = getComputedStyle(el)
  const get = (name: string) => css.getPropertyValue(name).trim()
  const out = { ink: get('--ink'), muted: get('--muted'), line: get('--line'), high: get('--m-high'), mid: get('--m-mid'), low: get('--m-low'), none: get('--m-none') }
  el.remove()
  return out
}
export type PrintColor = keyof ReturnType<typeof printColors>

interface TextStyle {
  size?: number
  weight?: number
  color?: PrintColor
  x?: number
  width?: number
  align?: 'left' | 'right'
  /** Cut with an ellipsis after this many lines. */
  lines?: number
}

export class PdfDoc {
  readonly left = M
  readonly width = W - 2 * M
  y = M
  private pages: HTMLCanvasElement[] = []
  private ctx!: CanvasRenderingContext2D
  private colors = printColors()
  private font = getComputedStyle(document.body).fontFamily
  private footer: string

  constructor(footer: string) {
    this.footer = footer
    this.page()
  }

  private page() {
    const c = document.createElement('canvas')
    c.width = Math.round(W * SCALE)
    c.height = Math.round(H * SCALE)
    this.ctx = c.getContext('2d')!
    this.ctx.scale(SCALE, SCALE)
    this.ctx.fillStyle = 'white'
    this.ctx.fillRect(0, 0, W, H)
    this.pages.push(c)
    this.y = M
  }

  /** Starts a new page unless this much height is left. */
  need(height: number) {
    if (this.y + height > H - M - 16) this.page()
  }

  private wrap(text: string, width: number, max: number): string[] {
    const fits = (s: string) => this.ctx.measureText(s).width <= width
    const lines: string[] = []
    let line = ''
    for (let word of text.split(/\s+/).filter(Boolean)) {
      if (fits(line ? `${line} ${word}` : word)) {
        line = line ? `${line} ${word}` : word
        continue
      }
      if (line) lines.push(line)
      while (word.length > 1 && !fits(word)) {
        let n = word.length - 1
        while (n > 1 && !fits(word.slice(0, n))) n--
        lines.push(word.slice(0, n))
        word = word.slice(n)
      }
      line = word
    }
    if (line) lines.push(line)
    if (lines.length <= max) return lines
    let last = lines[max - 1]
    while (last && !fits(`${last}…`)) last = last.slice(0, -1)
    return [...lines.slice(0, max - 1), `${last}…`]
  }

  private style({ size = 10, weight = 400 }: TextStyle) {
    this.ctx.font = `${weight} ${size}px ${this.font}`
    return size
  }

  /** Draws text with its top at `top` and returns the height it took. Does not move the cursor. */
  put(text: string, top: number, style: TextStyle = {}): number {
    const { color = 'ink', x = M, width = W - M - x, align = 'left', lines = 99 } = style
    const size = this.style(style)
    this.ctx.fillStyle = this.colors[color]
    this.ctx.textAlign = align
    const rows = this.wrap(text, width, lines)
    rows.forEach((row, i) => this.ctx.fillText(row, align === 'right' ? x + width : x, top + size + i * size * 1.35))
    return rows.length * size * 1.35
  }

  /** Text at the cursor, which moves below it. Long texts run on to the next page. */
  text(text: string, style: TextStyle = {}) {
    const size = this.style(style)
    for (const row of this.wrap(text, this.width, style.lines ?? 99)) {
      this.need(size * 1.35)
      this.y += this.put(row, this.y, { ...style, width: W })
    }
  }

  rule() {
    this.ctx.strokeStyle = this.colors.line
    this.ctx.lineWidth = 0.7
    this.ctx.beginPath()
    this.ctx.moveTo(M, this.y)
    this.ctx.lineTo(W - M, this.y)
    this.ctx.stroke()
  }

  dot(x: number, y: number, color: PrintColor) {
    this.ctx.fillStyle = this.colors[color]
    this.ctx.beginPath()
    this.ctx.arc(x, y, 3.5, 0, Math.PI * 2)
    this.ctx.fill()
  }

  /** The finished file. `data` is kept inside it and read back by readPdfData(). */
  async save(data?: unknown): Promise<Uint8Array<ArrayBuffer>> {
    const images: Uint8Array[] = []
    for (const [i, c] of this.pages.entries()) {
      this.ctx = c.getContext('2d')!
      this.put(this.footer, H - M, { size: 8, color: 'muted' })
      this.put(`${i + 1} / ${this.pages.length}`, H - M, { size: 8, color: 'muted', align: 'right' })
      const blob = await new Promise<Blob | null>((done) => c.toBlob(done, 'image/jpeg', 0.92))
      if (!blob) throw new Error('canvas')
      images.push(new Uint8Array(await blob.arrayBuffer()))
    }
    return buildPdf(images, { w: this.pages[0].width, h: this.pages[0].height }, data)
  }
}

export function buildPdf(images: Uint8Array[], px: { w: number; h: number }, data?: unknown): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder()
  const parts: Uint8Array[] = []
  const at: number[] = []
  let size = 0
  const add = (x: string | Uint8Array) => {
    const b = typeof x === 'string' ? enc.encode(x) : x
    parts.push(b)
    size += b.length
  }
  const object = (n: number, body: string, stream?: Uint8Array) => {
    at[n] = size
    add(`${n} 0 obj\n${body}\n`)
    if (stream) {
      add('stream\n')
      add(stream)
      add('\nendstream\n')
    }
    add('endobj\n')
  }
  add('%PDF-1.4\n')
  // Base64 on one comment line: viewers skip it, readPdfData() finds it.
  if (data !== undefined) add(`${DATA_MARK}${toBase64(enc.encode(JSON.stringify(data)))}\n`)
  const kids = images.map((_, i) => 3 + i * 3)
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${images.length} >>`)
  images.forEach((img, i) => {
    const n = kids[i]
    const draw = enc.encode(`q ${W} 0 0 ${H} 0 0 cm /P Do Q`)
    object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /P ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`)
    object(n + 1, `<< /Length ${draw.length} >>`, draw)
    const kind = `/Type /XObject /Subtype /Image /Width ${px.w} /Height ${px.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`
    object(n + 2, `<< ${kind} /Length ${img.length} >>`, img)
  })
  const xref = size
  const rows = at.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`)
  add(`xref\n0 ${at.length}\n0000000000 65535 f \n${rows.join('')}trailer\n<< /Size ${at.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  const out = new Uint8Array(size)
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.length
  }
  return out
}

export function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

/** The app data inside one of our PDFs. Throws when there is none. */
export function readPdfData(bytes: Uint8Array): unknown {
  const text = new TextDecoder('latin1').decode(bytes)
  const start = text.indexOf(DATA_MARK)
  if (start < 0) throw new Error('no data')
  const line = text.slice(start + DATA_MARK.length, text.indexOf('\n', start))
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(line), (c) => c.charCodeAt(0))))
}
