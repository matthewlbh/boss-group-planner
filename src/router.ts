import { computed, ref } from 'vue'

export const steps = [
  { id: 'courses', label: 'Courses' },
  { id: 'people', label: 'People' },
  { id: 'results', label: 'Results' },
] as const
export type StepId = (typeof steps)[number]['id']

/** `#/results/3` -> step "results", detail "3". Unknown routes fall back to the first step. */
export function parseHash(hash: string): { step: StepId; detail?: string } {
  const [step, detail] = hash.replace(/^#\/?/, '').split('/')
  const known = steps.find((s) => s.id === step)
  return known ? { step: known.id, detail: detail || undefined } : { step: 'courses' }
}

const hash = ref(window.location.hash)
window.addEventListener('hashchange', () => (hash.value = window.location.hash))

export const route = computed(() => parseHash(hash.value))
export const linkTo = (step: StepId, detail?: string | number) =>
  `#/${step}${detail === undefined ? '' : `/${detail}`}`
export const go = (step: StepId, detail?: string | number) => {
  window.location.hash = linkTo(step, detail)
}
