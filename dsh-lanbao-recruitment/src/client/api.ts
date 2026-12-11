/**
 * 浏览器半边与宿主半边的通信：同源 fetch，业务错误放在 body.ok 里。
 */
import type {
  Candidate,
  ClientState,
  Communication,
  Interview,
  Position,
  Resume,
} from '../types.ts'

const PREFIX = '/lanbao-recruitment'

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

export async function savePosition(position: Partial<Position>): Promise<ApiResult> {
  return safe('/positions', json({ position }))
}

export async function deletePosition(id: string): Promise<ApiResult> {
  return safe('/positions/delete', json({ id }))
}

export async function saveCandidate(candidate: Partial<Candidate>): Promise<ApiResult> {
  return safe('/candidates', json({ candidate }))
}

export async function deleteCandidate(id: string): Promise<ApiResult> {
  return safe('/candidates/delete', json({ id }))
}

export interface ImportResult extends ApiResult {
  resume?: Resume
  preview?: string
}

export async function importResume(file: File): Promise<ImportResult> {
  try {
    const dataBase64 = toBase64(await file.arrayBuffer())
    const payload = await request('/resumes/import', json({ fileName: file.name, dataBase64 }))
    return {
      ...toResult(payload),
      resume: payload.resume as Resume | undefined,
      preview: typeof payload.preview === 'string' ? payload.preview : undefined,
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export interface ParseResult extends ApiResult {
  text?: string
  format?: string
  warning?: string
}

export async function parseFile(file: File): Promise<ParseResult> {
  try {
    const dataBase64 = toBase64(await file.arrayBuffer())
    const payload = await request('/parse-file', json({ fileName: file.name, dataBase64 }))
    return {
      ...toResult(payload),
      text: typeof payload.text === 'string' ? payload.text : '',
      format: typeof payload.format === 'string' ? payload.format : '',
      warning: typeof payload.warning === 'string' ? payload.warning : '',
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export async function fetchResumeText(id: string): Promise<{ ok: boolean; text?: string; error?: string }> {
  try {
    const payload = await request(`/resumes/text?id=${encodeURIComponent(id)}`)
    return {
      ok: payload.ok === true,
      text: typeof payload.text === 'string' ? payload.text : '',
      error: typeof payload.error === 'string' ? payload.error : undefined,
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export interface ResumePatch {
  id: string
  displayName?: string
  positionId?: string
  tags?: string[]
  candidateName?: string
  phone?: string
  email?: string
}

export async function updateResume(patch: ResumePatch): Promise<ApiResult> {
  return safe('/resumes/update', json(patch))
}

export async function reanalyzeResumes(id: string | null): Promise<ApiResult & { updated?: number }> {
  const payload = await safe('/resumes/reanalyze', json(id ? { id } : { all: true }))
  return { ...payload, updated: undefined }
}

export async function deleteResume(id: string): Promise<ApiResult> {
  return safe('/resumes/delete', json({ id }))
}

export async function saveCommunication(communication: Partial<Communication>): Promise<ApiResult> {
  return safe('/communications', json({ communication }))
}

export async function deleteCommunication(id: string): Promise<ApiResult> {
  return safe('/communications/delete', json({ id }))
}

export async function saveInterview(interview: Partial<Interview>): Promise<ApiResult> {
  return safe('/interviews', json({ interview }))
}

export async function deleteInterview(id: string): Promise<ApiResult> {
  return safe('/interviews/delete', json({ id }))
}

export async function saveSettings(settings: Record<string, unknown>): Promise<ApiResult> {
  return safe('/settings', json({ settings }))
}

export async function testFeishu(text?: string): Promise<ApiResult> {
  return safe('/feishu/test', json({ text }))
}

export interface DigestResult extends ApiResult {
  digest?: { text: string; dueCount: number; interviewCount: number; offerCount: number; newResumeCount: number }
}

export async function sendDigest(): Promise<DigestResult> {
  try {
    const payload = await request('/feishu/digest', { method: 'POST' })
    return {
      ...toResult(payload),
      digest: payload.digest as DigestResult['digest'],
    }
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
