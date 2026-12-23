import { type BidGroup, buildProblem, compatible, components, countSolutions, fitsCommitments, narrow, type Problem } from './problem'
import { daysCost, gapsCost, type Preferences, sectionCost } from './ranking'
import type { Meeting, Person, Section, Workspace } from './types'

/** Bid group id -> section code. */
export type Picks = Record<string, string>

export interface Option {
  picks: Picks
  cost: number
}

export interface Ranked {
  options: Option[]
  /** How many assignments are valid in all, counted up to COUNT_LIMIT. */
  total: number
  /** False if the search ran out of budget, so a slightly better option might exist. */
  exact: boolean
}

export const MAX_OPTIONS = 50
export const COUNT_LIMIT = 100_000
const SEARCH_BUDGET = 400_000

export const sectionOf = (group: BidGroup, picks: Picks): Section | undefined =>
  group.course.sections.find((s) => s.code === picks[group.id])

export const classesFor = (person: Person, groups: BidGroup[], picks: Picks): Meeting[] =>
  groups.filter((g) => g.members.some((m) => m.id === person.id)).flatMap((g) => sectionOf(g, picks)?.classes ?? [])

type Partial = { chosen: [number, number][]; cost: number }

/** Finds the best assignments of sections to bid groups, cheapest first. */
export function rankOptions(workspace: Workspace, prefs: Preferences, keep = MAX_OPTIONS): Ranked {
  const p = buildProblem(workspace)
  const total = p.groups.length ? countSolutions(p, COUNT_LIMIT) : 0
  if (!total) return { options: [], total, exact: true }

  let exact = true
  // Independent parts are solved alone, then their best results are combined.
  let best: Partial[] = [{ chosen: [], cost: 0 }]
  for (const part of components(p)) {
    const found = searchPart(p, part, prefs, keep)
    exact &&= found.exact
    best = best
      .flatMap((a) => found.best.map((b) => ({ chosen: [...a.chosen, ...b.chosen], cost: a.cost + b.cost })))
      .sort((a, b) => a.cost - b.cost)
      .slice(0, keep)
  }
  return {
    total,
    exact,
    options: best.map(({ chosen, cost }) => ({
      cost,
      picks: Object.fromEntries(chosen.map(([g, s]) => [p.groups[g].id, p.groups[g].course.sections[s].code])),
    })),
  }
}

/**
 * Backtracking with forward checking, plus branch and bound: a branch is dropped
 * when even its cheapest possible ending cannot beat the worst option we keep.
 */
function searchPart(p: Problem, part: number[], prefs: Preferences, keep: number) {
  const cost = new Map(part.map((g) => [g, p.groups[g].course.sections.map((s) => sectionCost(s, p.groups[g], prefs))]))
  const people = [...new Set(part.flatMap((g) => p.groups[g].members))]
  const week = new Map<Person, Meeting[]>(people.map((person) => [person, []]))
  const best: Partial[] = []
  let budget = SEARCH_BUDGET

  const visit = (domains: number[][], open: Set<number>, chosen: [number, number][], soFar: number) => {
    if (budget-- <= 0) return
    const days = people.reduce((n, person) => n + daysCost(week.get(person)!, prefs), 0)
    const limit = best.length < keep ? Infinity : best[best.length - 1].cost

    if (!open.size) {
      const total = soFar + days + people.reduce((n, person) => n + gapsCost(week.get(person)!, prefs), 0)
      if (total >= limit) return
      const at = best.findIndex((b) => b.cost > total)
      best.splice(at < 0 ? best.length : at, 0, { chosen, cost: total })
      best.length = Math.min(best.length, keep)
      return
    }

    let atLeast = soFar + days
    let pick = -1
    for (const g of open) {
      atLeast += Math.min(...domains[g].map((s) => cost.get(g)![s]))
      if (pick < 0 || domains[g].length < domains[pick].length) pick = g
    }
    if (atLeast >= limit) return

    const rest = new Set(open)
    rest.delete(pick)
    const { members, course } = p.groups[pick]
    for (const s of domains[pick].toSorted((a, b) => cost.get(pick)![a] - cost.get(pick)![b])) {
      const next = narrow(p, domains, rest, pick, s)
      if (!next) continue
      const { classes } = course.sections[s]
      for (const m of members) week.get(m)!.push(...classes)
      visit(next, rest, [...chosen, [pick, s]], soFar + cost.get(pick)![s])
      for (const m of members) week.get(m)!.splice(-classes.length, classes.length)
    }
  }

  visit(p.domains, new Set(part), [], 0)
  return { best, exact: budget > 0 }
}

/** Other sections a group could take if this bid is lost, with everyone else's picks kept. */
export function fallbacks(workspace: Workspace, picks: Picks): Record<string, Section[]> {
  const p = buildProblem(workspace)
  const chosen = p.groups.map((g) => g.course.sections.findIndex((s) => s.code === picks[g.id]))
  return Object.fromEntries(
    p.groups.map((group, g) => [
      group.id,
      group.course.sections.filter(
        (section, s) =>
          s !== chosen[g] &&
          fitsCommitments(section, group.members) &&
          p.neighbours[g].every((h) => chosen[h] < 0 || compatible(p, g, s, h, chosen[h])),
      ),
    ]),
  )
}
