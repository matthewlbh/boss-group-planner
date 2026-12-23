import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { classesClash, commitmentClash, examsClash, sectionClashes } from '../../src/core/clash'
import { applyChange, diagnose, explainSections } from '../../src/core/explain'
import { bidGroups, fitsCommitments } from '../../src/core/problem'
import { daysCost, defaultPreferences, gapMinutes, gapsCost, type Preferences, sectionCost } from '../../src/core/ranking'
import { fallbacks, rankOptions } from '../../src/core/solver'
import { solve } from '../../src/core/solve'
import type { Day, Workspace } from '../../src/core/types'
import { busy, cls, course, exam, parsedCourse, person, section } from './helpers'

const cs102 = parsedCourse(readFileSync('src/fixtures/cs102.txt', 'utf8'))
const noPrefs: Preferences = { fewestDays: false, avoidEarly: false, avoidLate: false, fewestGaps: false, moreSeats: false }
const picked = (ws: Workspace, prefs = defaultPreferences) => rankOptions(ws, prefs).options.map((o) => o.picks)
const why = (ws: Workspace, id: string, code: string) =>
  explainSections(ws).find((v) => v.groupId === id && v.code === code)!

describe('clash rules', () => {
  it('back-to-back classes do not clash', () => {
    expect(classesClash(cls('Mon 12:00-15:15'), cls('Mon 15:15-18:30'))).toBe(false)
    expect(classesClash(cls('Mon 12:00-15:15'), cls('Mon 15:14-18:30'))).toBe(true)
    expect(classesClash(cls('Mon 12:00-15:15'), cls('Tue 12:00-15:15'))).toBe(false)
  })

  it('classes only clash when their date ranges overlap', () => {
    const [first, second] = parsedCourse(readFileSync('tests/fixtures/date-ranges.txt', 'utf8')).sections
    expect(sectionClashes(first, second)).toEqual([])
    expect(classesClash(cls('Mon 12:00-13:00', '2027-01-11', '2027-03-01'), cls('Mon 12:00-13:00', '2027-03-01', '2027-04-18'))).toBe(true)
  })

  it('exams clash on date and time, and are reported apart from classes', () => {
    expect(examsClash(exam('2027-04-26 13:00-15:00'), exam('2027-04-26 14:00-16:00'))).toBe(true)
    expect(examsClash(exam('2027-04-26 13:00-15:00'), exam('2027-04-26 15:00-17:00'))).toBe(false)
    expect(examsClash(exam('2027-04-26 13:00-15:00'), exam('2027-05-03 13:00-15:00'))).toBe(false)
    const a = section('G1', [cls('Mon 12:00-15:15')], [exam('2027-04-26 13:00-15:00')])
    const b = section('G1', [cls('Mon 14:00-17:15')], [exam('2027-04-26 13:00-15:00')])
    expect(sectionClashes(a, b).map((c) => c.kind)).toEqual(['class', 'exam'])
  })

  it('commitments repeat every week whatever the date range', () => {
    expect(commitmentClash(cls('Tue 12:00-15:15', '2027-03-01', '2027-03-08'), busy('Tue 15:00-16:00'))).toBe(true)
    expect(commitmentClash(cls('Tue 12:00-15:15'), busy('Tue 15:15-16:00'))).toBe(false)
  })
})

