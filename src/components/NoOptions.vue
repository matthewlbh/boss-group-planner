<script setup lang="ts">
import { applyChange, type Diagnosis, type Suggestion } from '../core/explain'
import { changeWithUndo, now, workspace } from '../store'
import AppButton from './AppButton.vue'

defineProps<{ diagnosis: Diagnosis }>()

function use({ changes }: Suggestion) {
  const next = changes.reduce(applyChange, workspace.value)
  const people = next.people.map((p) => {
    const before = workspace.value.people.find((b) => b.id === p.id)
    return p === before ? p : { ...p, updatedAt: now() }
  })
  changeWithUndo({ ...next, people }, 'Change made. See the new options below.')
}
</script>

<template>
  <section class="panel stack" aria-labelledby="stuck-title">
    <div class="stack-tight">
      <h2 id="stuck-title">What is in the way</h2>
      <p>{{ diagnosis.problem }}</p>
    </div>
    <div v-if="diagnosis.suggestions.length" class="stack-tight">
      <h3>Smallest changes that would help</h3>
      <ul>
        <li v-for="s in diagnosis.suggestions" :key="s.text">
          <span>{{ s.text }}</span>
          <AppButton small :aria-label="`Try this: ${s.text}`" @click="use(s)">Try this</AppButton>
        </li>
      </ul>
    </div>
    <p v-else>
      No one or two changes would fix this. Start by taking a course off someone's list, or by clearing some busy times, then come back here.
    </p>
  </section>
</template>

<style scoped>
li { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); padding-block: var(--s3); border-top: 1px solid var(--line); }
li > :last-child { flex: none; }
</style>
