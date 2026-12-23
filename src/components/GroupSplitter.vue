<script setup lang="ts">
import { computed } from 'vue'
import { joinNames } from '../core/time'
import { groups, workspace } from '../store'
import AppButton from './AppButton.vue'
import CourseTag from './CourseTag.vue'
import PersonAvatar from './PersonAvatar.vue'

const shared = computed(() =>
  workspace.value.courses.flatMap((course) => {
    const mine = groups.value.filter((g) => g.course.code === course.code)
    const takers = workspace.value.people.filter((p) => course.code in p.wishes)
    return takers.length > 1 ? [{ course, groups: mine, takers }] : []
  }),
)

// Splitting does not touch updatedAt: it is the organiser's choice, not an edit to the person.
function setGroups(code: string, numbers: Record<string, number>) {
  workspace.value = {
    ...workspace.value,
    people: workspace.value.people.map((p) => (p.id in numbers ? { ...p, wishes: { ...p.wishes, [code]: numbers[p.id] } } : p)),
  }
}
const all = (code: string, pick: (i: number) => number) =>
  setGroups(code, Object.fromEntries(workspace.value.people.filter((p) => code in p.wishes).map((p, i) => [p.id, pick(i)])))
</script>

<template>
  <section v-if="shared.length" class="panel stack" aria-labelledby="split-title">
    <div class="stack-tight">
      <h2 id="split-title">Who wants to be in the same section?</h2>
      <p class="soft">Everyone taking a course stays together unless you split them.</p>
    </div>
    <ul class="courses">
      <li v-for="{ course, groups: own, takers } in shared" :key="course.code" class="stack-tight">
        <div class="spread">
          <div class="row">
            <CourseTag :code="course.code" :colour="course.colour" />
            <span>{{ own.length === 1 ? `${joinNames(takers.map((p) => p.name))} together` : `Split into ${own.length} groups` }}</span>
          </div>
          <AppButton v-if="own.length === 1" small :aria-label="`Split up ${course.code}`" @click="all(course.code, (i) => i + 1)">Split up</AppButton>
          <AppButton v-else small :aria-label="`Put everyone together for ${course.code}`" @click="all(course.code, () => 1)">Put together</AppButton>
        </div>
        <ul v-if="own.length > 1" class="members">
          <li v-for="p in takers" :key="p.id">
            <PersonAvatar :person="p" with-name />
            <select
              class="input" :value="p.wishes[course.code]" :aria-label="`${course.code} group for ${p.name}`"
              @change="setGroups(course.code, { [p.id]: Number(($event.target as HTMLSelectElement).value) })"
            >
              <option v-for="n in Math.max(takers.length, ...takers.map((t) => t.wishes[course.code]))" :key="n" :value="n">Group {{ n }}</option>
            </select>
          </li>
        </ul>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.courses > li { padding-block: var(--s3); border-top: 1px solid var(--line); }
.courses > li:last-child { padding-bottom: 0; }
.members { display: grid; gap: var(--s2) var(--s5); grid-template-columns: repeat(auto-fill, minmax(min(17rem, 100%), 1fr)); }
.members li { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); }
.members .input { width: 8.5rem; flex: none; }
</style>
