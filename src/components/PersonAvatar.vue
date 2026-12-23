<script setup lang="ts">
import { computed } from 'vue'
import type { Person } from '../core/types'

const props = defineProps<{ person: Pick<Person, 'name' | 'colour'>; withName?: boolean }>()
const initials = computed(() => {
  const words = props.person.name.trim().split(/\s+/)
  const letters = words.length > 1 ? words.slice(0, 2).map((w) => [...w][0]) : [...words[0]].slice(0, 2)
  return letters.join('')
})
</script>

<template>
  <span class="person" :class="`person-${person.colour}`">
    <span class="avatar" :aria-hidden="withName" :role="withName ? undefined : 'img'" :aria-label="withName ? undefined : person.name" :title="person.name">{{ initials }}</span>
    <span v-if="withName" class="name">{{ person.name }}</span>
  </span>
</template>

<style scoped>
.person { display: inline-flex; align-items: center; gap: var(--s2); min-width: 0; }
.avatar {
  flex: none;
  display: grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: var(--r-round);
  background: var(--who);
  color: var(--paper);
  font-size: var(--text-xs);
  font-weight: 700;
  font-stretch: var(--narrow);
}
.name { font-weight: 600; overflow-wrap: anywhere; }
</style>
