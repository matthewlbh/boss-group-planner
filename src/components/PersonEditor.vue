<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { copyDay, paint } from '../core/commitments'
import { DAY_LONG, DAY_SHORT, DAYS, formatRange, parseTime } from '../core/time'
import type { Commitment, Day, Person } from '../core/types'
import { sameName } from '../core/workspace'
import { changeWithUndo, editPerson, say, workspace } from '../store'
import AppButton from './AppButton.vue'
import BusyGrid from './BusyGrid.vue'
import CourseTag from './CourseTag.vue'

const props = defineProps<{ person: Person }>()

const label = ref('CCA')
const presets = ['CCA', 'Work', 'Family']
const setBusy = (commitments: Commitment[]) => editPerson(props.person.id, { commitments })

function toggleCourse(code: string, on: boolean) {
  const rest = Object.fromEntries(Object.entries(props.person.wishes).filter(([c]) => c !== code))
  editPerson(props.person.id, { wishes: on ? { ...rest, [code]: 1 } : rest })
}

function rename(event: Event) {
  const input = event.target as HTMLInputElement
  const name = input.value.trim()
  const taken = workspace.value.people.some((p) => p.id !== props.person.id && sameName(p.name, name))
  if (!name || taken) {
    input.value = props.person.name
    if (taken) say(`There is already someone called ${name}.`)
  } else if (name !== props.person.name) editPerson(props.person.id, { name })
}

function remove() {
  const people = workspace.value.people.filter((p) => p.id !== props.person.id)
  changeWithUndo({ ...workspace.value, people }, `Removed ${props.person.name}.`)
}

const exact = reactive({ day: 0 as Day, start: '', end: '', error: '' })
function addExact() {
  const [start, end] = [parseTime(exact.start), parseTime(exact.end)]
  exact.error = start === null || end === null || end <= start ? 'Choose a start time and a later end time.' : ''
  if (exact.error) return
  setBusy(paint(props.person.commitments, { day: exact.day, start: start!, end: end!, label: label.value.trim() }))
  Object.assign(exact, { start: '', end: '' })
}

const copy = reactive({ from: 0 as Day, to: [] as Day[] })
const canCopy = computed(() => copy.to.some((d) => d !== copy.from))
function applyCopy() {
  const to = copy.to.filter((d) => d !== copy.from)
  const people = workspace.value.people.map((p) =>
    p.id === props.person.id ? { ...p, commitments: copyDay(p.commitments, copy.from, to), updatedAt: new Date().toISOString() } : p)
  changeWithUndo({ ...workspace.value, people }, `Copied ${DAY_LONG[copy.from]} to ${to.length === 1 ? DAY_LONG[to[0]] : `${to.length} days`}.`)
  copy.to = []
}
</script>

