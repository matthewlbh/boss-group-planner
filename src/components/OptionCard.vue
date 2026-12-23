<script setup lang="ts">
import { computed } from 'vue'
import { highlights } from '../core/describe'
import type { Option } from '../core/solver'
import { linkTo } from '../router'
import { groups, workspace } from '../store'
import CourseTag from './CourseTag.vue'
import MiniWeek from './MiniWeek.vue'
import PersonAvatar from './PersonAvatar.vue'

const props = defineProps<{ option: Option; number: number; current: boolean }>()
const facts = computed(() => highlights(workspace.value, props.option.picks))
/** Names only help when a course is split; otherwise they repeat what is obvious. */
const isSplit = (code: string) => groups.value.filter((g) => g.course.code === code).length > 1
</script>

<template>
  <a class="card" :href="linkTo('results', number)" :aria-current="current">
    <span class="main">
      <span class="title">Option {{ number }}</span>
      <span class="tags">
        <span v-for="g in groups" :key="g.id" class="pick">
          <CourseTag :code="g.course.code" :colour="g.course.colour" :section="option.picks[g.id]" />
          <PersonAvatar v-for="m in isSplit(g.course.code) ? g.members : []" :key="m.id" :person="m" />
        </span>
      </span>
    </span>
    <MiniWeek :groups="groups" :picks="option.picks" />
    <span class="facts small">
      <span v-for="f in facts.good" :key="f" class="good">{{ f }}</span>
      <span v-for="f in facts.watch" :key="f" class="watch">{{ f }}</span>
    </span>
  </a>
</template>

<style scoped>
.card { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--s3); padding: var(--s4); color: inherit; text-decoration: none; background: var(--paper); border: 2px solid transparent; border-radius: var(--r-panel); transition: border-color var(--quick); }
.card:hover { border-color: var(--line-strong); }
.main { display: grid; gap: var(--s2); align-content: start; }
.title { font-size: var(--text-lg); font-weight: 750; font-stretch: var(--wide); line-height: 1.2; }
.tags { display: flex; flex-wrap: wrap; gap: var(--s2); }
.pick { display: inline-flex; align-items: center; gap: 3px; }
.facts { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: var(--s1) var(--s4); }
.facts span { display: inline-flex; align-items: center; gap: var(--s2); }
.facts span::before { content: ''; flex: none; width: 0.55rem; height: 0.55rem; }
.good::before { background: var(--ok); border-radius: var(--r-round); }
.watch::before { background: var(--marker); border: 1.5px solid var(--ink); transform: rotate(45deg); }
@media (min-width: 60rem) {
  .card[aria-current='true'] { border-color: var(--ink); box-shadow: inset 6px 0 0 var(--marker); padding-left: 1.375rem; }
}
</style>
