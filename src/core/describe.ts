import { type BidGroup, bidGroups } from './problem'
import { EARLY, LATE, daysOf, gapMinutes } from './ranking'
import { classesFor, type Picks, sectionOf } from './solver'
import { DAY_SHORT, formatDate, formatMoment, formatRange, groupBy, joinNames, plural } from './time'
import type { Meeting, Section, Workspace } from './types'

export const classText = (m: Meeting) => `${DAY_SHORT[m.day]} ${formatRange(m)}`
export const classesText = ({ classes }: Section) => classes.map(classText).join(', ') || 'No class times listed'
export const examText = (m: Meeting) => `${formatDate(m.from)}, ${formatRange(m)}`
export const seatsText = (seats: number | null) => (seats === null ? 'Seats unknown' : seats === 0 ? 'No seats left' : `${plural(seats, 'seat')} left`)

/** Sections with fewer seats than people bidding for them. Split groups can end up in the same one. */
export function shortSections(groups: BidGroup[], picks: Picks) {
  const chosen = groups.flatMap((g) => {
    const section = sectionOf(g, picks)
    return section ? [{ code: g.course.code, section, needed: g.members.length }] : []
  })
  return [...groupBy(chosen, (c) => c.section).values()]
    .map((same) => ({ ...same[0], needed: same.reduce((n, c) => n + c.needed, 0) }))
    .filter(({ section, needed }) => section.seats !== null && section.seats < needed)
}

/** Short plain-language facts about an option, best news first. */
export function highlights(workspace: Workspace, picks: Picks): { good: string[]; watch: string[] } {
  const groups = bidGroups(workspace)
  const weeks = workspace.people.map((p) => classesFor(p, groups, picks)).filter((w) => w.length)
  const all = weeks.flat()
  const good: string[] = []
  const watch: string[] = []

  const days = weeks.map(daysOf)
  const [low, high] = [Math.min(...days), Math.max(...days)]
  good.push(low === high ? `${plural(high, 'school day')} each` : `${low} to ${high} school days each`)
  if (all.some((c) => c.start < EARLY)) watch.push('Starts before 10:00')
  else good.push('No early starts')
  if (all.some((c) => c.start >= LATE)) watch.push('Evening class')
  const gap = Math.max(...weeks.map(gapMinutes))
  if (gap >= 120) watch.push(`Up to ${Math.round(gap / 60)} hours between classes`)
  for (const { code, section, needed } of shortSections(groups, picks)) {
    watch.push(`${code} ${section.code}: ${section.seats || 'no'} ${section.seats === 1 ? 'seat' : 'seats'} for ${needed}`)
  }
  return { good, watch }
}

export function optionAsText(workspace: Workspace, picks: Picks, number: number): string {
  const groups = bidGroups(workspace)
  const bids = groups.flatMap((g) => {
    const s = sectionOf(g, picks)
    if (!s) return []
    const seats = s.seats === null ? '' : ` (${seatsText(s.seats).toLowerCase()} as of ${formatMoment(g.course.pastedAt)})`
    return [`${g.course.code} ${s.code}: ${joinNames(g.members.map((m) => m.name))}`, `  ${classesText(s)}${seats}`]
  })
  const exams = groups.flatMap((g) => (sectionOf(g, picks)?.exams ?? []).map((e) => ({ code: g.course.code, e })))
    .sort((a, b) => `${a.e.from}${a.e.start}`.localeCompare(`${b.e.from}${b.e.start}`))
    .map(({ code, e }) => `${code}: ${examText(e)}`)
  return [
    `BOSS plan, option ${number}`, '', ...bids,
    ...(exams.length ? ['', 'Exams', ...new Set(exams)] : []),
  ].join('\n')
}
