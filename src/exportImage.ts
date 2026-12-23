import { bidGroups } from './core/problem'
import { classesText, examText } from './core/describe'
import { type Picks, sectionOf } from './core/solver'
import { DAY_SHORT, formatRange, formatTime, joinNames } from './core/time'
import type { Workspace } from './core/types'

const WIDTH = 1080
const PAD = 56
const FONT = "'Archivo Variable', sans-serif"

/** Reads the design tokens from the page, so the picture always matches the app. */
function tokens(className = '') {
  const probe = document.createElement('i')
  probe.className = className
  document.body.append(probe)
  const style = getComputedStyle(probe)
  const read = (name: string) => style.getPropertyValue(name).trim()
  const values = {
    ink: read('--ink'), soft: read('--ink-soft'), paper: read('--paper'), desk: read('--desk'), line: read('--line'),
    marker: read('--marker'), fill: read('--fill'), edge: read('--edge'), who: read('--who'),
  }
  probe.remove()
  return values
}

/** Draws an option as a PNG sized for a phone chat: what to bid for, then everyone's week. */
export async function optionAsImage(workspace: Workspace, picks: Picks, number: number): Promise<Blob> {
  await Promise.all(['500 28px', '700 28px', '800 56px'].map((f) => document.fonts.load(`${f} ${FONT}`)))
  const groups = bidGroups(workspace)
  const people = workspace.people.filter((p) => groups.some((g) => g.members.includes(p)))
  const base = tokens()

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const font = (weight: number, size: number) => (ctx.font = `${weight} ${size}px ${FONT}`)
  const wrap = (text: string, width: number) => {
    const lines = ['']
    for (const word of text.split(' ')) {
      const next = `${lines.at(-1)} ${word}`.trim()
      if (ctx.measureText(next).width > width && lines.at(-1)) lines.push(word)
      else lines[lines.length - 1] = next
    }
    return lines
  }
  /** Writes one line, shrinking it to fit. Only a very long name is ever cut, and then visibly. */
  const line = (text: string, x: number, y: number, width: number, weight: number, size: number) => {
    let [px, short] = [size, text]
    for (font(weight, px); px > 14 && ctx.measureText(short).width > width; px--) font(weight, px - 1)
    while (short.length > 1 && ctx.measureText(short).width > width) short = `${short.slice(0, -2)}…`
    ctx.fillText(short, x, y)
  }

  // Measure first, because setting the canvas height clears it.
  const TAG = 250
  const textWidth = WIDTH - 2 * PAD - TAG - 28
  const rows = groups.map((g) => {
    const section = sectionOf(g, picks)!
    font(700, 30)
    const names = wrap(joinNames(g.members.map((m) => m.name)), textWidth)
    font(500, 26)
    const details = [classesText(section), ...section.exams.map((e) => `Exam ${examText(e)}`)].flatMap((t) => wrap(t, textWidth))
    return { g, section, names, details, height: Math.max(104, names.length * 38 + details.length * 34 + 28) }
  })
  const classes = groups.flatMap((g) => sectionOf(g, picks)!.classes)
  const busy = people.flatMap((p) => p.commitments)
  const from = Math.floor(Math.min(540, ...classes.map((c) => c.start), ...busy.map((c) => c.start)) / 60)
  const to = Math.ceil(Math.max(1080, ...classes.map((c) => c.end), ...busy.map((c) => c.end)) / 60)
  const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => d < 5 || [...classes, ...busy].some((c) => c.day === d))
  const HOUR = 34
  const weekHeight = (to - from) * HOUR + 128
  const top = 190
  const listHeight = rows.reduce((n, r) => n + r.height + 14, 0)
  const height = top + listHeight + 30 + people.length * weekHeight + 70

  // Phones may refuse very large canvases, so a big group gets a smaller scale.
  const scale = Math.min(1, 8000 / height)
  canvas.width = Math.round(WIDTH * scale)
  canvas.height = Math.round(height * scale)
  ctx.scale(scale, scale)
  ctx.textBaseline = 'top'
  ctx.fillStyle = base.paper
  ctx.fillRect(0, 0, WIDTH, height)
  ctx.fillStyle = base.ink
  font(800, 60)
  ctx.fillText(`Option ${number}`, PAD, 56)
  font(500, 28)
  ctx.fillStyle = base.soft
  ctx.fillText('What to bid for', PAD, 130)

  let y = top
  for (const { g, section, names, details, height: h } of rows) {
    const colour = tokens(`course-${g.course.colour}`)
    ctx.fillStyle = colour.fill
    ctx.fillRect(PAD, y, TAG, h)
    ctx.fillStyle = colour.edge
    ctx.fillRect(PAD, y, 16, h)
    ctx.fillStyle = base.ink
    line(g.course.code, PAD + 34, y + 16, TAG - 44, 600, 28)
    font(800, 40)
    ctx.fillText(section.code, PAD + 34, y + 48)
    let at = y + 12
    const x = PAD + TAG + 28
    font(700, 30)
    for (const n of names) { ctx.fillText(n, x, at); at += 38 }
    font(500, 26)
    ctx.fillStyle = base.soft
    for (const d of details) { ctx.fillText(d, x, at); at += 34 }
    y += h + 14
  }

  y += 30
  for (const person of people) {
    ctx.fillStyle = tokens(`person-${person.colour}`).who
    ctx.fillRect(PAD, y + 4, 12, 34)
    ctx.fillStyle = base.ink
    font(700, 32)
    ctx.fillText(person.name, PAD + 28, y + 4)
    const left = PAD + 84
    const column = (WIDTH - PAD - left) / days.length
    const gridTop = y + 88
    font(700, 24)
    ctx.textAlign = 'center'
    days.forEach((d, i) => ctx.fillText(DAY_SHORT[d], left + (i + 0.5) * column, y + 54))
    ctx.textAlign = 'left'
    font(500, 20)
    for (let h = from; h <= to; h++) {
      ctx.fillStyle = base.line
      ctx.fillRect(left, gridTop + (h - from) * HOUR, WIDTH - PAD - left, 1)
      ctx.fillStyle = base.soft
      if ((h - from) % 2 === 0) ctx.fillText(formatTime(h * 60), PAD, gridTop + (h - from) * HOUR - 10)
    }
    const block = (day: number, start: number, end: number, fill: string, edge: string, title: string, detail: string) => {
      const [bx, by] = [left + days.indexOf(day) * column + 3, gridTop + (start / 60 - from) * HOUR + 2]
      const bh = ((end - start) / 60) * HOUR - 3
      ctx.fillStyle = fill
      ctx.fillRect(bx, by, column - 6, bh)
      ctx.fillStyle = edge
      ctx.fillRect(bx, by, 8, bh)
      ctx.fillStyle = base.ink
      if (bh > 24) line(title, bx + 16, by + 6, column - 28, 700, 22)
      if (bh > 56) line(detail, bx + 16, by + 32, column - 28, 500, 19)
    }
    for (const c of person.commitments) block(c.day, c.start, c.end, base.desk, base.line, c.label || 'Busy', formatRange(c))
    for (const g of groups.filter((x) => x.members.includes(person))) {
      const section = sectionOf(g, picks)!
      const { fill, edge } = tokens(`course-${g.course.colour}`)
      for (const c of section.classes) block(c.day, c.start, c.end, fill, edge, `${g.course.code} ${section.code}`, formatRange(c))
    }
    y += weekHeight
  }
  ctx.fillStyle = base.soft
  font(500, 22)
  ctx.fillText('Made with BOSS Group Planner. Check BOSS before you bid.', PAD, height - 56)

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The browser could not make the picture.'))), 'image/png'),
  )
}
