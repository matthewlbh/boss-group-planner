import { commitmentClash, sectionClashes, type SectionClash } from './clash'
import { bidGroups, type BidGroup, buildProblem, countSolutions, type Problem } from './problem'
import { DAY_LONG, formatDate, formatRange, groupBy, joinNames } from './time'
import type { Commitment, Person, Section, Workspace } from './types'

export interface Verdict {
  groupId: string
  code: string
  /** How many valid options use this section, counted up to VERDICT_LIMIT. */
  options: number
  /** Empty when the section works. */
  reasons: string[]
  /** Set when nothing is wrong with this section: these other courses are what cannot fit. */
  blamedOn?: string
}

export type Change =
  | { kind: 'split'; personId: string; course: string }
  | { kind: 'free'; personId: string; commitment: Commitment }
  | { kind: 'drop'; personIds: string[]; course: string }

export interface Suggestion {
  changes: Change[]
  options: number
  text: string
}

export interface Diagnosis {
  problem: string
  suggestions: Suggestion[]
}

export const VERDICT_LIMIT = 1000
const MAX_SUGGESTIONS = 5

const namesOf = (people: Person[]) => joinNames(people.map((p) => p.name))
const theirs = (people: Person[]) => joinNames(people.map((p) => `${p.name}'s`))
export const upTo = (n: number, limit = VERDICT_LIMIT) => (n >= limit ? `more than ${(limit - 1).toLocaleString('en-GB')}` : String(n))

const commitmentText = (c: Commitment) => `${DAY_LONG[c.day]} ${c.label || 'busy time'} (${formatRange(c)})`

function commitmentReasons(section: Section, members: Person[]): string[] {
  return members.flatMap((person) =>
    person.commitments
      .filter((c) => section.classes.some((m) => commitmentClash(m, c)))
      .map((c) => `${section.code} clashes with ${person.name}'s ${commitmentText(c)}.`),
  )
}

const whenText = ({ kind, b }: SectionClash) =>
  kind === 'exam' ? `${formatDate(b.from)}, ${formatRange(b)}` : `${DAY_LONG[b.day]}, ${formatRange(b)}`

/** Says why `section` cannot sit beside any of another course's sections, without repeating itself. */
function blockedText(section: string, course: string, who: string, clashes: { code: string; clash: SectionClash }[], everySection: boolean): string {
  const byReason = [...groupBy(clashes, ({ clash }) => `${clash.kind} ${whenText(clash)}`).values()]
  const rest = everySection ? '' : ' The others clash with busy times.'
  if (byReason.length === 1 && clashes.length > 1) {
    const [{ clash }] = clashes
    const which = everySection ? `every ${course} section` : `${course} ${joinNames(clashes.map((c) => c.code))}`
    return clash.kind === 'exam'
      ? `${section} has its exam at the same time as ${which} (${whenText(clash)}), so ${who} cannot take both.${rest}`
      : `${section} is at the same time as ${which} (${whenText(clash)}), so ${who} cannot take both.${rest}`
  }
  const list = byReason.map((same) => {
    const [{ clash }] = same
    const codes = joinNames(same.map((c) => c.code))
    const many = same.length > 1
    return clash.kind === 'exam'
      ? `${codes} ${many ? 'have their exams' : 'has its exam'} at the same time (${whenText(clash)})`
      : `${codes} ${many ? 'have' : 'has'} class at the same time (${whenText(clash)})`
  })
  return `${section} leaves ${who} with no ${course} section: ${joinNames(list)}.${rest}`
}

/**
 * Drops groups one at a time while the rest still has no solution. What is left
 * is a smallest knot: take any one group away and the others can be arranged.
 */
function smallestKnot(p: Problem, domains = p.domains, keep?: number): number[] {
  let knot = p.groups.map((_, i) => i)
  for (const g of [...knot]) {
    if (g === keep) continue
    const without = knot.filter((h) => h !== g)
    if (!countSolutions(p, 1, { only: without, domains })) knot = without
  }
  return knot
}

