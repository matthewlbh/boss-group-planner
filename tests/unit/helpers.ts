import { parseBoss } from '../../src/core/parser'
import { dayOfDate, parseDay, parseTime } from '../../src/core/time'
import type { Commitment, Course, Meeting, Person, Section } from '../../src/core/types'

const span = (text: string) => {
  const [start, end] = text.split('-').map((t) => parseTime(t)!)
  return { start, end }
}
const place = { room: '', instructor: '' }

/** cls('Mon 12:00-15:15') */
export function cls(text: string, from = '2027-01-11', to = '2027-04-18'): Meeting {
  const [day, times] = text.split(' ')
  return { day: parseDay(day)!, ...span(times), from, to, ...place }
}
/** exam('2027-04-26 13:00-15:00') */
export function exam(text: string): Meeting {
  const [date, times] = text.split(' ')
  return { day: dayOfDate(date), ...span(times), from: date, to: date, ...place }
}
export const section = (code: string, classes: Meeting[], exams: Meeting[] = [], seats: number | null = 20): Section =>
  ({ code, seats, classes, exams })
export const course = (code: string, sections: Section[]): Course =>
  ({ code, title: `${code} title`, sections, pastedAt: '2026-12-24T00:00:00.000Z', colour: 0 })
export const busy = (text: string, label = 'CCA'): Commitment => {
  const [day, times] = text.split(' ')
  return { day: parseDay(day)!, ...span(times), label }
}
export const person = (name: string, wishes: string[] | Record<string, number>, commitments: Commitment[] = []): Person => ({
  id: name.toLowerCase(), name, colour: 0, commitments, updatedAt: '2026-12-24T00:00:00.000Z',
  wishes: Array.isArray(wishes) ? Object.fromEntries(wishes.map((c) => [c, 1])) : wishes,
})
export const parsedCourse = (text: string): Course =>
  ({ ...parseBoss(text).courses[0], pastedAt: '2026-12-24T00:00:00.000Z', colour: 0 })