describe('rankOptions', () => {
  it('keeps full sections and finds what fits everyone', () => {
    const ws = { courses: [cs102], people: [person('Alex', ['CS102'], [busy('Tue 12:00-14:00')]), person('Sam', ['CS102'])] }
    const { options, total } = rankOptions(ws, defaultPreferences)
    expect(total).toBe(3)
    expect(options.map((o) => o.picks['CS102#1']).toSorted()).toEqual(['G1', 'G2', 'G4'])
  })

  it('puts a bid group in one section, and lets split groups differ', () => {
    const people = [person('Alex', { CS102: 1 }, [busy('Mon 08:00-22:00')]), person('Sam', { CS102: 1 }, [busy('Tue 08:00-22:00')])]
    expect(picked({ courses: [cs102], people })).toEqual([])
    people[1].wishes.CS102 = 2
    const ws = { courses: [cs102], people }
    expect(bidGroups(ws).map((g) => g.id)).toEqual(['CS102#1', 'CS102#2'])
    expect(rankOptions(ws, defaultPreferences).total).toBe(4)
    expect(picked(ws).every((p) => ['G3', 'G4'].includes(p['CS102#1']) && ['G1', 'G2'].includes(p['CS102#2']))).toBe(true)
  })

  it('rejects exam clashes between courses', () => {
    const other = course('IS999', [
      section('G1', [cls('Fri 12:00-15:15')], [exam('2027-04-26 14:00-16:00')]),
      section('G2', [cls('Fri 15:30-18:45')], [exam('2027-04-27 14:00-16:00')]),
    ])
    const ws = { courses: [cs102, other], people: [person('Alex', ['CS102', 'IS999'])] }
    expect(new Set(picked(ws).map((p) => p['IS999#1']))).toEqual(new Set(['G2']))
  })

  it('follows each preference when it is the only one on', () => {
    const base = course('AA100', [section('G1', [cls('Mon 12:00-13:00')])])
    const other = course('BB100', [
      section('G1', [cls('Mon 08:00-10:00')], [], 1),
      section('G2', [cls('Tue 12:00-14:00')], [], 50),
      section('G3', [cls('Mon 18:00-20:00')], [], 5),
      section('G4', [cls('Mon 13:00-15:00')], [], 0),
    ])
    const ws = { courses: [base, other], people: [person('Alex', ['AA100', 'BB100'])] }
    const order = (on: Partial<Preferences>) => picked(ws, { ...noPrefs, ...on }).map((p) => p['BB100#1'])
    expect(order({ fewestDays: true }).at(-1)).toBe('G2')
    expect(order({ avoidEarly: true }).at(-1)).toBe('G1')
    expect(order({ avoidLate: true }).at(-1)).toBe('G3')
    expect(order({ fewestGaps: true })).toEqual(expect.arrayContaining(['G2', 'G4', 'G1', 'G3']))
    expect(order({ fewestGaps: true }).at(-1)).toBe('G3')
    expect(order({ moreSeats: true })).toEqual(['G2', 'G3', 'G1', 'G4'])
  })

  it('measures gaps between classes on the same day only', () => {
    expect(gapMinutes([cls('Mon 15:30-18:45'), cls('Mon 08:15-11:30'), cls('Tue 12:00-15:15')])).toBe(240)
  })

  it('returns nothing when nobody wants a course', () => {
    expect(rankOptions({ courses: [cs102], people: [person('Alex', [])] }, defaultPreferences)).toEqual({ options: [], total: 0, exact: true })
  })

  it('agrees with brute force on random small problems', () => {
    let seed = 7
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    let solvable = 0
    for (let round = 0; round < 150; round++) {
      const courses = Array.from({ length: 2 + random(3) }, (_, c) =>
        course(`CC${100 + c}`, Array.from({ length: 1 + random(4) }, (_, s) => {
          const start = 480 + random(8) * 90
          return section(`G${s + 1}`, [{ ...cls('Mon 08:00-09:00'), day: random(3) as Day, start, end: start + 195 }], [exam(`2027-04-2${random(4)} 13:00-15:00`)], random(6))
        })))
      const people = Array.from({ length: 1 + random(3) }, (_, i) =>
        person(`P${i}`, Object.fromEntries(courses.filter(() => random(3)).map((c) => [c.code, 1 + random(2)])),
          random(2) ? [{ day: random(3) as Day, start: 600, end: 700, label: 'Work' }] : []))
      const ws = { courses, people }
      const groups = bidGroups(ws)
      if (!groups.length) continue

      let all: number[][] = [[]]
      for (const g of groups) all = all.flatMap((a) => g.course.sections.map((_, i) => [...a, i]))
      const costs = all.flatMap((choice) => {
        const at = (i: number) => groups[i].course.sections[choice[i]]
        const ok = groups.every((g, i) => fitsCommitments(at(i), g.members) &&
          groups.every((h, j) => j <= i || !g.members.some((m) => h.members.includes(m)) || !sectionClashes(at(i), at(j)).length))
        if (!ok) return []
        const weeks = people.map((p) => groups.flatMap((g, i) => (g.members.includes(p) ? at(i).classes : [])))
        return [groups.reduce((n, g, i) => n + sectionCost(at(i), g, defaultPreferences), 0) +
          weeks.reduce((n, w) => n + daysCost(w, defaultPreferences) + gapsCost(w, defaultPreferences), 0)]
      }).sort((a, b) => a - b)

      const { options, total } = rankOptions(ws, defaultPreferences, 10)
      expect(total).toBe(costs.length)
      expect(options.map((o) => o.cost.toFixed(6))).toEqual(costs.slice(0, 10).map((c) => c.toFixed(6)))
      if (total) solvable++
      const verdicts = explainSections(ws)
      expect(verdicts.every((v) => v.options > 0 !== v.reasons.length > 0)).toBe(true)
      const diagnosis = diagnose(ws)
      expect(diagnosis === null).toBe(total > 0)
      for (const s of diagnosis?.suggestions ?? []) {
        expect(rankOptions(s.changes.reduce(applyChange, ws as Workspace), defaultPreferences).total).toBe(s.options)
      }
    }
    expect(solvable).toBeGreaterThan(30)
  })

  it('stays fast for 8 people, 10 courses and 6 sections each', () => {
    const slots = ['08:15-11:30', '12:00-15:15', '15:30-18:45', '19:00-22:15']
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
    const courses = Array.from({ length: 10 }, (_, c) => course(`CC${100 + c}`, Array.from({ length: 6 }, (_, s) =>
      section(`G${s + 1}`, [cls(`${days[(c * 2 + s) % 5]} ${slots[(c + s * 3) % 4]}`)], [exam(`2027-04-${20 + c} 13:00-15:00`)], (c * s) % 9))))
    const people = Array.from({ length: 8 }, (_, i) =>
      person(`P${i}`, Object.fromEntries(Array.from({ length: 5 }, (_, k) => [`CC${100 + ((i * 3 + k * 2) % 10)}`, 1 + (i % 2)])),
        [busy(`${days[i % 5]} 19:00-21:00`)]))
    const start = performance.now()
    const result = solve({ courses, people }, defaultPreferences)
    const took = performance.now() - start
    console.info(`Large case: ${Math.round(took)} ms, ${result.total} options, exact: ${result.exact}`)
    expect(result.options).toHaveLength(50)
    expect(took).toBeLessThan(4000)
  })
})

