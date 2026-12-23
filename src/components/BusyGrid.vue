<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { erase, paint } from '../core/commitments'
import { DAY_LONG, DAY_SHORT, DAYS, formatRange, formatTime, overlaps } from '../core/time'
import type { Commitment, Day, Person } from '../core/types'

const props = defineProps<{ person: Person; label: string }>()
const emit = defineEmits<{ change: [commitments: Commitment[]] }>()

const STEP = 30
// 08:00 to 23:00 covers every SMU slot; exact times outside that stretch the grid.
const from = computed(() => Math.min(8 * 60, ...props.person.commitments.map((c) => Math.floor(c.start / 60) * 60)))
const to = computed(() => Math.max(23 * 60, ...props.person.commitments.map((c) => Math.ceil(c.end / 60) * 60)))
const rows = computed(() => Array.from({ length: (to.value - from.value) / STEP }, (_, i) => from.value + i * STEP))

const slot = (row: number) => ({ start: rows.value[row], end: rows.value[row] + STEP })
const busyAt = (day: number, row: number) => props.person.commitments.find((c) => c.day === day && overlaps(c, slot(row)))

// Dragging --------------------------------------------------------------------
type Cell = { day: number; row: number }
const body = ref<HTMLElement>()
const drag = ref<{ from: Cell; to: Cell; mode: 'paint' | 'erase' } | null>(null)
const focus = ref<Cell>({ day: 0, row: 2 })

const box = computed(() => {
  if (!drag.value) return null
  const { from: a, to: b, mode } = drag.value
  return {
    mode,
    day: Math.min(a.day, b.day), days: Math.abs(a.day - b.day) + 1,
    start: rows.value[Math.min(a.row, b.row)], end: rows.value[Math.max(a.row, b.row)] + STEP,
  }
})

function cellAt(e: PointerEvent): Cell {
  const r = body.value!.getBoundingClientRect()
  const clamp = (n: number, max: number) => Math.min(max, Math.max(0, Math.floor(n)))
  return {
    day: clamp(((e.clientX - r.left) / r.width) * 7, 6),
    row: clamp(((e.clientY - r.top) / r.height) * rows.value.length, rows.value.length - 1),
  }
}

function apply(day: number, days: number, range: { start: number; end: number }, mode: 'paint' | 'erase') {
  let next = props.person.commitments
  for (let d = day; d < day + days; d++) {
    next = mode === 'paint' ? paint(next, { day: d as Day, ...range, label: props.label }) : erase(next, d as Day, range)
  }
  emit('change', next)
}

function start(e: PointerEvent) {
  if (e.button !== 0 || drag.value) return
  const cell = cellAt(e)
  try {
    body.value!.setPointerCapture(e.pointerId)
  } catch {
    // The pointer has already gone; the tap still counts.
  }
  drag.value = { from: cell, to: cell, mode: busyAt(cell.day, cell.row) ? 'erase' : 'paint' }
  focus.value = cell
}
let scroll = 0
function move(e: PointerEvent) {
  if (!drag.value) return
  drag.value = { ...drag.value, to: cellAt(e) }
  // Follow the finger when it nears the edge of the screen.
  const edge = 90
  const speed = e.clientY > window.innerHeight - edge ? 6 : e.clientY < edge ? -6 : 0
  cancelAnimationFrame(scroll)
  const roll = () => {
    if (!drag.value || !speed) return
    window.scrollBy(0, speed)
    drag.value = { ...drag.value, to: cellAt(e) }
    scroll = requestAnimationFrame(roll)
  }
  roll()
}
function finish() {
  cancelAnimationFrame(scroll)
  if (!box.value) return
  const { day, days, start: s, end, mode } = box.value
  drag.value = null
  apply(day, days, { start: s, end }, mode)
}
const cancel = () => {
  cancelAnimationFrame(scroll)
  drag.value = null
}
onBeforeUnmount(cancel)

// Keyboard: arrows move, space or enter toggles, shift with an arrow keeps painting.
function key(e: KeyboardEvent) {
  const moves: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
  const { day, row } = focus.value
  const here = busyAt(day, row)
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    apply(day, 1, slot(row), here ? 'erase' : 'paint')
  } else if (moves[e.key]) {
    e.preventDefault()
    const [dx, dy] = moves[e.key]
    const next = { day: Math.min(6, Math.max(0, day + dx)), row: Math.min(rows.value.length - 1, Math.max(0, row + dy)) }
    if (e.shiftKey) apply(next.day, 1, slot(next.row), here ? 'paint' : 'erase')
    focus.value = next
    const cells = body.value!.querySelectorAll<HTMLElement>('[role=gridcell]')
    cells[next.row * 7 + next.day]?.focus()
  }
}

