import type { Day, TimeRange } from './types'

export const DAYS: Day[] = [0, 1, 2, 3, 4, 5, 6]
export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

const pad = (n: number) => String(n).padStart(2, '0')

export const overlaps = (a: TimeRange, b: TimeRange) => a.start < b.end && b.start < a.end

export function parseTime(text: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim())
  if (!m) return null
  const [h, min] = [Number(m[1]), Number(m[2])]
  return h < 24 && min < 60 ? h * 60 + min : null
}

export const formatTime = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
export const formatRange = (r: TimeRange) => `${formatTime(r.start)} to ${formatTime(r.end)}`

export function parseDay(text: string): Day | null {
  const i = DAY_SHORT.findIndex((d) => d.toLowerCase() === text.trim().slice(0, 3).toLowerCase())
  return i < 0 ? null : (i as Day)
}

/** `11-Jan-2027` -> `2027-01-11`, or null if there is no such date. */
export function parseDate(text: string): string | null {
  const m = /^(\d{1,2})-([a-z]{3})-(\d{4})$/i.exec(text.trim())
  if (!m) return null
  const [day, month, year] = [Number(m[1]), MONTHS.indexOf(m[2].toLowerCase()), Number(m[3])]
  const date = new Date(Date.UTC(year, month, day))
  return month >= 0 && date.getUTCMonth() === month && date.getUTCDate() === day
    ? `${year}-${pad(month + 1)}-${pad(day)}`
    : null
}

/** `2027-04-26` -> `26 Apr 2027` */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  const name = MONTHS[month - 1] ?? ''
  return `${day} ${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`
}

export function dayOfDate(iso: string): Day {
  return ((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7) as Day
}

export function formatMoment(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
  })
}

/** "Alex", "Alex and Sam", "Alex, Sam and Jo" */
export function joinNames(names: string[], word = 'and'): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} ${word} ${names.at(-1)}`
}

/** Like Map.groupBy, which phones from before 2024 do not have. */
export function groupBy<T, K>(items: T[], key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>()
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item])
  return groups
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
