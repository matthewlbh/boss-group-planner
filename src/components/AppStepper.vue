<script setup lang="ts">
import { linkTo, route, steps } from '../router'

defineProps<{ summary: Record<string, string> }>()
</script>

<template>
  <nav aria-label="Steps">
    <ol>
      <li v-for="(step, i) in steps" :key="step.id">
        <a :href="linkTo(step.id)" :aria-current="route.step === step.id ? 'step' : undefined">
          <span class="number">{{ i + 1 }}</span>
          <span class="text">
            <span class="label">{{ step.label }}</span>
            <span class="summary">{{ summary[step.id] }}</span>
          </span>
        </a>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
ol { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--s2); }
a {
  display: flex;
  align-items: center;
  gap: var(--s2);
  height: 100%;
  min-height: var(--tap);
  padding: var(--s2) var(--s3) var(--s3) 0;
  color: var(--ink-soft);
  text-decoration: none;
  border-bottom: 4px solid var(--line);
  transition: border-color var(--smooth);
}
a:hover { border-color: var(--line-strong); }
a[aria-current] { color: var(--ink); border-color: var(--marker); }
.number { font-size: var(--text-xl); font-weight: 750; font-stretch: var(--wide); line-height: 1; }
.text { display: grid; line-height: 1.25; min-width: 0; }
.label { font-weight: 650; }
.summary { font-size: var(--text-xs); }
@media (max-width: 30rem) {
  .summary { display: none; }
}
</style>
