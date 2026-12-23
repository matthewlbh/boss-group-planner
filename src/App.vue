<script setup lang="ts">
import AppStepper from './components/AppStepper.vue'
import { route, steps } from './router'
</script>

<template>
  <header class="top">
    <div class="wrap">
      <a class="brand" href="#/courses">
        <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
          <rect x="2" y="2" width="19" height="19" rx="3" fill="var(--ink)" />
          <rect x="11" y="11" width="19" height="19" rx="3" fill="var(--line-strong)" />
          <rect x="11" y="11" width="10" height="10" fill="var(--marker)" />
        </svg>
        BOSS Group Planner
      </a>
      <AppStepper :summary="{}" />
    </div>
  </header>
  <main class="wrap">
    <h1>{{ steps.find((s) => s.id === route.step)?.label }}</h1>
  </main>
</template>

<style scoped>
.wrap { max-width: var(--page); margin-inline: auto; padding-inline: var(--s4); }
.top { background: var(--paper); }
.brand { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--tap); color: var(--ink); font-weight: 750; text-decoration: none; }
main { padding-block: var(--s6); }
</style>
