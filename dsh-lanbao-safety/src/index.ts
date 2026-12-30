/**
 * 蓝宝安监工作台的宿主半边：本地数据读写与路由。
 * 不包含扫码查人功能。
 */
import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-host-webserver'
import { DATA_DIR, exportState, importState, loadState, mutateState } from './storage.ts'
import { todayString } from './analytics.ts'
import {
  COMPLAINT_STATUS_LABELS,
  COMPLAINT_TYPE_LABELS,
  FLOW_STATUS_LABELS,
  FLOW_TYPE_LABELS,
  PENALTY_LABELS,
  PROJECT_STATUS_LABELS,
  SEVERITY_LABELS,
  VIOLATION_STATUS_LABELS,
} from './types.ts'
import type {
  Announcement,
  ClientState,
  Complaint,
  Flow,
  Labor,
  Project,
  SafetyState,
  Violation,
} from './types.ts'

export const inject = ['webServer']

const PREFIX = '/lanbao-safety'
const MAX_JSON_BYTES = 1024 * 1024
const MAX_IMPORT_BYTES = 32 * 1024 * 1024

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

function isLoopback(address: string | undefined): boolean {
  if (!address) return true
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1'
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  response.end(JSON.stringify(body))
}

async function readRawBody(request: IncomingMessage, maxBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.byteLength
    if (size > maxBytes) throw new HttpError(400, '请求体过大')
    chunks.push(buffer)
  }
  return Buffer.concat(chunks)
}

async function readJsonBody(request: IncomingMessage, maxBytes = MAX_JSON_BYTES): Promise<Record<string, unknown>> {
  const body = await readRawBody(request, maxBytes)
  if (body.length === 0) return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(body.toString('utf8'))
  } catch {
    throw new HttpError(400, '请求体不是合法 JSON')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new HttpError(400, '请求体必须是 JSON 对象')
  }
  return parsed as Record<string, unknown>
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asBool(value: unknown, fallback: boolean): boolean {
  if (value === undefined || value === null) return fallback
  return value === true || value === 'true' || value === 1
}

