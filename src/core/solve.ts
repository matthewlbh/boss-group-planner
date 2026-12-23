import { type Diagnosis, diagnose, explainSections, type Verdict } from './explain'
import type { Preferences } from './ranking'
import { type Ranked, rankOptions } from './solver'
import type { Workspace } from './types'

export interface Solution extends Ranked {
  verdicts: Verdict[]
  diagnosis: Diagnosis | null
}

/** Everything the results screen needs, from one pure call. */
export function solve(workspace: Workspace, prefs: Preferences): Solution {
  return {
    ...rankOptions(workspace, prefs),
    verdicts: explainSections(workspace),
    diagnosis: diagnose(workspace),
  }
}
