<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import AppButton from '../components/AppButton.vue'
import NoOptions from '../components/NoOptions.vue'
import OptionCard from '../components/OptionCard.vue'
import OptionDetail from '../components/OptionDetail.vue'
import WhyNot from '../components/WhyNot.vue'
import type { Preferences } from '../core/ranking'
import { COUNT_LIMIT } from '../core/solver'
import { linkTo, route } from '../router'
import { groups, preferences, workspace } from '../store'
import { useSolution } from '../useSolution'

const { solution, working, failed } = useSolution()

const toggles: { key: keyof Preferences; label: string }[] = [
  { key: 'fewestDays', label: 'Fewer school days' },
  { key: 'avoidEarly', label: 'Avoid before 10:00' },
  { key: 'avoidLate', label: 'Avoid after 18:00' },
  { key: 'fewestGaps', label: 'Shorter gaps' },
  { key: 'moreSeats', label: 'More seats left' },
]

/** While a new answer is on its way, an old one may name groups that no longer exist. */
const options = computed(() => (solution.value?.options ?? []).filter((o) => groups.value.every((g) => g.id in o.picks)))
const shown = ref(6)
const number = computed(() => Math.min(Math.max(1, Number(route.value.detail) || 1), options.value.length))
const opened = computed(() => route.value.detail !== undefined && options.value.length > 0)

const title = computed(() => {
  const total = solution.value?.total ?? 0
  if (!total) return 'Nothing fits everyone yet'
  if (total >= COUNT_LIMIT) return `Over ${COUNT_LIMIT.toLocaleString('en-GB')} options work`
  return total === 1 ? '1 option works for everyone' : `${total.toLocaleString('en-GB')} options work for everyone`
})
const subtitle = computed(() => {
  if (!solution.value?.total) return ''
  const best = solution.value.total > options.value.length ? `These are the best ${options.value.length}, best first.` : 'Best first.'
  return solution.value.exact ? best : `${best} There were too many to rank them all, so a slightly better one may exist.`
})

// On a phone an option opens like a new page, so start at its top.
watch(opened, async (now) => {
  if (window.matchMedia('(min-width: 60rem)').matches) return
  await nextTick()
  window.scrollTo({ top: 0 })
  if (now) document.getElementById('option-title')?.focus({ preventScroll: true })
})
</script>

<template>
  <section v-if="!groups.length" class="panel stack empty">
    <h1>No results yet</h1>
    <p v-if="!workspace.courses.length">Add the courses you want to bid for, then your group. Results appear here straight away.</p>
    <p v-else-if="!workspace.people.length">Your courses are saved. Next, add the people who are bidding.</p>
    <p v-else>Nobody has picked a course yet. Tick at least one course for someone.</p>
    <AppButton kind="primary" class="start" :href="linkTo(workspace.courses.length ? 'people' : 'courses')">
      {{ workspace.courses.length ? 'Go to people' : 'Add courses' }}
    </AppButton>
  </section>

  <section v-else-if="failed" class="panel stack">
    <h1>Something went wrong while finding options</h1>
    <p>Your plan is safe. Reload the page to try again.</p>
  </section>

  <div v-else-if="!solution" class="stack" aria-busy="true">
    <h1>Finding what fits…</h1>
    <div v-for="i in 3" :key="i" class="panel ghost"></div>
  </div>

  <div v-else class="stack-loose" :class="{ opened }" :aria-busy="working">
    <div class="stack intro">
      <div class="stack-tight" role="status">
        <h1>{{ title }}</h1>
        <p v-if="subtitle" class="soft">{{ subtitle }}</p>
      </div>
      <fieldset v-if="options.length">
        <legend class="visually-hidden">What matters to your group</legend>
        <div class="row">
          <label v-for="t in toggles" :key="t.key" class="toggle">
            <input v-model="preferences[t.key]" type="checkbox" />{{ t.label }}
          </label>
        </div>
      </fieldset>
    </div>

    <NoOptions v-if="solution.diagnosis" :diagnosis="solution.diagnosis" />

    <div v-if="options.length" class="split">
      <div class="list stack-tight">
        <OptionCard v-for="(o, i) in options.slice(0, Math.max(shown, number))" :key="i" :option="o" :number="i + 1" :current="number === i + 1" />
        <AppButton v-if="options.length > Math.max(shown, number)" @click="shown = Math.max(shown, number) + 12">Show more options</AppButton>
      </div>
      <OptionDetail class="detail" :option="options[number - 1]" :number="number" :count="options.length" />
    </div>

    <WhyNot class="why" :verdicts="solution.verdicts" />
  </div>
</template>

<style scoped>
.empty { max-width: 40rem; }
.start { justify-self: start; }
.ghost { height: 8rem; animation: pulse 1.2s ease-in-out infinite alternate; }
@keyframes pulse { to { opacity: 0.45; } }
.toggle { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--tap); padding: var(--s1) var(--s3); background: var(--paper); border: 1.5px solid var(--line-strong); border-radius: var(--r-control); font-size: var(--text-sm); font-weight: 600; cursor: pointer; }
.toggle:has(input:checked) { border-color: var(--ink); }
.toggle:has(input:focus-visible) { outline: 3px solid var(--ink); outline-offset: 2px; }
.toggle input { width: 1.125rem; height: 1.125rem; margin: 0; accent-color: var(--ink); outline: none; }
.split { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); align-items: start; }
@media (max-width: 59.99rem) {
  .detail { display: none; }
  .opened .detail { display: grid; }
  .opened .list, .opened fieldset, .opened .why { display: none; }
  /* The page heading stays for screen readers. */
  .opened .intro { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
}
@media (min-width: 60rem) {
  .split { grid-template-columns: minmax(0, 24rem) minmax(0, 1fr); }
}
</style>