const cellLabel = (day: number, row: number) => {
  const busy = busyAt(day, row)
  return `${DAY_LONG[day]} ${formatRange(slot(row))}, ${busy ? `busy: ${busy.label || 'Busy'}` : 'free'}`
}
const place = (day: number, days: number, s: number, e: number) => ({
  left: `${(day / 7) * 100}%`, width: `${(days / 7) * 100}%`,
  top: `${((s - from.value) / (to.value - from.value)) * 100}%`, height: `${((e - s) / (to.value - from.value)) * 100}%`,
})
</script>

<template>
  <div class="grid" :class="`person-${person.colour}`">
    <div class="corner"></div>
    <div class="days" aria-hidden="true"><span v-for="d in DAYS" :key="d">{{ DAY_SHORT[d] }}</span></div>
    <div class="times nums" aria-hidden="true">
      <span v-for="(t, i) in rows.filter((r) => r % 60 === 0)" :key="t" :style="{ top: `${((i * 2) / rows.length) * 100}%` }">{{ formatTime(t) }}</span>
      <span style="top: 100%">{{ formatTime(to) }}</span>
    </div>
    <div
      ref="body" class="body" role="grid" :aria-label="`${person.name}'s busy times. Use the arrow keys to move and space to mark a time as busy or free.`"
      @pointerdown="start" @pointermove="move" @pointerup="finish" @pointercancel="cancel" @keydown="key" @contextmenu.prevent
    >
      <div v-for="(t, row) in rows" :key="t" role="row" class="line" :class="{ hour: t % 60 === 0 }">
        <div
          v-for="d in DAYS" :key="d" role="gridcell" class="cell" :aria-selected="!!busyAt(d, row)" :aria-label="cellLabel(d, row)"
          :tabindex="focus.day === d && focus.row === row ? 0 : -1" @focus="!drag && (focus = { day: d, row })"
        ></div>
      </div>
      <div v-for="(c, i) in person.commitments" :key="i" class="block" aria-hidden="true" :style="place(c.day, 1, c.start, c.end)">
        <span>{{ c.label || 'Busy' }}</span>
      </div>
      <div v-if="box" class="drag" :class="box.mode" aria-hidden="true" :style="place(box.day, box.days, box.start, box.end)">
        <span class="nums">{{ formatTime(box.start) }}<br />{{ formatTime(box.end) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: 2.75rem minmax(0, 1fr); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.days { display: grid; grid-template-columns: repeat(7, 1fr); padding-bottom: var(--s2); text-align: center; font-size: var(--text-sm); font-weight: 650; }
.times { position: relative; font-size: var(--text-xs); color: var(--ink-soft); }
.times span { position: absolute; transform: translateY(-50%); }
.body { position: relative; touch-action: none; cursor: crosshair; border: 1px solid var(--line-strong); border-width: 1px 1px 1px 0; background: var(--paper); }
.line { display: grid; grid-template-columns: repeat(7, 1fr); }
.cell { height: 1.5rem; border-left: 1px solid var(--line-strong); }
.line.hour .cell { border-top: 1px solid var(--line); }
.line:first-child .cell { border-top: 0; }
@media (hover: hover) { .cell:hover { background: var(--who-soft); } }
.cell:focus-visible { position: relative; z-index: 2; outline-offset: -3px; }
.block { position: absolute; padding: 1px 2px 1px 3px; pointer-events: none; }
.block span {
  display: block; height: 100%; overflow: hidden; padding: 2px var(--s1);
  background: var(--who-soft); border-left: 4px solid var(--who); border-radius: var(--r-block);
  font-size: var(--text-xs); font-weight: 650; font-stretch: var(--narrow); line-height: 1.2; overflow-wrap: anywhere;
}
.drag { position: absolute; z-index: 2; display: grid; place-items: center; pointer-events: none; border: 2px solid var(--who); border-radius: var(--r-block); font-size: var(--text-xs); font-weight: 700; line-height: 1.2; text-align: center; font-stretch: var(--narrow); }
.paint { background: var(--who); color: var(--paper); opacity: 0.92; }
.erase { background: var(--paper); border-style: dashed; opacity: 0.94; }
</style>
