import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { bidGroups } from './core/problem'
import { defaultPreferences, type Preferences } from './core/ranking'
import { readWorkspace } from './core/share'
import type { Person, Workspace } from './core/types'
import { emptyWorkspace } from './core/workspace'

const KEY = 'boss-group-planner'
const PREFS_KEY = `${KEY}:preferences`

function load<T>(key: string, read: (x: unknown) => T, fallback: T): T {
  try {
    const saved = localStorage.getItem(key)
    return saved ? read(JSON.parse(saved)) : fallback
  } catch {
    return fallback
  }
}

/** False when the browser refuses to store data, for example in some private windows. */
export const canSave = ref(true)
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    canSave.value = true
  } catch {
    canSave.value = false
  }
}

/** Always replaced, never edited in place. That makes undo a matter of keeping the old value. */
export const workspace = shallowRef<Workspace>(load(KEY, readWorkspace, emptyWorkspace()))
export const preferences = reactive<Preferences>(
  load(PREFS_KEY, (x) => ({ ...defaultPreferences, ...(x as Partial<Preferences>) }), { ...defaultPreferences }),
)
watch(workspace, (value) => save(KEY, value))
watch(preferences, (value) => save(PREFS_KEY, value))

export const groups = computed(() => bidGroups(workspace.value))
export const courseByCode = (code: string) => workspace.value.courses.find((c) => c.code === code)
export const now = () => new Date().toISOString()

/** Every change to a person goes through here so that merging knows which copy is newer. */
export function editPerson(id: string, change: Partial<Person>) {
  workspace.value = {
    ...workspace.value,
    people: workspace.value.people.map((p) => (p.id === id ? { ...p, ...change, updatedAt: now() } : p)),
  }
}

// Short messages with an optional undo ----------------------------------------

export const toast = ref<{ text: string; undo?: () => void } | null>(null)
let timer = 0
export function say(text: string, undo?: () => void) {
  toast.value = { text, undo }
  window.clearTimeout(timer)
  timer = window.setTimeout(() => (toast.value = null), undo ? 9000 : 5000)
}
export function dismissToast() {
  window.clearTimeout(timer)
  toast.value = null
}

/** Applies a change and offers to undo it, which is kinder than asking "are you sure?". */
export function changeWithUndo(next: Workspace, text: string) {
  const before = workspace.value
  workspace.value = next
  say(text, () => {
    workspace.value = before
    say('Undone.')
  })
  // Undoing after a later edit would throw that edit away, so the offer ends there.
  const stop = watch(workspace, () => {
    stop()
    if (toast.value?.text === text) dismissToast()
  }, { flush: 'sync' })
}
