<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import AppButton from '../components/AppButton.vue'
import CourseTag from '../components/CourseTag.vue'
import IdeaFigure from '../components/IdeaFigure.vue'
import ManualSection from '../components/ManualSection.vue'
import NextBar from '../components/NextBar.vue'
import ParsePreview from '../components/ParsePreview.vue'
import SectionTable from '../components/SectionTable.vue'
import { parseBoss, type ParseResult } from '../core/parser'
import { formatMoment, plural } from '../core/time'
import { exampleWorkspace, removeCourse } from '../core/workspace'
import { go, linkTo } from '../router'
import { changeWithUndo, now, say, workspace } from '../store'

const text = ref('')
const result = ref<ParseResult | null>(null)
const nothingFound = ref(false)
const adding = ref(false)
const manual = ref<{ course?: string } | null>(null)

const courses = computed(() => workspace.value.courses)
const showPaste = computed(() => !courses.value.length || adding.value)

async function read() {
  const parsed = parseBoss(text.value)
  nothingFound.value = !parsed.courses.length
  if (nothingFound.value) return
  result.value = parsed
  await nextTick()
  document.getElementById('preview-title')?.focus()
  window.scrollTo({ top: 0 })
}
function saved() {
  result.value = null
  text.value = ''
  adding.value = false
  window.scrollTo({ top: 0 })
}
async function pasteMore() {
  adding.value = true
  await nextTick()
  document.getElementById('paste')?.focus()
}
function loadExample() {
  workspace.value = exampleWorkspace(now())
  say('Loaded an example with two people. Clear it from the bottom of any page.')
  go('results')
}
</script>

<template>
  <ParsePreview v-if="result" :result="result" @saved="saved" @back="result = null" />

  <div v-else class="stack-loose">
    <div class="intro" :class="{ fresh: !courses.length }">
      <div class="stack">
        <h1>{{ courses.length ? 'Your courses' : 'Find class sections that work for the whole group' }}</h1>
        <p v-if="!courses.length" class="measure">
          Paste your courses from BOSS, add your friends and when they are busy, and see every combination that fits. Nothing leaves your browser.
        </p>

        <div v-if="showPaste" class="stack">
          <form class="panel stack" @submit.prevent="read">
            <label class="field paste-label" for="paste">Paste from BOSS Course Search</label>
            <p id="paste-help" class="small soft">
              On the Course Search page, select from the course name down to the last section, copy, then paste here. Several courses at once is fine.
            </p>
            <textarea
              id="paste" v-model="text" class="input" rows="7" spellcheck="false" autocomplete="off" autocapitalize="off"
              placeholder="CS102 - Programming Fundamentals II&#10;G1   Course outline: …" aria-describedby="paste-help" @input="nothingFound = false"
            ></textarea>
            <p v-if="nothingFound" class="note note-danger" role="alert">
              {{ text.trim() ? 'No courses or sections were found in that text. Make sure the copied part includes lines starting with G1, CLASS and EXAM.' : 'Paste something first, then try again.' }}
            </p>
            <div class="row">
              <button type="submit" hidden></button>
              <AppButton kind="primary" @click="read">Check what I pasted</AppButton>
              <AppButton @click="manual = {}">Type it in instead</AppButton>
              <AppButton v-if="courses.length" kind="quiet" @click="adding = false">Cancel</AppButton>
            </div>
          </form>
          <p v-if="!courses.length" class="example">
            Just looking? <button type="button" class="link" @click="loadExample">Load example</button>
          </p>
        </div>
        <div v-else class="row">
          <AppButton @click="pasteMore">Paste more courses</AppButton>
          <AppButton @click="manual = {}">Type in a section</AppButton>
        </div>
      </div>
      <IdeaFigure v-if="!courses.length" class="panel idea" />
    </div>

    <ul v-if="courses.length" class="stack">
      <li v-for="c in courses" :key="c.code" class="panel">
        <details>
          <summary>
            <CourseTag :code="c.code" :colour="c.colour" large />
            <span class="about">
              <span class="name">{{ c.title }}</span>
              <span class="small soft">{{ plural(c.sections.length, 'section') }}, seats as of {{ formatMoment(c.pastedAt) }}</span>
            </span>
            <svg class="chevron" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </summary>
          <div class="stack inside">
            <SectionTable :sections="c.sections" :caption="`Sections of ${c.code}`" />
            <div class="row">
              <AppButton small @click="manual = { course: c.code }">Add a section</AppButton>
              <AppButton small kind="danger" @click="changeWithUndo(removeCourse(workspace, c.code), `Removed ${c.code}.`)">Remove {{ c.code }}</AppButton>
            </div>
          </div>
        </details>
      </li>
    </ul>

    <NextBar
      v-if="courses.length && !showPaste" :href="linkTo('people')" label="Next: people" :ready="true"
      :hint="`${plural(courses.length, 'course')} saved`"
    />
  </div>
  <ManualSection v-if="manual" v-bind="manual" @close="manual = null" />
</template>

<style scoped>
.intro { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); }
.paste-label { font-size: var(--text-lg); font-stretch: var(--normal); }
textarea { resize: vertical; font-size: var(--text-sm); line-height: 1.6; white-space: pre; overflow-x: auto; }
.idea { align-self: start; }
summary { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--s1) var(--s3); min-height: var(--tap); cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
.about { display: grid; min-width: 0; }
.name { font-weight: 600; overflow-wrap: anywhere; }
.chevron { transition: transform var(--quick); }
details[open] .chevron { transform: rotate(180deg); }
.inside { margin-top: var(--s4); padding-top: var(--s3); border-top: 1px solid var(--line); }
@media (max-width: 30rem) {
  summary { grid-template-columns: minmax(0, 1fr) auto; }
  summary > :first-child { justify-self: start; }
  .about { grid-column: 1; grid-row: 2; }
  .chevron { grid-column: 2; grid-row: 1; }
}
@media (min-width: 64rem) {
  .fresh { grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: var(--s7); }
  .fresh .idea { margin-top: var(--s4); }
}
</style>
