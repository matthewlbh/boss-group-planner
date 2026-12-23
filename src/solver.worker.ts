import { solve } from './core/solve'

self.onmessage = ({ data }: MessageEvent<{ id: number; workspace: Parameters<typeof solve>[0]; prefs: Parameters<typeof solve>[1] }>) => {
  self.postMessage({ id: data.id, solution: solve(data.workspace, data.prefs) })
}
