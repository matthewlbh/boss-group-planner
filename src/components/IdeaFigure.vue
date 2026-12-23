<script setup lang="ts">
/** The whole idea of the app in one picture: the section where everybody is free. */
const sections = ['G1', 'G2', 'G3', 'G4']
const people = [
  { person: { name: 'Alex', colour: 0 }, busy: ['', '', 'CCA', ''] },
  { person: { name: 'Sam', colour: 1 }, busy: ['Work', '', '', ''] },
  { person: { name: 'Jo', colour: 2 }, busy: ['', '', '', 'Exam clash'] },
]
import PersonAvatar from './PersonAvatar.vue'
</script>

<template>
  <figure>
    <div class="grid" role="img" aria-label="Example: Alex, Sam and Jo want the same course. Sections G1, G3 and G4 each clash for someone. G2 works for all three.">
      <span></span>
      <strong v-for="(s, i) in sections" :key="s" :class="{ hit: i === 1 }" class="head">{{ s }}</strong>
      <template v-for="(p, row) in people" :key="p.person.name">
        <PersonAvatar :person="p.person" with-name />
        <span v-for="(b, i) in p.busy" :key="i" class="cell" :class="{ busy: b, hit: i === 1, last: row === 2 }">
          <template v-if="b">{{ b }}</template>
          <svg v-else viewBox="0 0 16 16" width="16" height="16"><path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </span>
      </template>
    </div>
    <figcaption>G2 is the one all three can bid for.</figcaption>
  </figure>
</template>

<style scoped>
figure { display: grid; gap: var(--s3); }
.grid { display: grid; grid-template-columns: minmax(4.5rem, auto) repeat(4, minmax(0, 1fr)); column-gap: var(--s1); align-items: stretch; font-size: var(--text-sm); }
.head { padding: var(--s2) 0; text-align: center; font-size: var(--text-lg); font-weight: 780; font-stretch: var(--wide); border-radius: var(--r-control) var(--r-control) 0 0; }
.cell { display: grid; place-items: center; min-height: 3rem; padding: 2px; text-align: center; font-size: var(--text-xs); font-stretch: var(--narrow); line-height: 1.15; border-top: 1px solid var(--line); color: var(--ink-soft); }
.busy { font-weight: 600; color: var(--ink); background: repeating-linear-gradient(135deg, var(--desk) 0 5px, var(--line) 5px 6px); }
.hit { background: var(--marker); color: var(--ink); border-color: var(--marker); }
.last.hit { border-radius: 0 0 var(--r-control) var(--r-control); }
figcaption { font-weight: 600; }
</style>
