<script setup lang="ts">
import { computed } from 'vue'
import { type Picks, sectionOf } from '../core/solver'
import { DAY_SHORT } from '../core/time'
import type { BidGroup } from '../core/problem'

/** The whole group's classes in one small picture, so options can be compared at a glance. */
const props = defineProps<{ groups: BidGroup[]; picks: Picks }>()
const FROM = 8
const TO = 23
const blocks = computed(() =>
  props.groups.flatMap((g) => (sectionOf(g, props.picks)?.classes ?? []).map((c) => ({ ...c, colour: g.course.colour }))),
)
const days = computed(() => [0, 1, 2, 3, 4, 5, 6].filter((d) => d < 5 || blocks.value.some((b) => b.day === d)))
const y = (minutes: number) => Math.min(100, Math.max(0, ((minutes / 60 - FROM) / (TO - FROM)) * 100))
</script>

<template>
  <div class="mini" aria-hidden="true">
    <div v-for="d in days" :key="d" class="day">
      <div class="track">
        <div
          v-for="(b, i) in blocks.filter((x) => x.day === d)" :key="i" class="bit" :class="`course-${b.colour}`"
          :style="{ top: `${y(b.start)}%`, height: `${y(b.end) - y(b.start)}%` }"
        ></div>
      </div>
      <span>{{ DAY_SHORT[d][0] }}</span>
    </div>
  </div>
</template>

<style scoped>
.mini { display: flex; align-self: start; gap: 3px; }
.day { display: grid; gap: 2px; justify-items: center; width: 14px; font-size: 0.6875rem; font-weight: 600; line-height: 1; color: var(--ink-soft); }
.track { position: relative; width: 100%; height: 3.5rem; background: var(--desk); border-radius: 2px; }
.bit { position: absolute; inset-inline: 0; background: var(--pattern); border: 1px solid var(--edge); border-radius: 2px; }
</style>
