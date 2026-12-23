<script setup lang="ts">
import { computed, ref } from 'vue'
import { copyText, download } from '../browser'
import { decodeWorkspace, encodeWorkspace, ShareError, toFile } from '../core/share'
import { joinNames } from '../core/time'
import type { Workspace } from '../core/types'
import { type MergeReport, mergeWorkspaces } from '../core/workspace'
import { changeWithUndo, workspace } from '../store'
import AppButton from './AppButton.vue'
import BaseDialog from './BaseDialog.vue'

const emit = defineEmits<{ close: [] }>()
const hasPlan = computed(() => workspace.value.courses.length + workspace.value.people.length > 0)
const code = computed(() => encodeWorkspace(workspace.value))
const copied = ref<boolean | null>(null)
const copy = async () => (copied.value = await copyText(code.value))

const incoming = ref('')
const error = ref('')
const pending = ref<ReturnType<typeof mergeWorkspaces> | null>(null)

function check(text: string) {
  error.value = ''
  pending.value = null
  try {
    const theirs: Workspace = decodeWorkspace(text)
    if (!theirs.courses.length && !theirs.people.length) throw new ShareError('That plan is empty, so there is nothing to add.')
    pending.value = mergeWorkspaces(workspace.value, theirs)
  } catch (e) {
    error.value = e instanceof ShareError ? e.message : 'That could not be opened.'
  }
}
async function openFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) check(await file.text())
}
const lines = computed(() => {
  if (!pending.value) return []
  const { courses, people } = pending.value
  const line = (verb: string, key: keyof MergeReport) => {
    const names = [...courses[key], ...people[key]]
    return names.length ? [`${verb} ${joinNames(names)}`] : []
  }
  return [...line('Adds', 'added'), ...line('Updates', 'updated'), ...line('Already up to date:', 'unchanged')]
})
const changes = computed(() => pending.value && [pending.value.courses, pending.value.people].some((r) => r.added.length || r.updated.length))

function merge(close: () => void) {
  changeWithUndo(pending.value!.workspace, 'Added to your plan.')
  close()
}
</script>

<template>
  <BaseDialog v-slot="{ close }" title="Share plans" @close="emit('close')">
    <p>
      One person pastes the courses and sends their plan. Friends open it, add themselves, and send theirs back. Adding a plan never makes duplicates.
    </p>

    <section class="stack-tight" aria-labelledby="send-title">
      <h3 id="send-title">Send your plan</h3>
      <template v-if="hasPlan">
        <label class="visually-hidden" for="code">Your plan as a code</label>
        <textarea id="code" class="input code" rows="3" readonly :value="code" @focus="($event.target as HTMLTextAreaElement).select()"></textarea>
        <div class="row">
          <AppButton kind="primary" @click="copy">{{ copied ? 'Copied' : 'Copy code' }}</AppButton>
          <AppButton @click="download(toFile(workspace), 'boss-group-plan.json')">Download as a file</AppButton>
        </div>
        <p v-if="copied === false" class="note small" role="alert">Your browser blocked copying. Tap the code to select it, then copy it yourself.</p>
        <p class="small soft">The code holds everyone's names, courses and busy times. Only send it to people in the group.</p>
      </template>
      <p v-else class="soft">There is nothing to send yet. Add a course or a person first.</p>
    </section>

    <section class="stack-tight receive" aria-labelledby="receive-title">
      <h3 id="receive-title">Add a friend's plan</h3>
      <label class="visually-hidden" for="incoming">Paste a code</label>
      <textarea id="incoming" v-model="incoming" class="input code" rows="3" placeholder="Paste a code starting with BOSS1-" spellcheck="false" autocomplete="off" @input="error = ''; pending = null"></textarea>
      <div v-if="pending" class="note note-ok stack-tight" role="status">
        <ul><li v-for="l in lines" :key="l">{{ l }}</li></ul>
        <div class="row">
          <AppButton v-if="changes" kind="primary" @click="merge(close)">Add to my plan</AppButton>
          <strong v-else>You already have all of this.</strong>
        </div>
      </div>
      <div v-else class="row">
        <AppButton @click="check(incoming)">Check code</AppButton>
        <label class="file">
          <input type="file" accept=".json,.txt,application/json,text/plain" class="visually-hidden" @change="openFile" />
          <span>Choose a file</span>
        </label>
      </div>
      <p v-if="error" class="note note-danger" role="alert">{{ error }}</p>
    </section>
  </BaseDialog>
</template>

<style scoped>
.code { font-size: var(--text-sm); word-break: break-all; resize: vertical; }
.receive { padding-top: var(--s5); border-top: 1px solid var(--line); }
.file { cursor: pointer; }
.file span { display: inline-flex; align-items: center; min-height: var(--tap); padding: var(--s2) var(--s4); border: 1.5px solid var(--line-strong); border-radius: var(--r-control); font-weight: 620; }
.file:hover span { background: var(--desk); }
.file input:focus-visible + span { outline: 3px solid var(--ink); outline-offset: 2px; }
</style>
