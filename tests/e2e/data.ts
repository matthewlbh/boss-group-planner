import { readFileSync } from 'node:fs'
import { encodeWorkspace } from '../../src/core/share'
import { parseBoss } from '../../src/core/parser'
import type { Commitment, Day, Workspace } from '../../src/core/types'

export const cs102 = readFileSync('src/fixtures/cs102.txt', 'utf8')
const read = (name: string) => readFileSync(`tests/fixtures/${name}.txt`, 'utf8')
const STAMP = '2026-12-24T01:30:00.000Z'

/** Five people, four courses and one split course: closer to a real group than the example. */
export function bigGroup(): Workspace {
  const demo = readFileSync('src/fixtures/demo101.txt', 'utf8')
  const courses = [cs102, demo, read('two-class-days'), read('exam-slots')]
    .flatMap((t) => parseBoss(t).courses)
    .map((c, colour) => ({ ...c, colour, pastedAt: STAMP }))
  const busy = (day: number, start: number, end: number, label: string): Commitment => ({ day: day as Day, start: start * 60, end: end * 60, label })
  const person = (name: string, colour: number, wishes: Record<string, number>, commitments: Commitment[]) =>
    ({ id: name.toLowerCase(), name, colour, wishes, commitments, updatedAt: STAMP })
  return {
    courses,
    people: [
      person('Wei Ling', 0, { CS102: 1, DEMO101: 1 }, [busy(1, 12, 14, 'CCA'), busy(4, 18, 21, 'Tuition')]),
      person('Arjun', 1, { CS102: 1, DEMO230: 1 }, [busy(3, 9, 13, 'Work')]),
      person('Nurul', 2, { CS102: 2, DEMO101: 1 }, [busy(0, 8, 11, 'Work')]),
      person('Sam', 3, { DEMO101: 1, DEMO230: 1 }, []),
      person('Jo', 4, { CS102: 2, DEMO101: 2 }, [busy(2, 19, 22, 'CCA'), busy(5, 9, 17, 'Work')]),
    ],
  }
}
export const codeFor = (workspace: Workspace) => encodeWorkspace(workspace)
