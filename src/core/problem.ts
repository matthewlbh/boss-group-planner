import { commitmentClash, sectionsClash } from './clash'
import { groupBy } from './time'
import type { Course, Person, Section, Workspace } from './types'

/** People who must be in the same section of a course. This is what the solver assigns. */
export interface BidGroup {
  id: string
  course: Course
  members: Person[]
}

export function bidGroups({ courses, people }: Workspace): BidGroup[] {
  return courses.flatMap((course) => {
    const byNumber = groupBy(
      people.filter((p) => course.code in p.wishes),
      (p) => p.wishes[course.code],
    )
    return [...byNumber.entries()]
      .sort(([a], [b]) => a - b)
      .map(([number, members]) => ({ id: `${course.code}#${number}`, course, members }))
  })
}

export const fitsCommitments = (section: Section, people: Person[]) =>
  !section.classes.some((m) => people.some((p) => p.commitments.some((c) => commitmentClash(m, c))))

/**
 * The constraint problem. Variables are bid groups, values are section indexes.
 * `domains` already leaves out sections that hit a member's commitments, so only
 * groups that share a person ("neighbours") can still get in each other's way.
 */
export interface Problem {
  groups: BidGroup[]
  domains: number[][]
  neighbours: number[][]
}

export function buildProblem(workspace: Workspace): Problem {
  const groups = bidGroups(workspace)
  const shareSomeone = (a: BidGroup, b: BidGroup) => a.members.some((m) => b.members.includes(m))
  return {
    groups,
    domains: groups.map((g) =>
      g.course.sections.flatMap((s, i) => (fitsCommitments(s, g.members) ? [i] : [])),
    ),
    neighbours: groups.map((g, i) => groups.flatMap((h, j) => (i !== j && shareSomeone(g, h) ? [j] : []))),
  }
}

export const compatible = ({ groups }: Problem, g: number, s: number, h: number, t: number) =>
  !sectionsClash(groups[g].course.sections[s], groups[h].course.sections[t])

/** Groups that cannot affect each other can be solved separately, which keeps the search small. */
export function components({ groups, neighbours }: Problem, within = groups.map((_, i) => i)): number[][] {
  const todo = new Set(within)
  const result: number[][] = []
  for (const first of within) {
    if (!todo.delete(first)) continue
    const part = [first]
    for (const g of part) for (const h of neighbours[g]) if (todo.delete(h)) part.push(h)
    result.push(part)
  }
  return result
}

/** Narrows the neighbours' domains after choosing s for g. Null means a neighbour has nothing left. */
export function narrow(p: Problem, domains: number[][], open: Set<number>, g: number, s: number): number[][] | null {
  const next = domains.slice()
  for (const h of p.neighbours[g]) {
    if (!open.has(h)) continue
    next[h] = domains[h].filter((t) => compatible(p, g, s, h, t))
    if (!next[h].length) return null
  }
  return next
}

/**
 * Counts valid assignments, stopping at `limit`. Pass `only` to look at some of
 * the groups, or `domains` to fix a section in advance.
 */
export function countSolutions(
  p: Problem,
  limit = Infinity,
  { only, domains = p.domains }: { only?: number[]; domains?: number[][] } = {},
): number {
  const count = (doms: number[][], open: Set<number>, cap: number): number => {
    // Most constrained first: the smallest domain among groups that still interact.
    let pick = -1
    let product = 1
    for (const g of open) {
      if (!doms[g].length) return 0
      product = Math.min(cap, product * doms[g].length)
      const interacts = p.neighbours[g].some((h) => open.has(h))
      if (interacts && (pick < 0 || doms[g].length < doms[pick].length)) pick = g
    }
    if (pick < 0) return product
    const rest = new Set(open)
    rest.delete(pick)
    let total = 0
    for (const s of doms[pick]) {
      const next = narrow(p, doms, rest, pick, s)
      if (next) total += count(next, rest, cap - total)
      if (total >= cap) return cap
    }
    return total
  }

  const parts = components(p, only).sort((a, b) => a.length - b.length)
  if (parts.some((part) => part.some((g) => !domains[g].length))) return 0
  let total = 1
  for (const part of parts) {
    const n = count(domains, new Set(part), limit)
    if (!n) return 0
    total = Math.min(limit, total * n)
  }
  return total
}
