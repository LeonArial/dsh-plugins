import type { ClientState } from '../types.ts'
import type { ApiResult } from './api.ts'

export type ViewKey =
  | 'dashboard'
  | 'positions'
  | 'resumes'
  | 'candidates'
  | 'communications'
  | 'interviews'
  | 'stats'
  | 'settings'

export interface ModuleProps {
  state: ClientState
  onState: (state: ClientState) => void
  notify: (message: string) => void
  onNavigate: (view: ViewKey, candidateId?: string) => void
  initialCandidateId?: string
}

export function applyResult(
  result: ApiResult,
  props: Pick<ModuleProps, 'onState' | 'notify'>,
  successMessage?: string,
): boolean {
  if (result.ok) {
    if (result.state) props.onState(result.state)
    if (successMessage) props.notify(successMessage)
    return true
  }
  props.notify(result.error ?? '操作失败')
  return false
}