const sharedPeople = (groups: BidGroup[]) => [
  ...new Set(groups.flatMap((g) => g.members.filter((m) => groups.some((h) => h !== g && h.members.includes(m))))),
]
const bothOrAll = (groups: BidGroup[]) => (new Set(groups.map((g) => g.course.code)).size === 2 ? 'both' : 'all')
const courseNames = (groups: BidGroup[]) => joinNames([...new Set(groups.map((g) => g.course.code))])

function reasonsFor(p: Problem, g: number, s: number): Pick<Verdict, 'reasons' | 'blamedOn'> {
  const group = p.groups[g]
  const section = group.course.sections[s]
  const busy = commitmentReasons(section, group.members)
  if (busy.length) return { reasons: busy }

  // Does this section leave a neighbouring group with nothing to choose?
  const blocked = p.neighbours[g].flatMap((h) => {
    const other = p.groups[h]
    const clashes = p.domains[h].map((t) => {
      const them = other.course.sections[t]
      return { code: them.code, clash: sectionClashes(section, them)[0] }
    })
    if (!clashes.length || clashes.some((c) => !c.clash)) return []
    return [{
      who: group.members.filter((m) => other.members.includes(m)),
      say: (who: string) => blockedText(section.code, other.course.code, who, clashes, clashes.length === other.course.sections.length),
    }]
  })
  // Split groups of one course often give the same reason, so their names are joined.
  if (blocked.length) {
    const sameReason = [...groupBy(blocked, (b) => b.say('')).values()]
    return { reasons: sameReason.map((same) => same[0].say(namesOf(same.flatMap((b) => b.who)))) }
  }

  const fixed = p.domains.map((d, i) => (i === g ? [s] : d))
  const knot = smallestKnot(p, fixed, g).filter((h) => h !== g)
  const others = knot.map((h) => p.groups[h])
  if (!countSolutions(p, 1, { only: knot })) {
    const blamedOn = courseNames(others)
    return { blamedOn, reasons: [`${section.code} is fine by itself, but ${blamedOn} cannot fit whichever section you choose here.`] }
  }
  const who = sharedPeople([group, ...others])
  return { reasons: [`${section.code} is fine by itself, but then ${courseNames(others)} cannot ${bothOrAll(others)} fit for ${namesOf(who)}.`] }
}

/** For every section of every bid group: how many options use it, or why none do. */
export function explainSections(workspace: Workspace): Verdict[] {
  const p = buildProblem(workspace)
  return p.groups.flatMap((group, g) =>
    group.course.sections.map((section, s) => {
      const options = p.domains[g].includes(s)
        ? countSolutions(p, VERDICT_LIMIT, { domains: p.domains.map((d, i) => (i === g ? [s] : d)) })
        : 0
      return { groupId: group.id, code: section.code, options, ...(options ? { reasons: [] } : reasonsFor(p, g, s)) }
    }),
  )
}

// No valid option at all -----------------------------------------------------

export function applyChange(workspace: Workspace, change: Change): Workspace {
  const edit = (ids: string[], f: (p: Person) => Partial<Person>) => ({
    ...workspace,
    people: workspace.people.map((p) => (ids.includes(p.id) ? { ...p, ...f(p) } : p)),
  })
  switch (change.kind) {
    case 'split': {
      const highest = Math.max(...workspace.people.map((p) => p.wishes[change.course] ?? 0))
      return edit([change.personId], (p) => ({ wishes: { ...p.wishes, [change.course]: highest + 1 } }))
    }
    case 'free':
      return edit([change.personId], (p) => ({
        commitments: p.commitments.filter(
          (c) => !(c.day === change.commitment.day && c.start === change.commitment.start && c.end === change.commitment.end),
        ),
      }))
    case 'drop':
      return edit(change.personIds, (p) => ({
        wishes: Object.fromEntries(Object.entries(p.wishes).filter(([code]) => code !== change.course)),
      }))
  }
}

/** Splitting up asks the least of people, then moving a commitment, then dropping a course. */
const effort = (c: Change) => (c.kind === 'split' ? 1 : c.kind === 'free' ? 2 : 2 + c.personIds.length)

