<script setup lang="ts">
import { computed } from 'vue'
import { classesFor, type Picks, sectionOf } from '../core/solver'
import { DAY_LONG, DAY_SHORT, formatRange, formatTime, overlaps } from '../core/time'
import type { Commitment, Day, Meeting, Person } from '../core/types'
import { courseByCode, groups } from '../store'

const props = defineProps<{ person: Person; picks: Picks }>()

type Block = { key: string; day: Day; start: number; end: number; colour?: number; title: string; section?: string; room?: string; lane: number; lanes: number }

const blocks = computed<Block[]>(() => {
  const mine = groups.value.filter((g) => g.members.some((m) => m.id === props.person.id))
  const classes = mine.flatMap((g) => {
    const section = sectionOf(g, props.picks)
    return (section?.classes ?? []).map((c: Meeting) => ({
      day: c.day, start: c.start, end: c.end, title: g.course.code, section: section!.code, room: c.room, colour: courseByCode(g.course.code)?.colour ?? 0,
    }))
  })
  const busy = props.person.commitments.map((c: Commitment) => ({ day: c.day, start: c.start, end: c.end, title: c.label || 'Busy' }))
  const all = [...classes, ...busy]
  // Two half-term classes can share a time slot, so blocks that overlap sit side by side.
  return all.map((b, i) => {
    const together = all.filter((o) => o.day === b.day && overlaps(o, b))
    return { ...b, key: String(i), lane: together.indexOf(b), lanes: together.length }
  })
})

const days = computed(() => ([0, 1, 2, 3, 4, 5, 6] as Day[]).filter((d) => d < 5 || blocks.value.some((b) => b.day === d)))
const from = computed(() => Math.floor(Math.min(9 * 60, ...blocks.value.map((b) => b.start)) / 60))
const to = computed(() => Math.ceil(Math.max(18 * 60, ...blocks.value.map((b) => b.end)) / 60))
const hours = computed(() => Array.from({ length: to.value - from.value + 1 }, (_, i) => from.value + i))
const summary = computed(() => {
  const mine = classesFor(props.person, groups.value, props.picks)
  if (!mine.length) return `${props.person.name} has no classes in this option.`
  return `${props.person.name}'s week. ${[...blocks.value].sort((a, b) => a.day - b.day || a.start - b.start)
    .map((b) => `${DAY_LONG[b.day]} ${formatRange(b)}: ${b.title} ${b.section ?? ''}`.trim()).join('. ')}.`
})
/** Lets DEMO101 break before its number on narrow screens, never inside it. */
const breakable = (title: string) => title.match(/\d+[A-Z]*|[^\d-]+-?|-/gi) ?? [title]
const place = (b: Block) => ({
  top: `calc(${(b.start / 60 - from.value)} * var(--hour))`,
  height: `calc(${(b.end - b.start) / 60} * var(--hour) - 2px)`,
  left: `${(b.lane / b.lanes) * 100}%`,
  width: `calc(${100 / b.lanes}% - 2px)`,
})
</script>

<template>
  <div class="week" role="img" :aria-label="summary" :style="{ '--days': days.length, '--hours': to - from }">
    <div class="corner"></div>
    <div v-for="d in days" :key="d" class="day">{{ DAY_SHORT[d] }}</div>
    <div class="times nums">
      <span v-for="(h, i) in hours" :key="h" :style="{ top: `calc(${i} * var(--hour))` }">{{ formatTime(h * 60) }}</span>
    </div>
    <div v-for="d in days" :key="d" class="column">
      <div
        v-for="b in blocks.filter((x) => x.day === d)" :key="b.key"
        class="block" :class="b.colour === undefined ? 'busy' : `course-${b.colour}`" :style="place(b)"
      >
        <span v-if="b.colour !== undefined" class="spine"></span>
        <span class="title"><template v-for="(part, i) in breakable(b.title)" :key="i"><wbr v-if="i" />{{ part }}</template></span>
        <strong v-if="b.section">{{ b.section }}</strong>
        <span class="detail nums">{{ formatRange(b) }}</span>
        <span v-if="b.room" class="detail room">{{ b.room }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.week { --hour: 2.5rem; display: grid; grid-template-columns: 2.4rem repeat(var(--days), minmax(0, 1fr)); font-size: var(--text-xs); }
.day { padding: 0 0 var(--s2); text-align: center; font-weight: 650; font-size: var(--text-sm); }
.times { position: relative; height: calc(var(--hours) * var(--hour)); margin-block: 0.5rem; }
.times span { position: absolute; transform: translateY(-50%); color: var(--ink-soft); font-stretch: var(--narrow); }
.column {
  position: relative;
  height: calc(var(--hours) * var(--hour) + 1px);
  margin-block: 0.5rem;
  border-left: 1px solid var(--line);
  background: repeating-linear-gradient(var(--line) 0 1px, transparent 1px var(--hour));
}
.block { position: absolute; margin: 1px; display: flex; flex-direction: column; overflow: hidden; padding: var(--s1) 2px var(--s1) 9px; border-radius: var(--r-block); background: var(--fill); line-height: 1.25; font-stretch: var(--narrow); }
.spine { position: absolute; inset: 0 auto 0 0; width: 6px; background: var(--pattern); }
.title { font-weight: 650; overflow-wrap: anywhere; }
strong { font-size: var(--text-md); font-weight: 780; font-stretch: var(--normal); line-height: 1.15; }
.busy { padding-left: var(--s1); color: var(--ink); background: repeating-linear-gradient(135deg, var(--desk) 0 5px, var(--line) 5px 6px); outline: 1px solid var(--line); outline-offset: -1px; }
.busy .title { align-self: start; max-width: 100%; background: var(--desk); }
.detail { display: none; }
@media (min-width: 48rem) {
  .week { --hour: 2.75rem; }
  .block { padding-left: 12px; }
  .detail { display: block; }
  .busy { padding-left: var(--s2); }
  .busy .detail { align-self: start; background: var(--desk); }
}
</style>
