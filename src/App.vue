<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import AppButton from './components/AppButton.vue'
import AppStepper from './components/AppStepper.vue'
import HowDialog from './components/HowDialog.vue'
import ShareDialog from './components/ShareDialog.vue'
import ToastHost from './components/ToastHost.vue'
import { plural } from './core/time'
import { emptyWorkspace } from './core/workspace'
import { go, route, steps } from './router'
import { canSave, changeWithUndo, groups, workspace } from './store'
import CoursesView from './views/CoursesView.vue'
import PeopleView from './views/PeopleView.vue'
import ResultsView from './views/ResultsView.vue'

const views = { courses: CoursesView, people: PeopleView, results: ResultsView }
const open = ref<'share' | 'how' | null>(null)

const summary = computed(() => {
  const { courses, people } = workspace.value
  return {
    courses: courses.length ? `${courses.length} saved` : 'Paste from BOSS',
    people: people.length ? plural(people.length, 'person', 'people') : 'Who and when',
    results: groups.value.length ? 'Ready to see' : 'What fits',
  }
})
const hasPlan = computed(() => workspace.value.courses.length + workspace.value.people.length > 0)

function clearAll() {
  changeWithUndo(emptyWorkspace(), 'Cleared everything on this device.')
  go('courses')
}

watch(() => route.value.step, async (step) => {
  document.title = `${steps.find((s) => s.id === step)!.label} - BOSS Group Planner`
  await nextTick()
  window.scrollTo({ top: 0 })
  document.getElementById('main')?.focus({ preventScroll: true })
})
</script>

<template>
  <a class="skip" href="#main" @click.prevent="($refs.main as HTMLElement).focus()">Skip to content</a>
  <header class="top">
    <div class="wrap">
      <div class="line">
        <a class="brand" href="#/courses">
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <rect x="2" y="2" width="19" height="19" rx="3" fill="var(--ink)" />
            <rect x="11" y="11" width="19" height="19" rx="3" fill="var(--line-strong)" />
            <rect x="11" y="11" width="10" height="10" fill="var(--marker)" />
          </svg>
          <span>BOSS Group Planner</span>
        </a>
        <div class="tools">
          <AppButton small kind="quiet" @click="open = 'how'">How it works</AppButton>
          <AppButton small @click="open = 'share'">Share</AppButton>
        </div>
      </div>
      <AppStepper :summary="summary" />
    </div>
  </header>

  <main id="main" ref="main" class="wrap" tabindex="-1">
    <p v-if="!canSave" class="note" role="alert">
      This browser is not letting the app save, so a refresh will lose your plan. Use Share to keep a copy.
    </p>
    <component :is="views[route.step]" />
  </main>

  <footer class="wrap small soft">
    <p>Everything stays in your browser. Not connected to BOSS or run by SMU.</p>
    <button v-if="hasPlan" type="button" class="link" @click="clearAll">Clear everything</button>
    <a class="link" href="https://github.com/matthewlbh/boss-group-planner">Source code</a>
  </footer>

  <ShareDialog v-if="open === 'share'" @close="open = null" />
  <HowDialog v-if="open === 'how'" @close="open = null" />
  <ToastHost />
</template>

<style>
#app { display: flex; flex-direction: column; min-height: 100dvh; overflow-x: clip; }
</style>

<style scoped>
.wrap { width: 100%; max-width: var(--page); margin-inline: auto; padding-inline: var(--s4); }
.top { background: var(--paper); }
.line { display: flex; align-items: center; justify-content: space-between; gap: var(--s2); padding-block: var(--s2); }
.brand { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--tap); color: var(--ink); font-weight: 750; line-height: 1.1; text-decoration: none; }
.tools { display: flex; align-items: center; flex: none; }
main { flex: 1; padding-block: var(--s5) 0; }
main:focus { outline: none; }
main > .note { margin-bottom: var(--s4); }
footer { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s5); padding-block: var(--s6) var(--s5); }
footer p { flex: 1 1 20rem; }
footer .link { color: var(--ink-soft); min-height: 1.5rem; }
.skip { position: absolute; left: var(--s4); top: -4rem; z-index: 9; padding: var(--s3); background: var(--marker); color: var(--ink); }
.skip:focus { top: var(--s2); }
@media (min-width: 48rem) { main { padding-top: var(--s6); } }
</style>
