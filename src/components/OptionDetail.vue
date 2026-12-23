<script setup lang="ts">
import { computed, ref } from 'vue'
import { copyText, download } from '../browser'
import { classesText, examText, optionAsText, seatsText, shortSections } from '../core/describe'
import { fallbacks, type Option, sectionOf } from '../core/solver'
import { formatMoment } from '../core/time'
import { optionAsImage } from '../exportImage'
import { linkTo } from '../router'
import { groups, say, workspace } from '../store'
import AppButton from './AppButton.vue'
import CourseTag from './CourseTag.vue'
import PersonAvatar from './PersonAvatar.vue'
import WeekView from './WeekView.vue'

const props = defineProps<{ option: Option; number: number; count: number }>()

const bids = computed(() => groups.value.flatMap((group) => {
  const section = sectionOf(group, props.option.picks)
  return section ? [{ group, section }] : []
}))
const short = computed(() => new Set(shortSections(groups.value, props.option.picks).map((s) => `${s.code} ${s.section.code}`)))
const spare = computed(() => fallbacks(workspace.value, props.option.picks))

const people = computed(() => workspace.value.people.filter((p) => groups.value.some((g) => g.members.some((m) => m.id === p.id))))
const personId = ref('')
const person = computed(() => people.value.find((p) => p.id === personId.value) ?? people.value[0])
const exams = computed(() => bids.value
  .filter(({ group }) => group.members.some((m) => m.id === person.value.id))
  .flatMap(({ group, section }) => section.exams.map((exam) => ({ course: group.course, exam })))
  .sort((a, b) => a.exam.from.localeCompare(b.exam.from) || a.exam.start - b.exam.start))

const drawing = ref(false)
async function copy() {
  const ok = await copyText(optionAsText(workspace.value, props.option.picks, props.number))
  say(ok ? 'Copied. Paste it into your group chat.' : 'Your browser blocked copying. Try saving the picture instead.')
}
async function saveImage() {
  drawing.value = true
  try {
    download(await optionAsImage(workspace.value, props.option.picks, props.number), `boss-option-${props.number}.png`)
    say('Picture saved.')
  } catch {
    say('The picture could not be made in this browser. Copy the text instead.')
  } finally {
    drawing.value = false
  }
}
</script>

<template>
  <article class="panel stack-loose" :aria-label="`Option ${number}`">
    <header class="stack">
      <a class="back" :href="linkTo('results')">All options</a>
      <div class="spread">
        <h2 id="option-title" tabindex="-1">Option {{ number }}</h2>
        <nav class="row" aria-label="Browse options">
          <AppButton small :href="number > 1 ? linkTo('results', number - 1) : undefined" :disabled="number === 1">Previous</AppButton>
          <AppButton small :href="number < count ? linkTo('results', number + 1) : undefined" :disabled="number === count">Next</AppButton>
        </nav>
      </div>
      <div class="row">
        <AppButton kind="primary" @click="copy">Copy for group chat</AppButton>
        <AppButton :disabled="drawing" @click="saveImage">{{ drawing ? 'Drawing…' : 'Save as picture' }}</AppButton>
      </div>
    </header>

    <section class="stack-tight">
      <h3>What to bid for</h3>
      <ul class="bids">
        <li v-for="{ group, section } in bids" :key="group.id">
          <CourseTag :code="group.course.code" :colour="group.course.colour" :section="section.code" large />
          <div class="info">
            <span class="when nums">{{ classesText(section) }}</span>
            <span class="small soft">
              <span :class="{ short: short.has(`${group.course.code} ${section.code}`) }">{{ seatsText(section.seats) }}</span>
              as of {{ formatMoment(group.course.pastedAt) }}
            </span>
          </div>
          <div class="names"><PersonAvatar v-for="m in group.members" :key="m.id" :person="m" with-name /></div>
        </li>
      </ul>
    </section>

    <section class="stack">
      <h3>{{ person.name }}'s week</h3>
      <div v-if="people.length > 1" class="row" role="group" aria-label="Whose week to show">
        <button v-for="p in people" :key="p.id" type="button" class="tab" :aria-pressed="p.id === person.id" @click="personId = p.id">
          <PersonAvatar :person="p" with-name />
        </button>
      </div>
      <WeekView :person="person" :picks="option.picks" />
      <div class="stack-tight">
        <h4>{{ person.name }}'s exams</h4>
        <ul v-if="exams.length" class="exams">
          <li v-for="({ course, exam }, i) in exams" :key="i"><CourseTag :code="course.code" :colour="course.colour" /><span class="nums">{{ examText(exam) }}</span></li>
        </ul>
        <p v-else class="soft">No exams listed for these sections.</p>
      </div>
    </section>

    <section class="stack-tight">
      <h3>If a bid is lost</h3>
      <p class="small soft">Other sections that still fit, if everything else goes to plan.</p>
      <ul class="fallbacks">
        <li v-for="{ group, section } in bids" :key="group.id">
          <div class="row">
            <span>Instead of</span>
            <CourseTag :code="group.course.code" :colour="group.course.colour" :section="section.code" />
            <PersonAvatar v-for="m in bids.filter((b) => b.group.course.code === group.course.code).length > 1 ? group.members : []" :key="m.id" :person="m" />
          </div>
          <ul v-if="spare[group.id]?.length" class="spares">
            <li v-for="s in spare[group.id]" :key="s.code">
              <strong>{{ s.code }}</strong><span class="nums">{{ classesText(s) }}</span><span class="small soft">{{ seatsText(s.seats) }}</span>
            </li>
          </ul>
          <p v-else class="none">Nothing else fits, so losing this bid means picking another option.</p>
        </li>
      </ul>
    </section>
  </article>
</template>

<style scoped>
.back { display: inline-flex; align-items: center; justify-self: start; min-height: var(--tap); margin-block: calc(-1 * var(--s2)); color: var(--ink); font-weight: 620; text-underline-offset: 3px; }
h2:focus { outline: none; }
.bids > li { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s2) var(--s4); justify-items: start; padding-block: var(--s3); border-top: 1px solid var(--line); }
.bids > li:first-child { border-top: 0; }
.info { display: grid; }
.when { font-weight: 620; }
.short { color: var(--ink); font-weight: 650; background: var(--marker-soft); padding-inline: 3px; }
.names { display: flex; flex-wrap: wrap; gap: var(--s2) var(--s4); }
.tab { min-height: var(--tap); padding: var(--s1) var(--s3) var(--s1) var(--s2); background: var(--paper); border: 1.5px solid var(--line-strong); border-radius: var(--r-control); }
.tab[aria-pressed='true'] { border-color: var(--ink); box-shadow: inset 0 -4px 0 var(--marker); }
.exams { display: grid; gap: var(--s2); }
.exams li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s3); }
.fallbacks > li { display: grid; gap: var(--s2); padding-block: var(--s3); border-top: 1px solid var(--line); }
.spares li { display: grid; grid-template-columns: 3rem minmax(0, 1fr) auto; align-items: baseline; gap: var(--s2); padding-block: var(--s1); }
.spares strong { font-weight: 780; font-stretch: var(--wide); }
.none { color: var(--ink-soft); }
@media (min-width: 48rem) {
  .bids > li { grid-template-columns: 11rem minmax(0, 1fr) auto; align-items: center; }
  .names { justify-content: end; max-width: 14rem; }
}
@media (min-width: 60rem) { .back { display: none; } }
</style>