describe('why-not explanations', () => {
  it('names the person, the commitment and the time', () => {
    const ws = { courses: [cs102], people: [person('Alex', ['CS102'], [busy('Tue 12:00-14:00')])] }
    expect(why(ws, 'CS102#1', 'G3')).toMatchObject({ options: 0, reasons: ["G3 clashes with Alex's Tuesday CCA (12:00 to 14:00)."] })
    expect(why(ws, 'CS102#1', 'G1')).toMatchObject({ options: 1, reasons: [] })
  })

  it('says when a section rules out another course, for class and exam clashes', () => {
    const other = course('IS999', [
      section('G1', [cls('Mon 13:00-14:00')], [exam('2027-04-28 13:00-15:00')]),
      section('G2', [cls('Fri 12:00-15:15')], [exam('2027-04-26 14:00-16:00')]),
    ])
    const ws = { courses: [cs102, other], people: [person('Sam', ['CS102', 'IS999'])] }
    expect(why(ws, 'CS102#1', 'G1').reasons).toEqual([
      'G1 leaves Sam with no IS999 section: G1 has class at the same time (Monday, 13:00 to 14:00) and G2 has its exam at the same time (26 Apr 2027, 14:00 to 16:00).',
    ])
  })

  it('says it once when every section clashes in the same way', () => {
    const other = course('IS999', [section('G1', [cls('Fri 12:00-15:15')], [exam('2027-04-26 13:00-15:00')])])
    const people = [person('Sam', { CS102: 1, IS999: 1 }), person('Alex', { CS102: 2, IS999: 1 })]
    expect(why({ courses: [cs102, other], people }, 'IS999#1', 'G1').reasons).toEqual([
      'G1 has its exam at the same time as every CS102 section (26 Apr 2027, 13:00 to 15:00), so Sam and Alex cannot take both.',
    ])
  })

  it('names the courses when the clash only shows up in combination', () => {
    const a = course('AA100', [section('G1', [cls('Mon 09:00-10:00'), cls('Tue 09:00-10:00')]), section('G2', [cls('Fri 09:00-10:00')])])
    const b = course('BB100', [section('G1', [cls('Mon 09:00-10:00')]), section('G2', [cls('Wed 09:00-10:00')])])
    const c = course('CC100', [section('G1', [cls('Tue 09:00-10:00')]), section('G2', [cls('Wed 09:00-10:00')])])
    const ws = { courses: [a, b, c], people: [person('Jo', ['AA100', 'BB100', 'CC100'])] }
    expect(why(ws, 'AA100#1', 'G1').reasons).toEqual(['G1 is fine by itself, but then BB100 and CC100 cannot both fit for Jo.'])
  })
})

