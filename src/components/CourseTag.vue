<script setup lang="ts">
defineProps<{ code: string; colour: number; section?: string; large?: boolean }>()
</script>

<template>
  <span class="tag" :class="[`course-${colour}`, { large }]">
    <span class="spine" aria-hidden="true"></span>
    <span class="code">{{ code }}</span>
    <strong v-if="section">{{ section }}</strong>
  </span>
</template>

<style scoped>
.tag {
  position: relative;
  display: inline-flex;
  align-items: baseline;
  gap: 0.45em;
  padding: 0.2em 0.6em 0.2em calc(8px + 0.5em);
  overflow: hidden;
  background: var(--fill);
  border-radius: var(--r-block);
  font-size: var(--text-sm);
  line-height: 1.4;
  white-space: nowrap;
}
.spine { position: absolute; inset: 0 auto 0 0; width: 8px; background: var(--pattern); }
.code { font-weight: 600; font-stretch: var(--narrow); }
strong { font-weight: 780; font-stretch: var(--wide); }
.large { font-size: var(--text-lg); }
</style>
