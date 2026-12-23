import { parseDate, parseDay, parseTime } from './time'
import type { Course, Meeting, Section } from './types'

export type ParsedCourse = Pick<Course, 'code' | 'title' | 'sections'>

export interface UnreadLine {
  line: number
  text: string
  reason: string
}

export interface ParseResult {
  /** A course with an empty code had no heading; the UI asks the user for it. */
  courses: ParsedCourse[]
  unread: UnreadLine[]
}

/** CS102, ACCT001A, and the hyphenated core codes such as COR-IS1704. */
export const COURSE_CODE = /^[A-Z]{2,4}(?:-[A-Z]{2,4})?\d{3,4}[A-Z]?$/
const HEADING = /^([A-Z]{2,4}(?:-[A-Z]{2,4})?\d{3,4}[A-Z]?)\s+[-–—]\s+(\S.*)$/i
const SECTION = /^([A-Z]{1,3}\d{1,3})(?:\s+(?=.*(?:Course outline|Available)).*)?$/i
const SEATS = /Available:\s*(\d+)/i
const TABLE_HEADER = /^Type\s+Start Date\b/i
const STRAY = /^(?:(?:Submit|Course outline:?|Available:?)\s*)+$/i
const ROW = /^(CLASS|EXAM)\b/i
const ROW_FIELDS = /^(?:CLASS|EXAM)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)(.*)$/i

export const normaliseCode = (code: string) => code.toUpperCase().replace(/\s+/g, '')

/**
 * Reads text copied from the BOSS Course Search page. It goes line by line and
 * never throws: whatever it cannot read comes back in `unread` with a reason.
 */
export function parseBoss(text: string): ParseResult {
  const courses: ParsedCourse[] = []
  const unread: UnreadLine[] = []
  let course: ParsedCourse | null = null
  let section: Section | null = null

  text.replace(/\u00a0/g, ' ').split(/\r\n|\r|\n/).forEach((raw, i) => {
    const line = raw.trim()
    const skip = (reason: string) => unread.push({ line: i + 1, text: line, reason })
    if (!line || TABLE_HEADER.test(line)) return

    const heading = HEADING.exec(line)
    if (heading) {
      const code = normaliseCode(heading[1])
      course = courses.find((c) => c.code === code) ?? null
      if (!course) courses.push((course = { code, title: heading[2].replace(/\s+/g, ' '), sections: [] }))
      section = null
      return
    }

    if (ROW.test(line)) {
      if (!section) return void skip('This row comes before any section, so it is not clear where it belongs.')
      const meeting = readMeeting(raw)
      if (typeof meeting === 'string') return void skip(meeting)
      const list = /^EXAM/i.test(line) ? section.exams : section.classes
      // The same section can be copied twice in one paste.
      if (!list.some((m) => JSON.stringify(m) === JSON.stringify(meeting))) list.push(meeting)
      return
    }

    const seats = SEATS.exec(line)
    const start = SECTION.exec(line)
    if (start) {
      if (!course) courses.push((course = { code: '', title: '', sections: [] }))
      const code = start[1].toUpperCase()
      section = course.sections.find((s) => s.code === code) ?? null
      if (!section) course.sections.push((section = { code, seats: null, classes: [], exams: [] }))
      if (seats) section.seats = Number(seats[1])
      return
    }

    // Some browsers put the seat count on a line of its own.
    if (seats && section && line.replace(SEATS, '').trim() === '') {
      section.seats = Number(seats[1])
      return
    }
    if (!STRAY.test(line)) skip('This does not look like a course, a section, a class or an exam.')
  })

  return { courses, unread }
}

/** Returns the meeting, or a plain-language reason why the row could not be read. */
function readMeeting(raw: string): Meeting | string {
  const fields = ROW_FIELDS.exec(raw.trimStart())
  if (!fields) return 'Some columns are missing from this row.'
  const [, fromText, toText, dayText, startText, endText, rest] = fields
  const [from, to] = [parseDate(fromText), parseDate(toText)]
  const day = parseDay(dayText)
  const [start, end] = [parseTime(startText), parseTime(endText)]
  if (!from || !to) return 'The dates should look like 11-Jan-2027.'
  if (day === null) return `"${dayText}" is not a day of the week.`
  if (start === null || end === null) return 'The times should look like 12:00.'
  if (end <= start) return 'The end time is not after the start time.'
  if (to < from) return 'The end date is before the start date.'

  // Room and instructor may be empty. Tabs keep the empty column; runs of spaces cannot.
  const [room = '', instructor = ''] = rest.includes('\t')
    ? rest.split('\t').slice(1).map((s) => s.trim())
    : rest.trim().split(/ {2,}/)
  return { day, start, end, from, to, room, instructor }
}