describe('no-solution diagnosis', () => {
  it('blames busy times and suggests freeing, splitting or dropping', () => {
    const ws = {
      courses: [cs102],
      people: [person('Alex', ['CS102'], [busy('Mon 12:00-18:00', 'Work')]), person('Sam', ['CS102'], [busy('Tue 12:00-18:00')])],
    }
    const d = diagnose(ws)!
    expect(d.problem).toBe("Every CS102 section clashes with Alex's and Sam's busy times.")
    expect(d.suggestions.map((s) => s.text)).toEqual(expect.arrayContaining([
      'Letting Alex and Sam take different CS102 sections makes 4 options work.',
      "Moving Alex's Monday Work (12:00 to 18:00) makes 2 options work.",
      'Dropping CS102 for Sam makes 2 options work.',
    ]))
    expect(d.suggestions[0].changes[0].kind).toBe('split')
  })

  it('names the courses and people when two courses cannot fit', () => {
    const clash = course('CS204', [section('G1', [cls('Fri 12:00-15:15')], [exam('2027-04-26 13:00-15:00')])])
    const ws = { courses: [cs102, clash], people: [person('Sam', ['CS102', 'CS204']), person('Alex', ['CS102'])] }
    const d = diagnose(ws)!
    expect(d.problem).toContain('CS102 and CS204 cannot both fit for Sam')
    expect(d.suggestions.map((s) => s.text)).toContain('Dropping CS204 for Sam makes 4 options work.')
  })

  it('finds a pair of changes when one is not enough', () => {
    const only = course('AA100', [section('G1', [cls('Mon 09:00-12:00')])])
    const ws = { courses: [only, course('BB100', [section('G1', [cls('Tue 09:00-12:00')])])],
      people: [person('Jo', ['AA100', 'BB100'], [busy('Mon 09:00-10:00'), busy('Tue 09:00-10:00')])] }
    const [first] = diagnose(ws)!.suggestions
    expect(first.changes).toHaveLength(2)
  })

  it('is silent when options exist', () => {
    expect(diagnose({ courses: [cs102], people: [person('Alex', ['CS102'])] })).toBeNull()
  })
})

describe('fallbacks', () => {
  it('lists sections that work with everything else held fixed', () => {
    const other = course('IS999', [section('G1', [cls('Mon 15:30-18:45')]), section('G2', [cls('Tue 12:00-15:15')])])
    const ws = { courses: [cs102, other], people: [person('Alex', ['CS102', 'IS999'], [busy('Tue 16:00-17:00')]), person('Sam', ['CS102'])] }
    const result = fallbacks(ws, { 'CS102#1': 'G1', 'IS999#1': 'G1' })
    // G2 meets IS999 G1 and G4 meets Alex's commitment, so only G3 is left.
    expect(result['CS102#1'].map((s) => s.code)).toEqual(['G3'])
    expect(result['IS999#1'].map((s) => s.code)).toEqual(['G2'])
  })
})
