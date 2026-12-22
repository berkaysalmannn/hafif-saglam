import i18n from '../i18n'
import { countDone, loggedWeek, tonnage, type Workout } from '../store/logs'
import { SCHEMA_VERSION, plannedWeek, type Program } from '../store/programs'
import type { WeightUnit } from '../store/settings'
import { setsText } from '../workout/summary'
import { fileName, saveFile } from './backup'
import { EXERCISE_BY_ID, musclesOf } from './data'
import { exerciseName } from './exercises'
import { muscleLocal } from './muscles'
import { PdfDoc } from './pdf'
import { RIR_DEFAULT, rirText, stimulusLevel, type Stimulus } from './stimulus'
import { clock, weekdays } from './week'
import { weightText } from './weight'

const PDF = 'application/pdf'
const scores = (id: string) => EXERCISE_BY_ID[id]?.m
const fullDate = (ms: number) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(ms)

async function open(title: string, subtitle: string) {
  await document.fonts.ready
  const doc = new PdfDoc(i18n.t('app.name'))
  doc.text(title, { size: 24, weight: 700, lines: 2 })
  doc.text(subtitle, { color: 'muted' })
  doc.y += 14
  return doc
}

/** Two columns of muscles with their effective sets and days. */
function muscleTable(doc: PdfDoc, title: string, week: Record<string, Stimulus>) {
  const lang = i18n.language
  const list = Object.entries(week).sort((a, b) => b[1].sets - a[1].sets)
  if (!list.length) return
  const num = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 })
  const rows = Math.ceil(list.length / 2)
  const col = (doc.width - 24) / 2
  // Kept on one page.
  doc.need(26 + rows * 17)
  doc.text(title, { size: 14, weight: 700 })
  doc.y += 6
  for (let r = 0; r < rows; r++) {
    for (const c of [0, 1]) {
      const entry = list[r + c * rows]
      if (!entry) continue
      const [m, s] = entry
      const x = doc.left + c * (col + 24)
      doc.dot(x + 4, doc.y + 6.5, stimulusLevel(s))
      doc.put(muscleLocal(m, lang).replace(/\s*\(.*\)$/, ''), doc.y, { x: x + 14, width: col - 144, lines: 1 })
      const value = `${i18n.t('prog.setsValue', { value: num.format(s.sets) })}, ${i18n.t('prog.dayCount', { count: s.days })}`
      doc.put(value, doc.y, { x: x + col - 128, width: 128, align: 'right', color: 'muted', size: 9, lines: 1 })
    }
    doc.y += 17
  }
  doc.y += 8
}

/** The week as a printable PDF, which can also be imported again. */
export async function exportProgram(program: Program, name: string) {
  const { t, language: lang } = i18n
  const doc = await open(name, fullDate(Date.now()))
  const names = weekdays(lang, 'long')
  const right = doc.left + doc.width
  const cols = [
    { label: t('prog.sets'), x: right - 196, w: 70 },
    { label: 'RIR', x: right - 120, w: 40 },
    { label: t('prog.rest'), x: right - 74, w: 74 },
  ]
  program.days.forEach((d, i) => {
    if (d.rest || !d.items.length) return
    doc.need(90)
    doc.text(d.name && d.name !== names[i] ? `${names[i]}: ${d.name}` : names[i], { size: 14, weight: 700, lines: 2 })
    for (const c of cols) doc.put(c.label, doc.y, { size: 8, color: 'muted', x: c.x, width: c.w, align: 'right', lines: 1 })
    doc.y += 14
    for (const it of d.items) {
      const ex = EXERCISE_BY_ID[it.exId]
      if (!ex) continue
      const main = musclesOf(ex)
        .filter(([, s]) => s >= 7)
        .slice(0, 3)
      doc.need(it.note ? 72 : 34)
      doc.rule()
      const top = doc.y + 6
      const reps = it.repMin === it.repMax ? `${it.repMin}` : `${it.repMin}-${it.repMax}`
      const values = [t('prog.summary', { sets: it.sets, reps }), rirText(it.rir ?? RIR_DEFAULT), clock(it.restSec)]
      cols.forEach((c, k) => doc.put(values[k], top, { size: 11, weight: 600, x: c.x, width: c.w, align: 'right' }))
      const width = doc.width - 206
      doc.y = top + doc.put(exerciseName(ex), top, { size: 11, weight: 600, width, lines: 1 })
      doc.y += doc.put(main.map(([m]) => muscleLocal(m, lang)).join(', '), doc.y, { size: 8.5, color: 'muted', width, lines: 1 })
      if (it.note) doc.y += doc.put(it.note, doc.y, { size: 9, width, lines: 3 })
      doc.y += 5
    }
    doc.y += 14
  })
  muscleTable(doc, t('prog.volume'), plannedWeek(program, scores))
  doc.text(t('prog.rirNote'), { size: 8.5, color: 'muted' })
  const bytes = await doc.save({ app: 'kas-atlasi', version: SCHEMA_VERSION, programs: [program] })
  await saveFile(fileName(name, 'pdf'), bytes, PDF)
}

/** Every finished workout as a PDF, newest first. */
export async function exportHistory(history: Workout[], unit: WeightUnit) {
  const { t, language: lang } = i18n
  const doc = await open(t('log.history'), `${fullDate(history.at(-1)!.start)} – ${fullDate(history[0].start)}`)
  muscleTable(doc, `${t('prog.volume')}: ${t('prog.last7')}`, loggedWeek(history, scores))
  for (const w of history) {
    doc.need(64)
    doc.rule()
    doc.y += 8
    doc.text(w.name || t('log.defaultName'), { size: 13, weight: 700, lines: 2 })
    const kg = tonnage(w)
    const facts = [fullDate(w.start), t('log.setCount', { count: countDone(w) }), kg > 0 && t('log.total', { value: weightText(kg, unit, lang, 0) })]
    doc.text(facts.filter(Boolean).join(', '), { size: 9, color: 'muted' })
    doc.y += 4
    for (const it of w.items) {
      const ex = EXERCISE_BY_ID[it.exId]
      if (!ex) continue
      doc.need(32)
      doc.text(exerciseName(ex), { weight: 600 })
      doc.text(setsText(it.sets, unit, lang), { size: 9.5, color: 'muted' })
      doc.y += 3
    }
    doc.y += 8
  }
  await saveFile(fileName(`muscledex-${t('log.history')}`, 'pdf'), await doc.save(), PDF)
}