function changesFor({ groups }: Problem, knot: number[]): Change[] {
  return knot.flatMap((g): Change[] => {
    const { course, members } = groups[g]
    const drop = (personIds: string[]): Change => ({ kind: 'drop', personIds, course: course.code })
    return [
      ...(members.length > 1 ? members.slice(members.length === 2 ? 1 : 0).map((m): Change => ({ kind: 'split', personId: m.id, course: course.code })) : []),
      ...members.flatMap((m) =>
        m.commitments
          .filter((c) => course.sections.some((s) => s.classes.some((x) => commitmentClash(x, c))))
          .map((commitment): Change => ({ kind: 'free', personId: m.id, commitment })),
      ),
      ...members.map((m) => drop([m.id])),
      ...(members.length > 1 ? [drop(members.map((m) => m.id))] : []),
    ]
  })
}

function changeText(change: Change, people: Person[]): string {
  const name = (id: string) => people.find((p) => p.id === id)?.name ?? ''
  switch (change.kind) {
    case 'split': {
      const { wishes } = people.find((p) => p.id === change.personId)!
      const together = people.filter((p) => p.wishes[change.course] === wishes[change.course])
      return together.length === 2
        ? `letting ${namesOf(together)} take different ${change.course} sections`
        : `letting ${name(change.personId)} take a different ${change.course} section from the others`
    }
    case 'free': return `moving ${name(change.personId)}'s ${commitmentText(change.commitment)}`
    case 'drop': return `dropping ${change.course} for ${joinNames(change.personIds.map(name))}`
  }
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Says what is stuck and which smallest changes would unstick it. Null when options exist. */
export function diagnose(workspace: Workspace): Diagnosis | null {
  const p = buildProblem(workspace)
  if (!p.groups.length || countSolutions(p, 1)) return null
  const knot = smallestKnot(p)
  const problem = describeKnot(p, knot)

  const found: Suggestion[] = []
  const add = (changes: Change[], options: number) => {
    const text = `${capitalise(joinNames(changes.map((c) => changeText(c, workspace.people)), 'and also'))} makes ${upTo(options)} ${options === 1 ? 'option' : 'options'} work.`
    if (!found.some((f) => f.text === text)) found.push({ changes, options, text })
  }
  // Any fix has to touch the knot, so only changes to the knot are worth trying.
  const stillStuck: { change: Change; after: Workspace }[] = []
  for (const change of changesFor(p, knot)) {
    const after = applyChange(workspace, change)
    if (!bidGroups(after).length) continue
    const options = countSolutions(buildProblem(after), VERDICT_LIMIT)
    if (options) add([change], options)
    else stillStuck.push({ change, after })
  }
  if (!found.length) {
    for (const { change, after } of stillStuck) {
      const next = buildProblem(after)
      for (const second of changesFor(next, smallestKnot(next))) {
        const both = applyChange(after, second)
        const options = bidGroups(both).length ? countSolutions(buildProblem(both), VERDICT_LIMIT) : 0
        if (options) add([change, second], options)
      }
    }
  }
  const total = (s: Suggestion) => s.changes.reduce((n, c) => n + effort(c), 0)
  // Dropping a course for several people is pointless if dropping it for one of them is enough.
  const useful = found.filter(
    (s) => !s.changes.some((c) => c.kind === 'drop' && c.personIds.length > 1 && found.some(
      (o) => o !== s && o.changes.length === 1 && o.changes[0].kind === 'drop' && o.changes[0].course === c.course && o.changes[0].personIds.length === 1,
    )),
  )
  return {
    problem,
    suggestions: useful.sort((a, b) => total(a) - total(b) || b.options - a.options).slice(0, MAX_SUGGESTIONS),
  }
}

function describeKnot(p: Problem, knot: number[]): string {
  const groups = knot.map((g) => p.groups[g])
  if (groups.length === 1) {
    const [{ course, members }] = groups
    if (!course.sections.length) return `${course.code} has no sections yet.`
    const busy = members.filter((m) => course.sections.some((s) => commitmentReasons(s, [m]).length))
    return `Every ${course.code} section clashes with ${theirs(busy)} busy times.`
  }
  const people = sharedPeople(groups)
  const together = groups.some((g) => g.members.length > 1) ? ' while the group stays together' : ''
  const codes = courseNames(groups)
  return `${codes} cannot ${bothOrAll(groups)} fit for ${namesOf(people)}${together}.`
}
