import type { BidGroup } from './problem'
import { groupBy } from './time'
import type { Meeting, Section } from './types'

export interface Preferences {
  fewestDays: boolean
  avoidEarly: boolean
  avoidLate: boolean
  fewestGaps: boolean
  moreSeats: boolean
}

export const defaultPreferences: Preferences = {
  fewestDays: true, avoidEarly: true, avoidLate: true, fewestGaps: true, moreSeats: true,
}

export const EARLY = 10 * 60
export const LATE = 18 * 60

/**
 * Lower is better. The numbers are "annoyance points": an extra day on campus
 * costs as much as two hours before 10:00, three hours after 18:00 or six idle hours.
 */
const COST = { day: 6, earlyHour: 3, lateHour: 2, gapHour: 1, seats: 4 }

export const earlyMinutes = (m: Meeting) => Math.max(0, Math.min(m.end, EARLY) - m.start)
export const lateMinutes = (m: Meeting) => Math.max(0, m.end - Math.max(m.start, LATE))
const sum = <T>(xs: T[], f: (x: T) => number) => xs.reduce((n, x) => n + f(x), 0)

/** The part of the cost that depends on one group's section and nothing else. */
export function sectionCost(section: Section, { members }: BidGroup, prefs: Preferences): number {
  const early = prefs.avoidEarly ? (sum(section.classes, earlyMinutes) / 60) * COST.earlyHour : 0
  const late = prefs.avoidLate ? (sum(section.classes, lateMinutes) / 60) * COST.lateHour : 0
  // An unknown seat count is treated as "just enough", so it neither helps nor hurts much.
  const seatsEach = (section.seats ?? members.length) / members.length
  const seats = prefs.moreSeats ? COST.seats / (1 + seatsEach) : 0
  return (early + late + seats) * members.length
}

export const daysOf = (classes: Meeting[]) => new Set(classes.map((c) => c.day)).size

/** Idle minutes between a person's first and last class on each day. */
export function gapMinutes(classes: Meeting[]): number {
  let total = 0
  for (const day of groupBy(classes, (c) => c.day).values()) {
    day.sort((a, b) => a.start - b.start)
    let end = day[0].end
    for (const c of day) {
      total += Math.max(0, c.start - end)
      end = Math.max(end, c.end)
    }
  }
  return total
}

export const daysCost = (classes: Meeting[], prefs: Preferences) => (prefs.fewestDays ? daysOf(classes) * COST.day : 0)
export const gapsCost = (classes: Meeting[], prefs: Preferences) =>
  prefs.fewestGaps ? (gapMinutes(classes) / 60) * COST.gapHour : 0
