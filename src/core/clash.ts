import { overlaps } from './time'
import type { Commitment, Meeting, Section } from './types'

const datesOverlap = (a: Meeting, b: Meeting) => a.from <= b.to && b.from <= a.to

/** Classes repeat weekly, so they need the same weekday, time and part of the term to clash. */
export const classesClash = (a: Meeting, b: Meeting) => a.day === b.day && overlaps(a, b) && datesOverlap(a, b)

/** Exams happen once, so the date matters and the weekday does not. */
export const examsClash = (a: Meeting, b: Meeting) => datesOverlap(a, b) && overlaps(a, b)

/** Commitments are assumed to happen every week of the term. */
export const commitmentClash = (meeting: Meeting, c: Commitment) => meeting.day === c.day && overlaps(meeting, c)

export type SectionClash = { kind: 'class' | 'exam'; a: Meeting; b: Meeting }

export function sectionClashes(a: Section, b: Section): SectionClash[] {
  const pairs = (kind: SectionClash['kind'], xs: Meeting[], ys: Meeting[], test: typeof classesClash) =>
    xs.flatMap((x) => ys.filter((y) => test(x, y)).map((y) => ({ kind, a: x, b: y })))
  return [...pairs('class', a.classes, b.classes, classesClash), ...pairs('exam', a.exams, b.exams, examsClash)]
}

const cache = new WeakMap<Section, WeakMap<Section, boolean>>()

/** Cached, because the solver asks about the same pairs many times. Sections are never mutated. */
export function sectionsClash(a: Section, b: Section): boolean {
  let row = cache.get(a)
  if (!row) cache.set(a, (row = new WeakMap()))
  let known = row.get(b)
  if (known === undefined) row.set(b, (known = sectionClashes(a, b).length > 0))
  return known
}
