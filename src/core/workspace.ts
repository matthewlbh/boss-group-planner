import cs102 from '../fixtures/cs102.txt?raw'
import demo101 from '../fixtures/demo101.txt?raw'
import { parseBoss, type ParsedCourse } from './parser'
import { COURSE_COLOURS, type Course, type Person, PERSON_COLOURS, type Workspace } from './types'

export const emptyWorkspace = (): Workspace => ({ courses: [], people: [] })
export const newId = () => Math.random().toString(36).slice(2, 10)
export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The first colour nobody uses yet; once all are taken they repeat evenly. */
export function freeColour(used: number[], available: number): number {
  const counts = Array.from({ length: available }, (_, i) => used.filter((u) => u === i).length)
  return counts.indexOf(Math.min(...counts))
}

/** Saves pasted courses. A course that is already there is replaced and keeps its colour. */
export function saveCourses(workspace: Workspace, parsed: ParsedCourse[], pastedAt: string): Workspace {
  const courses = [...workspace.courses]
  for (const { code, title, sections } of parsed) {
    const at = courses.findIndex((c) => c.code === code)
    const colour = at < 0 ? freeColour(courses.map((c) => c.colour), COURSE_COLOURS) : courses[at].colour
    courses.splice(at < 0 ? courses.length : at, 1, { code, title, sections, pastedAt, colour })
  }
  return { ...workspace, courses }
}

export function removeCourse({ courses, people }: Workspace, code: string): Workspace {
  return {
    courses: courses.filter((c) => c.code !== code),
    people: people.map((p) => ({ ...p, wishes: Object.fromEntries(Object.entries(p.wishes).filter(([c]) => c !== code)) })),
  }
}

export function newPerson(people: Person[], name: string, now: string): Person {
  return { id: newId(), name: name.trim(), colour: freeColour(people.map((p) => p.colour), PERSON_COLOURS), commitments: [], wishes: {}, updatedAt: now }
}

export interface MergeReport {
  added: string[]
  updated: string[]
  unchanged: string[]
}

/**
 * Combines two workspaces without duplicates. Courses match by code, people by
 * id or by name, and the most recently changed copy wins.
 */
export function mergeWorkspaces(mine: Workspace, theirs: Workspace) {
  const courses: MergeReport = { added: [], updated: [], unchanged: [] }
  const people: MergeReport = { added: [], updated: [], unchanged: [] }
  const merged: Workspace = { courses: [...mine.courses], people: [...mine.people] }

  for (const course of theirs.courses) {
    const at = merged.courses.findIndex((c) => c.code === course.code)
    if (at < 0) {
      merged.courses.push({ ...course, colour: freeColour(merged.courses.map((c) => c.colour), COURSE_COLOURS) })
      courses.added.push(course.code)
    } else if (course.pastedAt > merged.courses[at].pastedAt) {
      merged.courses[at] = { ...course, colour: merged.courses[at].colour }
      courses.updated.push(course.code)
    } else courses.unchanged.push(course.code)
  }

  for (const person of theirs.people) {
    const byId = merged.people.findIndex((p) => p.id === person.id)
    const at = byId >= 0 ? byId : merged.people.findIndex((p) => sameName(p.name, person.name))
    if (at < 0) {
      merged.people.push({ ...person, colour: freeColour(merged.people.map((p) => p.colour), PERSON_COLOURS) })
      people.added.push(person.name)
      continue
    }
    const current = merged.people[at]
    const newer = person.updatedAt > current.updatedAt
    const winner = newer ? { ...person, id: current.id, colour: current.colour } : current
    merged.people[at] = { ...winner, wishes: keepSplits(winner.wishes, newer ? current.wishes : person.wishes) }
    people[newer ? 'updated' : 'unchanged'].push(person.name)
  }
  return { workspace: merged, courses, people }
}

/**
 * Who bids together is usually set by one organiser, not by the person. So a
 * split survives when that person later sends a newer copy that knows nothing of it.
 */
const keepSplits = (winner: Person['wishes'], other: Person['wishes']) =>
  Object.fromEntries(Object.entries(winner).map(([code, n]) => [code, n === 1 ? (other[code] ?? 1) : n]))

/** The CS102 sample, one clearly made-up elective, and two people. */
export function exampleWorkspace(now: string): Workspace {
  const parsed = [cs102, demo101].flatMap((text) => parseBoss(text).courses)
  const { courses } = saveCourses(emptyWorkspace(), parsed, now)
  const at = (h: number, m = 0) => h * 60 + m
  return {
    courses,
    people: [
      { id: 'example-alex', name: 'Alex', colour: 0, updatedAt: now, wishes: { CS102: 1, DEMO101: 1 },
        commitments: [{ day: 1, start: at(12), end: at(14), label: 'CCA' }, { day: 3, start: at(19), end: at(21), label: 'CCA' }] },
      { id: 'example-sam', name: 'Sam', colour: 1, updatedAt: now, wishes: { CS102: 1, DEMO101: 1 },
        commitments: [{ day: 4, start: at(9), end: at(17), label: 'Work' }] },
    ],
  }
}

export const sectionsWithNoClass = (course: Pick<Course, 'sections'>) => course.sections.filter((s) => !s.classes.length)