function asDate(value: unknown): string {
  const text = asString(value).slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : ''
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function nowIso(): string {
  return new Date().toISOString()
}

function toClientState(state: SafetyState, warning: string): ClientState {
  return { ...state, dataDir: DATA_DIR, warning }
}

function upsertProject(state: SafetyState, raw: Record<string, unknown>): Project {
  const id = asString(raw.id)
  const existing = id ? state.projects.find(item => item.id === id) : undefined
  const name = asString(raw.name)
  if (!name) throw new HttpError(400, '项目名称不能为空')
  const statusRaw = asString(raw.status)
  const status: Project['status'] = statusRaw in PROJECT_STATUS_LABELS ? statusRaw as Project['status'] : 'active'
  const project: Project = {
    id: existing?.id ?? randomUUID(),
    name,
    code: asString(raw.code),
    manager: asString(raw.manager),
    location: asString(raw.location),
    status,
    startDate: asDate(raw.startDate),
    endDate: asDate(raw.endDate),
    createdAt: existing?.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  }
  if (existing) Object.assign(existing, project)
  else state.projects.push(project)
  return project
}

function upsertLabor(state: SafetyState, raw: Record<string, unknown>): Labor {
  const id = asString(raw.id)
  const existing = id ? state.labors.find(item => item.id === id) : undefined
  const name = asString(raw.name)
  if (!name) throw new HttpError(400, '劳务人员姓名不能为空')
  const genderRaw = asString(raw.gender)
  const gender: Labor['gender'] = genderRaw === '男' || genderRaw === '女' ? genderRaw : ''
  const labor: Labor = {
    id: existing?.id ?? randomUUID(),
    name,
    gender,
    age: Math.max(0, Math.round(asNumber(raw.age, existing?.age ?? 0))),
    phone: asString(raw.phone),
    idNumber: asString(raw.idNumber),
    projectId: asString(raw.projectId),
    team: asString(raw.team),
    workType: asString(raw.workType),
    entryDate: asDate(raw.entryDate),
    onSite: asBool(raw.onSite, existing?.onSite ?? true),
    hasQualification: asBool(raw.hasQualification, existing?.hasQualification ?? false),
    qualificationType: asString(raw.qualificationType),
    qualificationNo: asString(raw.qualificationNo),
    qualificationExpiry: asDate(raw.qualificationExpiry),
    medicalPassed: asBool(raw.medicalPassed, existing?.medicalPassed ?? false),
    medicalDate: asDate(raw.medicalDate),
    medicalExpiry: asDate(raw.medicalExpiry),
    examPassed: asBool(raw.examPassed, existing?.examPassed ?? false),
    examScore: Math.min(100, Math.max(0, Math.round(asNumber(raw.examScore, existing?.examScore ?? 0)))),
    examDate: asDate(raw.examDate),
    emergencyContact: asString(raw.emergencyContact),
    notes: asString(raw.notes),
    createdAt: existing?.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  }
  if (existing) Object.assign(existing, labor)
  else state.labors.push(labor)
  return labor
}

function upsertViolation(state: SafetyState, raw: Record<string, unknown>): Violation {
  const id = asString(raw.id)
  const existing = id ? state.violations.find(item => item.id === id) : undefined
  const laborId = asString(raw.laborId)
  const labor = laborId ? state.labors.find(item => item.id === laborId) : undefined
  const laborName = asString(raw.laborName) || labor?.name || ''
  const description = asString(raw.description)
  if (!laborName && !description) throw new HttpError(400, '请填写违章人员或违章描述')
  const severityRaw = asString(raw.severity)
  const severity: Violation['severity'] = severityRaw in SEVERITY_LABELS ? severityRaw as Violation['severity'] : 'general'
  const penaltyRaw = asString(raw.penalty)
  const penalty: Violation['penalty'] = penaltyRaw in PENALTY_LABELS ? penaltyRaw as Violation['penalty'] : 'warning'
  const statusRaw = asString(raw.status)
  const status: Violation['status'] = statusRaw in VIOLATION_STATUS_LABELS ? statusRaw as Violation['status'] : 'open'
  const violation: Violation = {
    id: existing?.id ?? randomUUID(),
    projectId: asString(raw.projectId) || labor?.projectId || '',
    laborId: labor?.id ?? laborId,
    laborName,
    workType: asString(raw.workType) || labor?.workType || '',
    type: asString(raw.type) || 'other',
    description,
    location: asString(raw.location),
    foundDate: asDate(raw.foundDate) || existing?.foundDate || todayString(),
    severity,
    penalty,
    penaltyAmount: Math.max(0, asNumber(raw.penaltyAmount, existing?.penaltyAmount ?? 0)),
    status,
    reporter: asString(raw.reporter) || existing?.reporter || '',
    handler: asString(raw.handler),
    deadline: asDate(raw.deadline),
    closedAt: status === 'closed' ? (existing?.closedAt || nowIso()) : '',
    rectification: asString(raw.rectification),
    createdAt: existing?.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  }
  if (existing) Object.assign(existing, violation)
  else state.violations.push(violation)
  return violation
}

function upsertComplaint(state: SafetyState, raw: Record<string, unknown>): Complaint {
  const id = asString(raw.id)
  const existing = id ? state.complaints.find(item => item.id === id) : undefined
  const title = asString(raw.title)
  if (!title) throw new HttpError(400, '投诉标题不能为空')
  const typeRaw = asString(raw.type)
  const type: Complaint['type'] = typeRaw in COMPLAINT_TYPE_LABELS ? typeRaw as Complaint['type'] : 'other'
  const statusRaw = asString(raw.status)
  const status: Complaint['status'] = statusRaw in COMPLAINT_STATUS_LABELS ? statusRaw as Complaint['status'] : 'pending'
  const complaint: Complaint = {
    id: existing?.id ?? randomUUID(),
    projectId: asString(raw.projectId),
    type,
    title,
    description: asString(raw.description),
    complainant: asString(raw.complainant),
    phone: asString(raw.phone),
    date: asDate(raw.date) || existing?.date || todayString(),
    status,
    handler: asString(raw.handler),
    deadline: asDate(raw.deadline),
    resolution: asString(raw.resolution),
    createdAt: existing?.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  }
  if (existing) Object.assign(existing, complaint)
  else state.complaints.push(complaint)
  return complaint
}

function upsertFlow(state: SafetyState, raw: Record<string, unknown>): Flow {
  const id = asString(raw.id)
  const existing = id ? state.flows.find(item => item.id === id) : undefined
  const title = asString(raw.title)
  if (!title) throw new HttpError(400, '流程标题不能为空')
  const typeRaw = asString(raw.type)
  const type: Flow['type'] = typeRaw in FLOW_TYPE_LABELS ? typeRaw as Flow['type'] : 'other'
  const statusRaw = asString(raw.status)
  const status: Flow['status'] = statusRaw in FLOW_STATUS_LABELS ? statusRaw as Flow['status'] : 'pending'
  const flow: Flow = {
    id: existing?.id ?? randomUUID(),
    projectId: asString(raw.projectId),
    type,
    title,
    applicant: asString(raw.applicant),
    description: asString(raw.description),
    date: asDate(raw.date) || existing?.date || todayString(),
    status,
    deadline: asDate(raw.deadline),
    approver: asString(raw.approver),
    result: asString(raw.result),
    createdAt: existing?.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  }
  if (existing) Object.assign(existing, flow)
  else state.flows.push(flow)
  return flow
}

function upsertAnnouncement(state: SafetyState, raw: Record<string, unknown>): Announcement {
  const id = asString(raw.id)
  const existing = id ? state.announcements.find(item => item.id === id) : undefined
  const title = asString(raw.title)
  if (!title) throw new HttpError(400, '公告标题不能为空')
  const announcement: Announcement = {
    id: existing?.id ?? randomUUID(),
    title,
    content: asString(raw.content),
    date: asDate(raw.date) || existing?.date || todayString(),
    author: asString(raw.author) || state.settings.currentUser,
    pinned: asBool(raw.pinned, existing?.pinned ?? false),
    createdAt: existing?.createdAt ?? nowIso(),
  }
  if (existing) Object.assign(existing, announcement)
  else state.announcements.push(announcement)
  return announcement
}

async function handleRequest(request: IncomingMessage, response: ServerResponse, path: string): Promise<void> {
  if (request.method === 'GET' && path === `${PREFIX}/health`) {
    sendJson(response, 200, { ok: true, plugin: 'dsh-lanbao-safety' })
    return
  }

  if (request.method === 'GET' && path === `${PREFIX}/state`) {
    const { state, warning } = await loadState()
    sendJson(response, 200, { ok: true, state: toClientState(state, warning) })
    return
  }

  if (request.method === 'GET' && path === `${PREFIX}/export`) {
    const content = await exportState()
    response.writeHead(200, {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="lanbao-safety-${todayString()}.json"`,
      'cache-control': 'no-store',
    })
    response.end(content)
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/import`) {
    const body = await readJsonBody(request, MAX_IMPORT_BYTES)
    const state = await importState(body.state)
    sendJson(response, 200, { ok: true, state: toClientState(state, '已导入数据') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/settings`) {
    const body = await readJsonBody(request)
    const raw = asRecord(body.settings)
    const { state } = await mutateState((draft) => {
      const currentUser = asString(raw.currentUser)
      if (currentUser) draft.settings.currentUser = currentUser
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/projects`) {
    const body = await readJsonBody(request)
    const { state, result } = await mutateState(draft => upsertProject(draft, asRecord(body.project)))
    sendJson(response, 200, { ok: true, project: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/projects/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.projects = draft.projects.filter(item => item.id !== id)
      for (const labor of draft.labors) if (labor.projectId === id) labor.projectId = ''
      for (const violation of draft.violations) if (violation.projectId === id) violation.projectId = ''
      for (const complaint of draft.complaints) if (complaint.projectId === id) complaint.projectId = ''
      for (const flow of draft.flows) if (flow.projectId === id) flow.projectId = ''
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/labors`) {
    const body = await readJsonBody(request)
    const { state, result } = await mutateState(draft => upsertLabor(draft, asRecord(body.labor)))
    sendJson(response, 200, { ok: true, labor: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/labors/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.labors = draft.labors.filter(item => item.id !== id)
      for (const violation of draft.violations) if (violation.laborId === id) violation.laborId = ''
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/violations`) {
    const body = await readJsonBody(request)
    const { state, result } = await mutateState(draft => upsertViolation(draft, asRecord(body.violation)))
    sendJson(response, 200, { ok: true, violation: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/violations/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.violations = draft.violations.filter(item => item.id !== id)
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/complaints`) {
    const body = await readJsonBody(request)
    const { state, result } = await mutateState(draft => upsertComplaint(draft, asRecord(body.complaint)))
    sendJson(response, 200, { ok: true, complaint: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/complaints/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.complaints = draft.complaints.filter(item => item.id !== id)
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/flows`) {
    const body = await readJsonBody(request)
    const { state, result } = await mutateState(draft => upsertFlow(draft, asRecord(body.flow)))
    sendJson(response, 200, { ok: true, flow: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/flows/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.flows = draft.flows.filter(item => item.id !== id)
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/announcements`) {
    const body = await readJsonBody(request)
    const { state, result } = await mutateState(draft => upsertAnnouncement(draft, asRecord(body.announcement)))
    sendJson(response, 200, { ok: true, announcement: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/announcements/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.announcements = draft.announcements.filter(item => item.id !== id)
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  sendJson(response, 404, { ok: false, error: '未知路径' })
}

export function apply(ctx: Context): void {
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'prefix',
        path: PREFIX,
        handler: async (request, response) => {
          if (!isLoopback(request.socket.remoteAddress)) {
            sendJson(response, 403, { ok: false, error: '只允许本机访问' })
            return
          }
          const url = new URL(request.url ?? '/', 'http://dsh.local')
          try {
            await handleRequest(request, response, url.pathname)
          } catch (error) {
            if (error instanceof HttpError) {
              sendJson(response, error.status, { ok: false, code: 'bad_request', error: error.message })
              return
            }
            sendJson(response, 200, {
              ok: false,
              code: 'server_error',
              error: error instanceof Error ? error.message : String(error),
            })
          }
        },
      }),
    'lanbao-safety: host routes',
  )
}