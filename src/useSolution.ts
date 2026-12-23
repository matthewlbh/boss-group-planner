import { onScopeDispose, ref, shallowRef, watch } from 'vue'
import type { Solution } from './core/solve'
import { solve } from './core/solve'
import { preferences, workspace } from './store'

/** Solves in a worker so that the page never freezes, and ignores answers to old questions. */
export function useSolution() {
  const solution = shallowRef<Solution | null>(null)
  const working = ref(false)
  const failed = ref(false)
  let latest = 0
  let worker: Worker | null = null
  try {
    worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    // Very old browsers: solve on the main thread instead.
  }
  if (worker) {
    worker.onmessage = ({ data }) => {
      if (data.id !== latest) return
      solution.value = data.solution
      working.value = false
    }
    worker.onerror = () => {
      failed.value = true
      working.value = false
    }
  }

  watch(
    [workspace, preferences],
    () => {
      const id = ++latest
      failed.value = false
      const plain = JSON.parse(JSON.stringify({ workspace: workspace.value, prefs: preferences }))
      if (!worker) solution.value = solve(plain.workspace, plain.prefs)
      else {
        working.value = true
        worker.postMessage({ id, ...plain })
      }
    },
    { immediate: true },
  )
  onScopeDispose(() => worker?.terminate())
  return { solution, working, failed }
}