<template>
  <div class="stack">
    <section class="panel stack-loose">
      <div class="who">
        <label class="field">Name<input class="input" :value="person.name" maxlength="40" autocomplete="off" @change="rename" /></label>
        <AppButton kind="danger" @click="remove">Remove</AppButton>
      </div>
      <fieldset class="stack-tight">
        <legend><h2>Which courses does {{ person.name }} want?</h2></legend>
        <p v-if="!workspace.courses.length">No courses yet. <a href="#/courses">Add courses first</a>.</p>
        <label v-for="c in workspace.courses" :key="c.code" class="wish">
          <input type="checkbox" :checked="c.code in person.wishes" @change="toggleCourse(c.code, ($event.target as HTMLInputElement).checked)" />
          <CourseTag :code="c.code" :colour="c.colour" />
          <span class="title">{{ c.title }}</span>
        </label>
      </fieldset>
    </section>

    <section class="panel stack">
      <div class="stack-tight">
        <h2>When is {{ person.name }} busy each week?</h2>
        <p class="soft">Drag over the times {{ person.name }} cannot make. Drag over them again to clear.<span class="touch"> To scroll, swipe on the times at the side.</span></p>
      </div>
      <div class="labels">
        <label class="field">Call it<input v-model="label" class="input" maxlength="40" placeholder="Busy" autocomplete="off" /></label>
        <div class="row">
          <AppButton v-for="p in presets" :key="p" small :aria-pressed="label === p" :class="{ on: label === p }" @click="label = p">{{ p }}</AppButton>
        </div>
      </div>

      <BusyGrid :person="person" :label="label.trim()" @change="setBusy" />

      <details>
        <summary>Copy one day to others</summary>
        <div class="stack inside">
          <label class="field day-from">Copy from
            <select v-model="copy.from" class="input"><option v-for="d in DAYS" :key="d" :value="d">{{ DAY_LONG[d] }}</option></select>
          </label>
          <fieldset class="stack-tight">
            <legend class="field">To</legend>
            <div class="row">
              <label v-for="d in DAYS" :key="d" class="day" :class="{ off: d === copy.from }">
                <input v-model="copy.to" type="checkbox" :value="d" :disabled="d === copy.from" />{{ DAY_SHORT[d] }}
              </label>
            </div>
          </fieldset>
          <p class="small soft">This replaces what is on those days.</p>
          <AppButton class="start" :disabled="!canCopy" @click="applyCopy">Copy {{ DAY_LONG[copy.from] }}</AppButton>
        </div>
      </details>
      <details>
        <summary>List of busy times ({{ person.commitments.length }}) and exact times</summary>
        <div class="stack inside">
          <ul v-if="person.commitments.length" class="list">
            <li v-for="(c, i) in person.commitments" :key="i">
              <span><strong>{{ c.label || 'Busy' }}</strong>, <span class="nums">{{ DAY_LONG[c.day] }} {{ formatRange(c) }}</span></span>
              <AppButton small :aria-label="`Clear ${c.label || 'Busy'} on ${DAY_LONG[c.day]}, ${formatRange(c)}`" @click="setBusy(person.commitments.filter((x) => x !== c))">Clear</AppButton>
            </li>
          </ul>
          <form class="exact" novalidate @submit.prevent="addExact">
            <label class="field">Day<select v-model="exact.day" class="input"><option v-for="d in DAYS" :key="d" :value="d">{{ DAY_LONG[d] }}</option></select></label>
            <label class="field">From<input v-model="exact.start" class="input" type="time" /></label>
            <label class="field">To<input v-model="exact.end" class="input" type="time" /></label>
            <AppButton @click="addExact">Add</AppButton>
            <button type="submit" hidden></button>
          </form>
          <p v-if="exact.error" class="note note-danger small" role="alert">{{ exact.error }}</p>
        </div>
      </details>
    </section>
  </div>
</template>

<style scoped>
.who { display: grid; grid-template-columns: minmax(0, 20rem) auto; align-items: end; justify-content: space-between; gap: var(--s3); }
.wish { display: flex; align-items: center; gap: var(--s3); min-height: var(--tap); cursor: pointer; }
.wish + .wish { border-top: 1px solid var(--line); }
.title { min-width: 0; line-height: 1.3; }
input[type='checkbox'] { flex: none; width: 1.375rem; height: 1.375rem; margin: 0; accent-color: var(--ink); }
.labels { display: flex; flex-wrap: wrap; align-items: end; gap: var(--s2) var(--s3); }
.labels .field { flex: 0 1 12rem; }
.labels .row { min-height: var(--tap); }
.on { background: var(--marker-soft); border-color: var(--ink); }
summary { min-height: var(--tap); display: flex; align-items: center; font-weight: 620; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
details + details { margin-top: calc(-1 * var(--s3)); }
.inside { padding-block: var(--s2) var(--s4); }
.day-from { max-width: 14rem; }
.day { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--tap); padding-right: var(--s3); }
.off { color: var(--ink-soft); opacity: 0.6; }
.start { justify-self: start; }
.list li { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); padding-block: var(--s2); border-bottom: 1px solid var(--line); }
.exact { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: end; gap: var(--s3); }
.exact > :first-child { grid-column: 1 / -1; }
.touch { display: none; }
@media (pointer: coarse) { .touch { display: inline; } }
@media (min-width: 48rem) {
  .exact { grid-template-columns: 1.4fr 1fr 1fr auto; }
  .exact > :first-child { grid-column: auto; }
}
</style>
