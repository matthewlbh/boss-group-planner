import { describe, expect, it } from 'vitest'
import { copyDay, erase, paint } from '../../src/core/commitments'
import { highlights, optionAsText } from '../../src/core/describe'
import { defaultPreferences } from '../../src/core/ranking'
import { decodeWorkspace, encodeWorkspace, ShareError, toFile } from '../../src/core/share'
import { solve } from '../../src/core/solve'
import type { Workspace } from '../../src/core/types'
import { emptyWorkspace, exampleWorkspace, mergeWorkspaces, removeCourse, saveCourses } from '../../src/core/workspace'
import { busy } from './helpers'

const NOW = '2026-12-24T10:00:00.000Z'
const LATER = '2026-12-24T12:00:00.000Z'
const example = () => exampleWorkspace(NOW)

describe('commitments', () => {
  it('joins touching stretches with the same label', () => {
    expect(paint([busy('Mon 09:00-10:00')], busy('Mon 10:00-11:00'))).toEqual([busy('Mon 09:00-11:00')])
    expect(paint([busy('Mon 09:00-10:00')], busy('Mon 10:00-11:00', 'Work'))).toHaveLength(2)
  })
  it('replaces what it covers', () => {
    expect(paint([busy('Mon 09:00-12:00')], busy('Mon 10:00-11:00', 'Work'))).toEqual([
      busy('Mon 09:00-10:00'), busy('Mon 10:00-11:00', 'Work'), busy('Mon 11:00-12:00'),
    ])
  })
  it('erases by trimming and splitting', () => {
    expect(erase([busy('Mon 09:00-12:00'), busy('Tue 09:00-12:00')], 0, { start: 600, end: 660 })).toEqual([
      busy('Mon 09:00-10:00'), busy('Mon 11:00-12:00'), busy('Tue 09:00-12:00'),
    ])
  })
  it('copies one day over others', () => {
    expect(copyDay([busy('Mon 09:00-10:00'), busy('Wed 20:00-21:00')], 0, [0, 2, 4])).toEqual([
      busy('Mon 09:00-10:00'), busy('Wed 09:00-10:00'), busy('Fri 09:00-10:00'),
    ])
  })
})

describe('courses', () => {
  it('replaces a course that is pasted again and keeps its colour', () => {
    const ws = example()
    const again = saveCourses(ws, [{ code: 'DEMO101', title: 'New title', sections: [] }], LATER)
    expect(again.courses.map((c) => [c.code, c.colour, c.pastedAt])).toEqual([['CS102', 0, NOW], ['DEMO101', 1, LATER]])
  })
  it('removes a course from wishlists too', () => {
    expect(removeCourse(example(), 'CS102').people.map((p) => Object.keys(p.wishes))).toEqual([['DEMO101'], ['DEMO101']])
  })
})

describe('sharing', () => {
  it('survives a round trip as a code and as a file', () => {
    const code = encodeWorkspace(example())
    expect(code).toMatch(/^BOSS1-[\w-]+$/)
    expect(code.length).toBeLessThan(1200)
    expect(decodeWorkspace(code)).toEqual(example())
    expect(decodeWorkspace(toFile(example()))).toEqual(example())
  })
  it('finds the code inside a message, even when it is broken over lines', () => {
    const code = encodeWorkspace(example())
    expect(decodeWorkspace(`here you go: ${code} thanks!`)).toEqual(example())
    expect(decodeWorkspace(code.replace(/(.{60})/g, '$1\n'))).toEqual(example())
  })
  it('explains what is wrong with a bad import', () => {
    const code = encodeWorkspace(example())
    expect(() => decodeWorkspace('')).toThrow('Paste a code')
    expect(() => decodeWorkspace('hello')).toThrow('Codes start with')
    expect(() => decodeWorkspace(code.slice(0, -20))).toThrow('cut off')
    expect(() => decodeWorkspace('{"a": 1}')).toThrow('missing or damaged')
    expect(() => decodeWorkspace('{oops')).toThrow('not a group plan')
    const tampered = JSON.parse(toFile(example()))
    tampered.people[0].commitments[0].end = 0
    expect(() => decodeWorkspace(JSON.stringify(tampered))).toThrow(ShareError)
  })
})

describe('merging', () => {
  it('adds nothing when the same plan is imported twice', () => {
    const { workspace, courses, people } = mergeWorkspaces(example(), example())
    expect(workspace).toEqual(example())
    expect([courses.unchanged.length, people.unchanged.length]).toEqual([2, 2])
  })
  it('takes the newer copy of a person, matched by id or by name', () => {
    const theirs = example()
    theirs.people[0] = { ...theirs.people[0], updatedAt: LATER, commitments: [] }
    theirs.people[1] = { ...theirs.people[1], id: 'other-id', name: ' sam ', updatedAt: LATER, commitments: [] }
    theirs.people.push({ ...theirs.people[0], id: 'jo', name: 'Jo' })
    const { workspace, people } = mergeWorkspaces(example(), theirs)
    expect(workspace.people.map((p) => [p.id, p.commitments.length, p.colour])).toEqual([['example-alex', 0, 0], ['example-sam', 0, 1], ['jo', 0, 2]])
    expect(people).toMatchObject({ added: ['Jo'], updated: ['Alex', ' sam '] })
  })
  it('never lets an older copy overwrite newer work', () => {
    const mine = exampleWorkspace(LATER)
    mine.people[0].commitments = []
    expect(mergeWorkspaces(mine, example()).workspace).toEqual(mine)
  })
  it("keeps the organiser's split when a newer copy of a person arrives", () => {
    const mine = example()
    mine.people[1].wishes.CS102 = 2
    const theirs = exampleWorkspace(LATER)
    expect(mergeWorkspaces(mine, theirs).workspace.people[1].wishes.CS102).toBe(2)
  })
  it('imports into an empty workspace', () => {
    expect(mergeWorkspaces(emptyWorkspace(), example()).workspace).toEqual(example())
  })
})

describe('the built-in example', () => {
  const ws: Workspace = example()
  const { options, verdicts } = solve(ws, defaultPreferences)
  it('has several options and at least one ruled-out section to explain', () => {
    expect(options.length).toBeGreaterThan(2)
    expect(verdicts.flatMap((v) => v.reasons)).toContain("G3 clashes with Alex's Tuesday CCA (12:00 to 14:00).")
  })
  it('reads well as text', () => {
    const text = optionAsText(ws, options[0].picks, 1)
    expect(text).toContain('BOSS plan, option 1')
    expect(text).toMatch(/CS102 G\d: Alex and Sam/)
    expect(text).toContain('CS102: 26 Apr 2027, 13:00 to 15:00')
    expect(highlights(ws, options[0].picks).good[0]).toMatch(/school day/)
  })
})
