import type { Commitment, Day, TimeRange } from './types'

const byTime = (a: Commitment, b: Commitment) => a.day - b.day || a.start - b.start

/** Cuts a stretch of time out of a day, trimming or splitting what is there. */
export function erase(list: Commitment[], day: Day, { start, end }: TimeRange): Commitment[] {
  return list.flatMap((c) =>
    c.day !== day || c.end <= start || c.start >= end
      ? [c]
      : [{ ...c, end: start }, { ...c, start: end }].filter((part) => part.end > part.start),
  )
}

/** Adds a stretch of time, replacing what it covers and joining neighbours with the same label. */
export function paint(list: Commitment[], added: Commitment): Commitment[] {
  return [...erase(list, added.day, added), added].sort(byTime).reduce<Commitment[]>((done, c) => {
    const last = done.at(-1)
    if (last && last.day === c.day && last.end === c.start && last.label === c.label) {
      return [...done.slice(0, -1), { ...last, end: c.end }]
    }
    return [...done, c]
  }, [])
}

/** Replaces the target days with a copy of one day. */
export function copyDay(list: Commitment[], from: Day, to: Day[]): Commitment[] {
  const targets = to.filter((d) => d !== from)
  const pattern = list.filter((c) => c.day === from)
  return [...list.filter((c) => !targets.includes(c.day)), ...targets.flatMap((day) => pattern.map((c) => ({ ...c, day })))].sort(byTime)
}
