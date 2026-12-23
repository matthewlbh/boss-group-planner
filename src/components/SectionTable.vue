<script setup lang="ts">
import { classText, examText, seatsText } from '../core/describe'
import { formatDate } from '../core/time'
import type { Meeting, Section } from '../core/types'

defineProps<{ sections: Section[]; caption: string }>()

const dates = (m: Meeting) => {
  const [from, to] = [formatDate(m.from), formatDate(m.to)]
  // Drop the first year when both are the same: "11 Jan to 18 Apr 2027".
  return from.slice(-4) === to.slice(-4) ? `${from.slice(0, -5)} to ${to}` : `${from} to ${to}`
}
</script>

<template>
  <table class="table" role="table">
    <caption class="visually-hidden">{{ caption }}</caption>
    <thead role="rowgroup">
      <tr role="row"><th role="columnheader" scope="col">Section</th><th role="columnheader" scope="col">Class</th><th role="columnheader" scope="col">Exam</th><th role="columnheader" scope="col">Seats</th></tr>
    </thead>
    <tbody role="rowgroup">
      <tr v-for="s in sections" :key="s.code" role="row">
        <th scope="row" role="rowheader" class="code">{{ s.code }}</th>
        <td role="cell" class="classes">
          <div v-for="(c, i) in s.classes" :key="i">
            <span class="when nums">{{ classText(c) }}</span>
            <span class="soft">{{ [dates(c), c.room, c.instructor].filter(Boolean).join(', ') }}</span>
          </div>
          <span v-if="!s.classes.length" class="soft">No class times found</span>
        </td>
        <td role="cell" class="exam nums">
          <div v-for="(e, i) in s.exams" :key="i"><span class="only-small">Exam: </span>{{ examText(e) }}</div>
          <span v-if="!s.exams.length" class="soft">No exam</span>
        </td>
        <td role="cell" class="seats nums" :class="{ none: s.seats === 0 }">{{ seatsText(s.seats) }}</td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.table .code { font-size: var(--text-lg); font-weight: 780; font-stretch: var(--wide); color: var(--ink); line-height: 1.3; }
.classes > div + div { margin-top: var(--s2); }
.when { display: block; font-weight: 620; }
.seats { white-space: nowrap; }
.none { font-weight: 650; }
.only-small { display: none; }
@media (max-width: 47.99rem) {
  .table, tbody { display: block; }
  thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  tr { display: grid; grid-template-columns: 3.25rem minmax(0, 1fr) auto; gap: 0 var(--s2); padding-block: var(--s3); border-bottom: 1px solid var(--line); }
  tr:last-child { border-bottom: 0; }
  .table th, .table td { padding: 0; border: 0; }
  .classes { grid-column: 2; }
  .seats { grid-column: 3; grid-row: 1; }
  .exam { grid-column: 2 / -1; margin-top: var(--s1); }
  .only-small { display: inline; }
}
@media (min-width: 48rem) {
  .table th:first-child { width: 5rem; }
  .table th:nth-child(3) { width: 13rem; }
  .table th:nth-child(4) { width: 7rem; }
}
</style>
