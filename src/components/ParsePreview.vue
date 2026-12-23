<script setup lang="ts">
import { computed, reactive } from 'vue'
import { COURSE_CODE, normaliseCode, type ParseResult } from '../core/parser'
import { formatMoment, joinNames, plural } from '../core/time'
import { saveCourses } from '../core/workspace'
import { changeWithUndo, courseByCode, now, workspace } from '../store'
import AppButton from './AppButton.vue'
import NextBar from './NextBar.vue'
import SectionTable from './SectionTable.vue'

const props = defineProps<{ result: ParseResult }>()
const emit = defineEmits<{ saved: []; back: [] }>()

// A paste without a heading has no code, so the user fills it in here.
const missing = reactive({ code: '', title: '', tried: false })
const courses = computed(() =>
  props.result.courses.map((c) => (c.code ? c : { ...c, code: normaliseCode(missing.code), title: missing.title.trim(), needsName: true })),
)
const usable = computed(() => courses.value.filter((c) => c.sections.length))
const needsName = computed(() => usable.value.some((c) => 'needsName' in c))
const codeOk = computed(() => !needsName.value || COURSE_CODE.test(normaliseCode(missing.code)))

function save() {
  missing.tried = true
  if (!codeOk.value) return document.getElementById('missing-code')?.focus()
  const names = joinNames(usable.value.map((c) => c.code))
  changeWithUndo(saveCourses(workspace.value, usable.value.map(({ code, title, sections }) => ({ code, title, sections })), now()), `Saved ${names}.`)
  emit('saved')
}
</script>

<template>
  <section class="stack" aria-labelledby="preview-title">
    <div class="stack-tight">
      <h1 id="preview-title" tabindex="-1">Does this look right?</h1>
      <p class="soft">
        Found {{ plural(usable.length, 'course') }} with {{ plural(usable.reduce((n, c) => n + c.sections.length, 0), 'section') }}. Nothing is saved until you confirm.
      </p>
    </div>

    <div v-if="result.unread.length" class="note stack-tight" role="alert">
      <h2 class="course">{{ plural(result.unread.length, 'line') }} could not be read</h2>
      <p class="small">Check whether anything important is missing. The rest is fine to save.</p>
      <ul class="unread small">
        <li v-for="u in result.unread" :key="u.line">
          <span class="soft nums">Line {{ u.line }}</span>
          <div><q>{{ u.text }}</q><br />{{ u.reason }}</div>
        </li>
      </ul>
    </div>

    <article v-for="(c, i) in courses" :key="i" class="panel stack">
      <template v-if="'needsName' in c">
        <p>The course name was not in what you copied. Which course is this?</p>
        <div class="names">
          <label class="field">Course code
            <input id="missing-code" v-model="missing.code" class="input" placeholder="CS102" autocapitalize="characters" autocomplete="off" :aria-invalid="missing.tried && !codeOk" aria-describedby="missing-help" />
          </label>
          <label class="field">Course title (optional)
            <input v-model="missing.title" class="input" autocomplete="off" />
          </label>
        </div>
        <p v-if="missing.tried && !codeOk" id="missing-help" class="note note-danger small" role="alert">Type a course code with letters then numbers, such as CS102.</p>
      </template>
      <h2 v-else class="course">{{ c.code }} <span class="title">{{ c.title }}</span></h2>
      <p v-if="courseByCode(c.code)" class="note small">
        This replaces the {{ c.code }} you saved at {{ formatMoment(courseByCode(c.code)!.pastedAt) }}.
      </p>
      <SectionTable v-if="c.sections.length" :sections="c.sections" :caption="`Sections found for ${c.code || 'this course'}`" />
      <p v-else class="note note-danger small">No sections were found under this course, so it will not be saved.</p>
    </article>

    <NextBar>
      <AppButton @click="emit('back')">Back to text</AppButton>
      <AppButton kind="primary" :disabled="!usable.length" @click="save">Save {{ plural(usable.length, 'course') }}</AppButton>
    </NextBar>
  </section>
</template>

<style scoped>
.course { font-size: var(--text-lg); font-stretch: var(--normal); }
.title { font-weight: 450; }
h1:focus { outline: none; }
.unread { display: grid; gap: var(--s2); max-height: 16rem; overflow-y: auto; }
.unread li { display: grid; grid-template-columns: 4rem minmax(0, 1fr); gap: var(--s2); }
.unread q { font-weight: 600; overflow-wrap: anywhere; }
.names { display: grid; gap: var(--s3); }
@media (min-width: 48rem) { .names { grid-template-columns: 12rem 1fr; } }
</style>
