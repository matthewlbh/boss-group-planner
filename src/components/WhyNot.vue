<script setup lang="ts">
import { computed } from 'vue'
import type { Verdict } from '../core/explain'
import { classesText } from '../core/describe'
import { joinNames } from '../core/time'
import { groups } from '../store'
import CourseTag from './CourseTag.vue'
import PersonAvatar from './PersonAvatar.vue'

const props = defineProps<{ verdicts: Verdict[] }>()
const rows = computed(() => groups.value.map((group) => {
  const mine = props.verdicts.filter((v) => v.groupId === group.id)
  return {
    group,
    split: groups.value.filter((g) => g.course.code === group.course.code).length > 1,
    works: mine.filter((v) => v.options),
    fine: mine.filter((v) => v.blamedOn),
    out: mine.filter((v) => !v.options && !v.blamedOn).map((v) => ({ ...v, section: group.course.sections.find((s) => s.code === v.code) })),
  }
}))
</script>

<template>
  <section class="panel stack" aria-labelledby="why-title">
    <h2 id="why-title">Why other sections do not work</h2>
    <ul class="courses">
      <li v-for="{ group, split, works, fine, out } in rows" :key="group.id">
        <div class="row">
          <CourseTag :code="group.course.code" :colour="group.course.colour" />
          <PersonAvatar v-for="m in split ? group.members : []" :key="m.id" :person="m" />
          <span>{{ works.length ? `${joinNames(works.map((v) => v.code))} ${works.length === 1 ? 'works' : 'work'}` : 'No section works yet' }}</span>
        </div>
        <p v-if="fine.length">{{ joinNames(fine.map((v) => v.code)) }} {{ fine.length === 1 ? 'is' : 'are' }} fine here. The problem is {{ fine[0].blamedOn }}.</p>
        <p v-else-if="!out.length" class="soft">Every section can be part of an option.</p>
        <ul v-if="out.length" class="out">
          <li v-for="v in out" :key="v.code">
            <strong>{{ v.code }}</strong>
            <div>
              <p v-for="r in v.reasons" :key="r">{{ r }}</p>
              <p v-if="v.section" class="small soft nums">{{ classesText(v.section) }}</p>
            </div>
          </li>
        </ul>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.courses { display: grid; gap: var(--s5); }
.courses > li { display: grid; gap: var(--s2); align-content: start; }
.out li { display: grid; grid-template-columns: 3rem minmax(0, 1fr); gap: var(--s2); padding-block: var(--s2); border-top: 1px solid var(--line); }
.out strong { font-weight: 780; font-stretch: var(--wide); }
@media (min-width: 60rem) { .courses { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s6); } }
</style>
