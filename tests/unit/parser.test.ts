import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseBoss } from '../../src/core/parser'

const read = (path: string) => readFileSync(path, 'utf8')
const cs102 = read('src/fixtures/cs102.txt')
const fixture = (name: string) => parseBoss(read(`tests/fixtures/${name}.txt`))

describe('parseBoss', () => {
  it('reads the CS102 sample in full', () => {
    const { courses, unread } = parseBoss(cs102)
    expect(unread).toEqual([])
    expect(courses).toHaveLength(1)
    const [course] = courses
    expect([course.code, course.title]).toEqual(['CS102', 'Programming Fundamentals II'])
    expect(course.sections.map((s) => [s.code, s.seats])).toEqual([['G1', 0], ['G2', 1], ['G3', 2], ['G4', 0]])
    expect(course.sections.map((s) => s.classes.map((c) => [c.day, c.start, c.end]))).toEqual([
      [[0, 720, 915]], [[0, 930, 1125]], [[1, 720, 915]], [[1, 930, 1125]],
    ])
    expect(course.sections[0].classes[0]).toEqual({
      day: 0, start: 720, end: 915, from: '2027-01-11', to: '2027-04-18',
      room: 'SCIS1 Seminar Room 2-1', instructor: 'EXAMPLE INSTRUCTOR',
    })
    for (const s of course.sections) {
      expect(s.exams).toEqual([
        { day: 0, start: 780, end: 900, from: '2027-04-26', to: '2027-04-26', room: '', instructor: '' },
      ])
    }
  })

  it('reads several courses from one paste', () => {
    const { courses, unread } = fixture('multiple-courses')
    expect(unread).toEqual([])
    expect(courses.map((c) => [c.code, c.title, c.sections.map((s) => s.code)])).toEqual([
      ['CS102', 'Programming Fundamentals II', ['G1']],
      ['COR-DEMO1704', 'Made-up Core Course – Part A', ['G1']],
      ['DEM205A', 'Third Course', ['G11']],
    ])
  })

  it('keeps every class row when a section meets twice a week', () => {
    const [course] = fixture('two-class-days').courses
    expect(course.sections[0].classes.map((c) => [c.day, c.room])).toEqual([[0, 'Example Room 1'], [3, 'Example Room 2']])
  })

  it('keeps different date ranges and exam slots per section', () => {
    expect(fixture('date-ranges').courses[0].sections.map((s) => s.classes[0].to)).toEqual(['2027-02-21', '2027-04-18'])
    expect(fixture('exam-slots').courses[0].sections.map((s) => [s.exams[0].from, s.exams[0].start])).toEqual([
      ['2027-04-26', 780], ['2027-04-26', 900], ['2027-04-29', 780],
    ])
  })

  it('gives the same result for spaces as for tabs', () => {
    expect(fixture('space-separated')).toEqual(parseBoss(cs102))
  })

  it('copes with Windows line endings and non-breaking spaces', () => {
    expect(parseBoss(cs102.replace(/\n/g, '\r\n').replace(/ /g, '\u00a0'))).toEqual(parseBoss(cs102))
  })

  it('reports every line it cannot read, with a reason', () => {
    const { courses, unread } = fixture('malformed')
    expect(courses[0].sections[0].classes).toHaveLength(1)
    expect(unread.map((u) => [u.line, u.reason])).toEqual([
      [1, expect.stringContaining('before any section')],
      [6, '"Funday" is not a day of the week.'],
      [7, expect.stringContaining('dates')],
      [8, expect.stringContaining('times')],
      [9, expect.stringContaining('end time')],
      [10, expect.stringContaining('end date')],
      [11, expect.stringContaining('missing')],
      [12, expect.stringContaining('does not look like')],
    ])
  })

  it('returns a course with no code when the heading was not copied', () => {
    const { courses, unread } = parseBoss(cs102.split('\n').slice(2).join('\n'))
    expect(unread).toEqual([])
    expect([courses[0].code, courses[0].sections.length]).toEqual(['', 4])
  })

  it('does not double up when the same course is copied twice', () => {
    expect(parseBoss(`${cs102}\n${cs102}`)).toEqual(parseBoss(cs102))
  })

  it('keeps an instructor when only the room is empty', () => {
    const { courses } = parseBoss('CS102 - X\nG1\tCourse outline:\nCLASS\t11-Jan-2027\t18-Apr-2027\tMon\t12:00\t15:15\t\tSOMEONE')
    expect(courses[0].sections[0]).toMatchObject({ seats: null, classes: [{ room: '', instructor: 'SOMEONE' }] })
  })

  it('returns nothing for empty or unrelated text', () => {
    expect(parseBoss(' \t\n\n')).toEqual({ courses: [], unread: [] })
    expect(parseBoss('hello there').unread).toHaveLength(1)
  })
})
