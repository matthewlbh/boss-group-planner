<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { COURSE_CODE, normaliseCode } from '../core/parser'
import { DAY_LONG, dayOfDate, parseTime } from '../core/time'
import type { Day, Section } from '../core/types'
import { saveCourses } from '../core/workspace'
import { courseByCode, now, say, workspace } from '../store'
import AppButton from './AppButton.vue'
import BaseDialog from './BaseDialog.vue'

const props = defineProps<{ course?: string }>()
const emit = defineEmits<{ close: [] }>()

const known = workspace.value.courses.flatMap((c) => c.sections.flatMap((s) => s.classes))[0]
const newClass = () => ({ day: 0 as Day, start: '', end: '', room: '' })
const form = reactive({
  code: props.course ?? '', title: '', section: '', seats: '' as string | number,
  from: known?.from ?? '', to: known?.to ?? '', classes: [newClass()],
  examDate: '', examStart: '', examEnd: '',
})
const existing = computed(() => courseByCode(normaliseCode(form.code)))
const error = ref('')

function build(): Section | string {
  if (!COURSE_CODE.test(normaliseCode(form.code))) return 'Type a course code with letters then numbers, such as CS102.'
  if (!/^[A-Z]{1,3}\d{1,3}$/i.test(form.section.trim())) return 'Type a section such as G1.'
  if (!form.from || !form.to || form.to < form.from) return 'Choose the first and last day of classes.'
  const classes = form.classes.map((c) => ({ day: c.day, start: parseTime(c.start) ?? -1, end: parseTime(c.end) ?? -1, from: form.from, to: form.to, room: c.room.trim(), instructor: '' }))
  if (classes.some((c) => c.start < 0 || c.end <= c.start)) return 'Each class needs a start time and a later end time.'
  const exam = { start: parseTime(form.examStart) ?? -1, end: parseTime(form.examEnd) ?? -1 }
  const hasExam = form.examDate || form.examStart || form.examEnd
  if (hasExam && (!form.examDate || exam.start < 0 || exam.end <= exam.start)) return 'The exam needs a date, a start time and a later end time. Leave all three empty if there is no exam.'
  return {
    code: form.section.trim().toUpperCase(),
    seats: form.seats === '' ? null : Math.max(0, Math.round(Number(form.seats))),
    classes,
    exams: hasExam ? [{ ...exam, day: dayOfDate(form.examDate), from: form.examDate, to: form.examDate, room: '', instructor: '' }] : [],
  }
}

function save(another: boolean, close: () => void) {
  const section = build()
  error.value = typeof section === 'string' ? section : ''
  if (typeof section === 'string') return
  const code = normaliseCode(form.code)
  const old = existing.value
  const sections = [...(old?.sections ?? []).filter((s) => s.code !== section.code), section]
    .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }))
  workspace.value = saveCourses(workspace.value, [{ code, title: old?.title || form.title.trim(), sections }], now())
  say(`Saved ${code} ${section.code}.`)
  if (!another) return close()
  Object.assign(form, { section: '', seats: '', classes: [newClass()] })
  document.getElementById('manual-section')?.focus()
}
</script>

<template>
  <BaseDialog v-slot="{ close }" title="Type in a section" @close="emit('close')">
    <form class="stack" novalidate @submit.prevent="save(false, close)">
      <div class="two">
        <label class="field">Course code<input v-model="form.code" class="input" placeholder="CS102" autocapitalize="characters" autocomplete="off" /></label>
        <label v-if="!existing" class="field">Course title (optional)<input v-model="form.title" class="input" autocomplete="off" /></label>
        <label class="field">Section<input id="manual-section" v-model="form.section" class="input" placeholder="G1" autocapitalize="characters" autocomplete="off" /></label>
        <label class="field">Seats left (optional)<input v-model="form.seats" class="input" type="number" min="0" inputmode="numeric" /></label>
        <label class="field">First day of classes<input v-model="form.from" class="input" type="date" /></label>
        <label class="field">Last day of classes<input v-model="form.to" class="input" type="date" /></label>
      </div>

      <fieldset v-for="(c, i) in form.classes" :key="i" class="stack-tight">
        <legend><h3>{{ form.classes.length > 1 ? `Class ${i + 1}` : 'Weekly class' }}</h3></legend>
        <div class="times">
          <label class="field">Day<select v-model="c.day" class="input"><option v-for="(d, n) in DAY_LONG" :key="d" :value="n">{{ d }}</option></select></label>
          <label class="field">Starts<input v-model="c.start" class="input" type="time" /></label>
          <label class="field">Ends<input v-model="c.end" class="input" type="time" /></label>
        </div>
        <label class="field">Room (optional)<input v-model="c.room" class="input" autocomplete="off" /></label>
      </fieldset>
      <div class="row">
        <AppButton small @click="form.classes.push(newClass())">Add another weekly class</AppButton>
        <AppButton v-if="form.classes.length > 1" small @click="form.classes.pop()">Remove the last one</AppButton>
      </div>

      <fieldset class="stack-tight">
        <legend><h3>Exam (optional)</h3></legend>
        <div class="times">
          <label class="field">Date<input v-model="form.examDate" class="input" type="date" /></label>
          <label class="field">Starts<input v-model="form.examStart" class="input" type="time" /></label>
          <label class="field">Ends<input v-model="form.examEnd" class="input" type="time" /></label>
        </div>
      </fieldset>

      <p v-if="error" class="note note-danger" role="alert">{{ error }}</p>
      <div class="row">
        <button type="submit" hidden></button>
        <AppButton kind="primary" @click="save(false, close)">Save section</AppButton>
        <AppButton @click="save(true, close)">Save and add another</AppButton>
      </div>
    </form>
  </BaseDialog>
</template>

<style scoped>
.two, .times { display: grid; gap: var(--s3); align-items: end; }
.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.times { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.times > :first-child { grid-column: 1 / -1; }
@media (min-width: 40rem) {
  .times { grid-template-columns: 1.4fr 1fr 1fr; }
  .times > :first-child { grid-column: auto; }
}
</style>
