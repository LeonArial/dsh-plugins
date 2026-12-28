import type {
  Announcement,
  ClientState,
  Complaint,
  Flow,
  Labor,
  Project,
  Violation,
} from '../types.ts'

const PREFIX = '/lanbao-safety'

export interface ApiResult {
  ok: boolean
  state?: ClientState
  error?: string
  code?: string
}

async function request(path: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const response = await fetch(`${PREFIX}${path}`, { cache: 'no-store', ...init })
  return await response.json() as Record<string, unknown>
}

function toResult(payload: Record<string, unknown>): ApiResult {
  return {
    ok: payload.ok === true,
    state: payload.state as ClientState | undefined,
    error: typeof payload.error === 'string' ? payload.error : undefined,
    code: typeof payload.code === 'string' ? payload.code : undefined,
  }
}

async function safe(path: string, init?: RequestInit): Promise<ApiResult> {
  try {
    return toResult(await request(path, init))
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

function json(body: unknown): RequestInit {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }
}

export async function fetchState(): Promise<ApiResult> {
  return safe('/state')
}

export async function saveProject(project: Partial<Project>): Promise<ApiResult> {
  return safe('/projects', json({ project }))
}

export async function deleteProject(id: string): Promise<ApiResult> {
  return safe('/projects/delete', json({ id }))
}

export async function saveLabor(labor: Partial<Labor>): Promise<ApiResult> {
  return safe('/labors', json({ labor }))
}

export async function deleteLabor(id: string): Promise<ApiResult> {
  return safe('/labors/delete', json({ id }))
}

export async function saveViolation(violation: Partial<Violation>): Promise<ApiResult> {
  return safe('/violations', json({ violation }))
}

export async function deleteViolation(id: string): Promise<ApiResult> {
  return safe('/violations/delete', json({ id }))
}

export async function saveComplaint(complaint: Partial<Complaint>): Promise<ApiResult> {
  return safe('/complaints', json({ complaint }))
}

export async function deleteComplaint(id: string): Promise<ApiResult> {
  return safe('/complaints/delete', json({ id }))
}

export async function saveFlow(flow: Partial<Flow>): Promise<ApiResult> {
  return safe('/flows', json({ flow }))
}

export async function deleteFlow(id: string): Promise<ApiResult> {
  return safe('/flows/delete', json({ id }))
}

export async function saveAnnouncement(announcement: Partial<Announcement>): Promise<ApiResult> {
  return safe('/announcements', json({ announcement }))
}

export async function deleteAnnouncement(id: string): Promise<ApiResult> {
  return safe('/announcements/delete', json({ id }))
}

export async function saveSettings(settings: Record<string, unknown>): Promise<ApiResult> {
  return safe('/settings', json({ settings }))
}

export async function exportData(): Promise<string> {
  const response = await fetch(`${PREFIX}/export`, { cache: 'no-store' })
  return await response.text()
}

export async function importData(state: unknown): Promise<ApiResult> {
  return safe('/import', json({ state }))
}