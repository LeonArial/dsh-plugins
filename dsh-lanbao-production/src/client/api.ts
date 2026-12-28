/**
 * 浏览器半边与宿主半边的通信：同源 fetch，业务错误放在 body.ok 里。
 */
import type {
  ChangeOrder,
  ClientState,
  Issue,
  ResourceEntry,
  Subcontractor,
  Task,
} from '../types.ts'
import type { ScheduleField, SchedulePreview } from '../schedule-shared.ts'

const PREFIX = '/lanbao-production'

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

export function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return btoa(binary)
}

export async function fetchState(): Promise<ApiResult> {
  return safe('/state')
}

export async function saveProject(project: Record<string, unknown>): Promise<ApiResult> {
  return safe('/project', json({ project }))
}

export async function saveSettings(settings: Record<string, unknown>): Promise<ApiResult> {
  return safe('/settings', json({ settings }))
}

export interface PreviewResult extends ApiResult {
  preview?: SchedulePreview
}

export async function previewScheduleFile(file: File): Promise<PreviewResult> {
  try {
    const payload = await request('/schedule/preview', json({
      fileName: file.name,
      dataBase64: toBase64(await file.arrayBuffer()),
    }))
    return { ...toResult(payload), preview: payload.preview as SchedulePreview | undefined }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export interface ImportScheduleResult extends ApiResult {
  imported?: number
  warnings?: string[]
}

export async function importScheduleFile(
  file: File,
  mapping: Record<ScheduleField, number | null>,
  mode: 'replace' | 'append',
  sheetName: string,
  headerRow: number,
): Promise<ImportScheduleResult> {
  try {
    const payload = await request('/schedule/import', json({
      fileName: file.name,
      dataBase64: toBase64(await file.arrayBuffer()),
      mapping,
      mode,
      sheetName,
      headerRow,
    }))
    return {
      ...toResult(payload),
      imported: typeof payload.imported === 'number' ? payload.imported : undefined,
      warnings: Array.isArray(payload.warnings) ? payload.warnings.map(String) : [],
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export async function downloadTemplate(): Promise<void> {
  const response = await fetch(`${PREFIX}/schedule/template`, { cache: 'no-store' })
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'production-schedule-template.csv'
  link.click()
  URL.revokeObjectURL(url)
}

export async function saveTask(task: Partial<Task>): Promise<ApiResult> {
  return safe('/tasks', json({ task }))
}

export async function deleteTask(id: string): Promise<ApiResult> {
  return safe('/tasks/delete', json({ id }))
}

export async function saveIssue(issue: Partial<Issue>): Promise<ApiResult> {
  return safe('/issues', json({ issue }))
}

export async function deleteIssue(id: string): Promise<ApiResult> {
  return safe('/issues/delete', json({ id }))
}

export async function saveResource(resource: Partial<ResourceEntry>): Promise<ApiResult> {
  return safe('/resources', json({ resource }))
}

export async function deleteResource(id: string): Promise<ApiResult> {
  return safe('/resources/delete', json({ id }))
}

export async function saveSubcontractor(subcontractor: Partial<Subcontractor>): Promise<ApiResult> {
  return safe('/subcontractors', json({ subcontractor }))
}

export async function deleteSubcontractor(id: string): Promise<ApiResult> {
  return safe('/subcontractors/delete', json({ id }))
}

export async function evaluateSubcontractor(
  subcontractorId: string,
  evaluation: Record<string, unknown>,
): Promise<ApiResult> {
  return safe('/subcontractors/evaluate', json({ subcontractorId, evaluation }))
}

export async function deleteEvaluation(subcontractorId: string, evaluationId: string): Promise<ApiResult> {
  return safe('/subcontractors/evaluations/delete', json({ subcontractorId, evaluationId }))
}

export async function saveChange(change: Partial<ChangeOrder>): Promise<ApiResult> {
  return safe('/changes', json({ change }))
}

export async function deleteChange(id: string): Promise<ApiResult> {
  return safe('/changes/delete', json({ id }))
}

export async function testFeishu(text?: string): Promise<ApiResult> {
  return safe('/feishu/test', json({ text }))
}

export interface DigestResult extends ApiResult {
  digest?: { text: string; high: number; medium: number; low: number; total: number }
}

export async function sendDigest(): Promise<DigestResult> {
  try {
    const payload = await request('/feishu/digest', { method: 'POST' })
    return { ...toResult(payload), digest: payload.digest as DigestResult['digest'] }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export async function exportData(): Promise<string> {
  const response = await fetch(`${PREFIX}/export`, { cache: 'no-store' })
  return await response.text()
}

export async function importData(state: unknown): Promise<ApiResult> {
  return safe('/import', json({ state }))
}