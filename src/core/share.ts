import { strFromU8, strToU8, unzlibSync, zlibSync } from 'fflate'
import { normaliseCode } from './parser'
import type { Commitment, Course, Day, Meeting, Person, Section, Workspace } from './types'
import { COURSE_COLOURS, PERSON_COLOURS } from './types'

const PREFIX = 'BOSS1-'
/** Far above any real group, and low enough that a broken file cannot freeze the page. */
const MAX_TEXT = 500_000
const MAX_JSON = 5_000_000

/** An import problem worded for the person who pasted the code. */
export class ShareError extends Error {}

const toBase64Url = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromBase64Url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

/** Workspace -> JSON -> zlib (which adds a checksum) -> base64url. */
export const encodeWorkspace = (workspace: Workspace) =>
  PREFIX + toBase64Url(zlibSync(strToU8(JSON.stringify(workspace)), { level: 9 }))

export const toFile = (workspace: Workspace) => JSON.stringify({ app: 'boss-group-planner', version: 1, ...workspace }, null, 2)

/** Accepts a code, a code inside a longer message, or the contents of an exported file. */
export function decodeWorkspace(text: string): Workspace {
  const trimmed = text.trim()
  if (!trimmed) throw new ShareError('Paste a code or choose a file first.')
  if (trimmed.length > MAX_TEXT) throw new ShareError('That is much bigger than a group plan should be, so it was not opened.')
  if (trimmed.startsWith('{')) return readWorkspace(parseJson(trimmed))

  if (!trimmed.includes(PREFIX)) {
    throw new ShareError(`That is not a group plan code. Codes start with ${PREFIX}`)
  }
  // Chat apps sometimes break long codes over several lines, so try again without spaces.
  for (const candidate of [trimmed, trimmed.replace(/\s+/g, '')]) {
    const code = new RegExp(`${PREFIX}([\\w-]+)`).exec(candidate)?.[1]
    if (!code) continue
    try {
      const bytes = unzlibSync(fromBase64Url(code), { out: new Uint8Array(MAX_JSON) })
      return readWorkspace(parseJson(strFromU8(bytes)))
    } catch (error) {
      if (error instanceof ShareError) throw error
    }
  }
  throw new ShareError('The code is damaged or cut off. Ask your friend to use the copy button and send it again.')
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new ShareError('That file is not a group plan. Choose a file saved from this app.')
  }
}

// Reading untrusted data ------------------------------------------------------
// Imported text can come from anyone, so every field is checked and rebuilt.

const bad = () => new ShareError('That is a group plan, but part of it is missing or damaged.')
const record = (x: unknown): Record<string, unknown> => {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) throw bad()
  return x as Record<string, unknown>
}
const list = <T>(x: unknown, read: (item: unknown) => T, max = 500): T[] => {
  if (!Array.isArray(x) || x.length > max) throw bad()
  return x.map(read)
}
const text = (x: unknown, max = 200) => {
  if (typeof x !== 'string') throw bad()
  return x.slice(0, max)
}
const whole = (x: unknown, min: number, max: number) => {
  if (typeof x !== 'number' || !Number.isInteger(x) || x < min || x > max) throw bad()
  return x
}
const matching = (x: unknown, pattern: RegExp) => {
  if (typeof x !== 'string' || !pattern.test(x)) throw bad()
  return x
}
const date = (x: unknown) => matching(x, /^\d{4}-\d{2}-\d{2}$/)
const moment = (x: unknown) => {
  const value = matching(x, /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/)
  if (Number.isNaN(Date.parse(value))) throw bad()
  return value
}
const range = (o: Record<string, unknown>) => {
  const [start, end] = [whole(o.start, 0, 1440), whole(o.end, 0, 1440)]
  if (end <= start) throw bad()
  return { day: whole(o.day, 0, 6) as Day, start, end }
}

const readMeeting = (x: unknown): Meeting => {
  const o = record(x)
  return { ...range(o), from: date(o.from), to: date(o.to), room: text(o.room), instructor: text(o.instructor) }
}
const readSection = (x: unknown): Section => {
  const o = record(x)
  return {
    code: text(o.code, 12),
    seats: o.seats === null ? null : whole(o.seats, 0, 100_000),
    classes: list(o.classes, readMeeting, 50),
    exams: list(o.exams, readMeeting, 50),
  }
}
const readCourse = (x: unknown): Course => {
  const o = record(x)
  return {
    code: normaliseCode(text(o.code, 20)), title: text(o.title), sections: list(o.sections, readSection),
    pastedAt: moment(o.pastedAt), colour: whole(o.colour, 0, COURSE_COLOURS - 1),
  }
}
const readCommitment = (x: unknown): Commitment => {
  const o = record(x)
  return { ...range(o), label: text(o.label, 40) }
}
const readPerson = (x: unknown): Person => {
  const o = record(x)
  const name = text(o.name, 40).trim()
  if (!name) throw bad()
  return {
    id: text(o.id, 40), name, colour: whole(o.colour, 0, PERSON_COLOURS - 1),
    commitments: list(o.commitments, readCommitment),
    wishes: Object.fromEntries(Object.entries(record(o.wishes)).map(([code, n]) => [normaliseCode(code), whole(n, 1, 1000)])),
    updatedAt: moment(o.updatedAt),
  }
}

export function readWorkspace(x: unknown): Workspace {
  const o = record(x)
  return { courses: list(o.courses, readCourse, 200), people: list(o.people, readPerson, 100) }
}
