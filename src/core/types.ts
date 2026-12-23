/** Monday is 0, Sunday is 6. */
export type Day = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** A half-open stretch of a day, in minutes since midnight. */
export interface TimeRange {
  start: number
  end: number
}

/** A class or an exam. Dates are ISO strings (YYYY-MM-DD), so they compare as text. */
export interface Meeting extends TimeRange {
  day: Day
  from: string
  to: string
  room: string
  instructor: string
}

export interface Section {
  code: string
  /** Null when the seat count is unknown, for example after manual entry. */
  seats: number | null
  classes: Meeting[]
  exams: Meeting[]
}

export interface Course {
  code: string
  title: string
  sections: Section[]
  /** When this was pasted (ISO date-time), because seat counts go out of date. */
  pastedAt: string
  /** Index into the course colour tokens. */
  colour: number
}

export interface Commitment extends TimeRange {
  day: Day
  label: string
}

export interface Person {
  id: string
  name: string
  colour: number
  commitments: Commitment[]
  /**
   * Course code -> bid group number. People with the same number for a course
   * must share a section. Everyone starts in group 1.
   */
  wishes: Record<string, number>
  updatedAt: string
}

export interface Workspace {
  courses: Course[]
  people: Person[]
}

export const COURSE_COLOURS = 10
export const PERSON_COLOURS = 8
