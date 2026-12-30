/**
 * 蓝宝生产经理工作台的宿主半边。
 *
 * 负责：本地数据读写、总进度计划 Excel/CSV 解析、逾期与穿插分析所需原始数据、
 * 飞书日报推送。所有路由只服务本机回环地址。
 */
import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-host-webserver'
import { DATA_DIR, exportState, importState, loadState, mutateState } from './storage.ts'
import { REQUIRED_FIELDS, SCHEDULE_FIELDS, buildTemplateCsv, parseSchedule, previewSchedule } from './schedule.ts'
import type { ScheduleField } from './schedule.ts'
import { averageScore, gradeOf, todayString } from './analytics.ts'
import { buildDigest, maskWebhook, nowTime, sendFeishuText } from './feishu.ts'
import { EVAL_DIMENSIONS } from './types.ts'
import type {
  ChangeOrder,
  ClientState,
  EvalDimension,
  Issue,
  ProductionState,
  ProjectInfo,
  ResourceEntry,
  Settings,
  Subcontractor,
  Task,
} from './types.ts'

export const inject = ['webServer']

const PREFIX = '/lanbao-production'
const MAX_JSON_BYTES = 1024 * 1024
const MAX_UPLOAD_BYTES = 32 * 1024 * 1024
const REMINDER_INTERVAL_MS = 30 * 60 * 1000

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

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function asDate(value: unknown): string {
  const text = asString(value).slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : ''
}

function nowIso(): string {
  return new Date().toISOString()
}

function toClientState(state: ProductionState, warning: string): ClientState {
  return {
    schemaVersion: state.schemaVersion,
    project: state.project,
    tasks: state.tasks,
    issues: state.issues,
    resources: state.resources,
    subcontractors: state.subcontractors,
    changes: state.changes,
    settings: {
      ...state.settings,
      feishu: { ...state.settings.feishu, webhook: maskWebhook(state.settings.feishu.webhook) },
    },
    scheduleMeta: state.scheduleMeta,
    dataDir: DATA_DIR,
    warning,
  }
}

function normalizeLookup(value: string): string {
  return value.replace(/\s+/g, '').toLowerCase()
}

function resolvePredecessors(state: ProductionState, rawText: string, currentId: string | null): string[] {
  if (!rawText) return []
  const tokens = rawText.split(/[，,、;；\s]+/).map(token => token.trim()).filter(Boolean)
  const ids = new Set<string>()
  for (const token of tokens) {
    const key = normalizeLookup(token)
    let match = state.tasks.find(task => task.id !== currentId && normalizeLookup(task.wbsCode) === key)
      ?? state.tasks.find(task => task.id !== currentId && normalizeLookup(task.name) === key)
    if (!match) {
      match = state.tasks.find(task =>
        task.id !== currentId && key.length >= 2 && normalizeLookup(task.name).includes(key))
    }
    if (match) ids.add(match.id)
  }
  return [...ids]
}

function upsertSubcontractor(state: ProductionState, raw: Record<string, unknown>): Subcontractor {
  const id = asString(raw.id)
  const existing = id ? state.subcontractors.find(item => item.id === id) : undefined
  const name = asString(raw.name)
  if (!name) throw new HttpError(400, '分包单位名称不能为空')
  const statusRaw = asString(raw.status)
  const status: Subcontractor['status'] = statusRaw === 'paused' || statusRaw === 'blacklist' ? statusRaw : 'active'

  if (existing) {
    existing.name = name
    existing.specialty = asString(raw.specialty)
    existing.contact = asString(raw.contact)
    existing.phone = asString(raw.phone)
    existing.contractAmount = Math.max(0, asNumber(raw.contractAmount, existing.contractAmount))
    existing.status = status
    existing.updatedAt = nowIso()
    for (const task of state.tasks) if (task.subcontractorId === existing.id) task.subcontractorName = name
    return existing
  }

  const created: Subcontractor = {
    id: randomUUID(),
    name,
    specialty: asString(raw.specialty),
    contact: asString(raw.contact),
    phone: asString(raw.phone),
    contractAmount: Math.max(0, asNumber(raw.contractAmount, 0)),
    status,
    evaluations: [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  }
  state.subcontractors.push(created)
  return created
}

function upsertTask(state: ProductionState, raw: Record<string, unknown>): Task {
  const id = asString(raw.id)
  const existing = id ? state.tasks.find(item => item.id === id) : undefined
  const name = asString(raw.name)
  if (!name) throw new HttpError(400, '任务名称不能为空')

  const progress = Math.min(100, Math.max(0, Math.round(asNumber(raw.progress, existing?.progress ?? 0))))
  let actualStart = asDate(raw.actualStart)
  let actualEnd = asDate(raw.actualEnd)
  const today = todayString()
  if (progress > 0 && !actualStart) actualStart = today
  if (progress >= 100 && !actualEnd) actualEnd = today

  const subcontractorId = asString(raw.subcontractorId)
  const subcontractor = subcontractorId ? state.subcontractors.find(item => item.id === subcontractorId) : undefined
  const predecessors = raw.predecessors !== undefined ? asString(raw.predecessors) : existing?.predecessors ?? ''
  const taskId = existing?.id ?? randomUUID()

  const task: Task = {
    id: taskId,
    wbsCode: asString(raw.wbsCode) || existing?.wbsCode || '',
    name,
    area: asString(raw.area),
    discipline: asString(raw.discipline),
    planStart: asDate(raw.planStart),
    planEnd: asDate(raw.planEnd),
    actualStart,
    actualEnd,
    progress,
    predecessors,
    predecessorIds: resolvePredecessors(state, predecessors, taskId),
    owner: asString(raw.owner),
    subcontractorId: subcontractor?.id ?? '',
    subcontractorName: subcontractor?.name ?? '',
    milestone: raw.milestone === true || raw.milestone === 'true',
    weight: Math.max(0, Math.min(1000, asNumber(raw.weight, existing?.weight ?? 1))),
    notes: asString(raw.notes),
    sourceRow: existing?.sourceRow ?? 0,
    createdAt: existing?.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  }

  if (existing) Object.assign(existing, task)
  else state.tasks.push(task)
  return task
}

function upsertIssue(state: ProductionState, raw: Record<string, unknown>): Issue {
  const id = asString(raw.id)
  const existing = id ? state.issues.find(item => item.id === id) : undefined
  const title = asString(raw.title)
  if (!title) throw new HttpError(400, '问题标题不能为空')
  const type = asString(raw.type) === 'quality' ? 'quality' : 'safety'
  const severityRaw = asString(raw.severity)
  const severity: Issue['severity'] = severityRaw === 'low' || severityRaw === 'high' || severityRaw === 'critical' ? severityRaw : 'medium'
  const statusRaw = asString(raw.status)
  const status: Issue['status'] = statusRaw === 'rectifying' || statusRaw === 'closed' ? statusRaw : 'open'

  const issue: Issue = {
    id: existing?.id ?? randomUUID(),
    type,
    title,
    description: asString(raw.description),
    location: asString(raw.location),
    severity,
    assignee: asString(raw.assignee),
    subcontractorId: asString(raw.subcontractorId),
    taskId: asString(raw.taskId),
    foundDate: asDate(raw.foundDate) || existing?.foundDate || todayString(),
    deadline: asDate(raw.deadline),
    status,
    closedAt: status === 'closed' ? (existing?.closedAt || nowIso()) : '',
    rectification: asString(raw.rectification),
    createdAt: existing?.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  }
  if (existing) Object.assign(existing, issue)
  else state.issues.push(issue)
  return issue
}

function upsertResource(state: ProductionState, raw: Record<string, unknown>): ResourceEntry {
  const id = asString(raw.id)
  const existing = id ? state.resources.find(item => item.id === id) : undefined
  const name = asString(raw.name)
  if (!name) throw new HttpError(400, '资源名称不能为空')
  const typeRaw = asString(raw.type)
  const type: ResourceEntry['type'] = typeRaw === 'labor' || typeRaw === 'machinery' ? typeRaw : 'material'
  const statusRaw = asString(raw.status)
  const status: ResourceEntry['status'] = statusRaw === 'ordered' || statusRaw === 'partial' || statusRaw === 'arrived' || statusRaw === 'delayed'
    ? statusRaw
    : 'planned'
  let actualDate = asDate(raw.actualDate)
  if ((status === 'arrived' || status === 'partial') && !actualDate) actualDate = todayString()

  const resource: ResourceEntry = {
    id: existing?.id ?? randomUUID(),
    type,
    name,
    spec: asString(raw.spec),
    unit: asString(raw.unit),
    plannedQty: Math.max(0, asNumber(raw.plannedQty, 0)),
    actualQty: Math.max(0, asNumber(raw.actualQty, 0)),
    plannedDate: asDate(raw.plannedDate),
    actualDate,
    status,
    supplier: asString(raw.supplier),
    subcontractorId: asString(raw.subcontractorId),
    taskId: asString(raw.taskId),
    owner: asString(raw.owner),
    notes: asString(raw.notes),
    createdAt: existing?.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  }
  if (existing) Object.assign(existing, resource)
  else state.resources.push(resource)
  return resource
}

function upsertChange(state: ProductionState, raw: Record<string, unknown>): ChangeOrder {
  const id = asString(raw.id)
  const existing = id ? state.changes.find(item => item.id === id) : undefined
  const title = asString(raw.title)
  if (!title) throw new HttpError(400, '签证变更标题不能为空')
  const typeRaw = asString(raw.type)
  const type: ChangeOrder['type'] = typeRaw === 'change' ? 'change' : 'visa'
  const statusRaw = asString(raw.status)
  const status: ChangeOrder['status'] =
    statusRaw === 'submitted' || statusRaw === 'approved' || statusRaw === 'rejected' || statusRaw === 'settled'
      ? statusRaw
      : 'draft'

  const change: ChangeOrder = {
    id: existing?.id ?? randomUUID(),
    type,
    code: asString(raw.code),
    title,
    reason: asString(raw.reason),
    amount: asNumber(raw.amount, 0),
    status,
    submittedDate: asDate(raw.submittedDate) || (status !== 'draft' && !existing?.submittedDate ? todayString() : existing?.submittedDate ?? ''),
    deadline: asDate(raw.deadline),
    approvedDate: asDate(raw.approvedDate),
    impactDays: Math.round(asNumber(raw.impactDays, 0)),
    taskId: asString(raw.taskId),
    subcontractorId: asString(raw.subcontractorId),
    notes: asString(raw.notes),
    createdAt: existing?.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  }
  if (existing) Object.assign(existing, change)
  else state.changes.push(change)
  return change
}

function addEvaluation(state: ProductionState, raw: Record<string, unknown>): Subcontractor {
  const subcontractorId = asString(raw.subcontractorId)
  const sub = state.subcontractors.find(item => item.id === subcontractorId)
  if (!sub) throw new HttpError(400, '分包单位不存在')
  const scoresRaw = asRecord(raw.scores)
  const scores = {} as Record<EvalDimension, number>
  for (const key of EVAL_DIMENSIONS) {
    scores[key] = Math.min(100, Math.max(0, Math.round(asNumber(scoresRaw[key], 80))))
  }
  const total = averageScore(scores)
  const grade = gradeOf(total, scores)
  sub.evaluations.push({
    id: randomUUID(),
    period: asString(raw.period) || `${new Date().getFullYear()}-${new Date().getMonth() + 1}`,
    date: asDate(raw.date) || todayString(),
    scores,
    total,
    grade,
    evaluator: asString(raw.evaluator),
    notes: asString(raw.notes),
  })
  sub.updatedAt = nowIso()
  return sub
}

async function maybeSendDaily(): Promise<void> {
  const { state } = await loadState()
  const { feishu } = state.settings
  if (!feishu.enabled || !feishu.webhook) return
  const today = todayString()
  if (feishu.lastSentDate === today) return
  if (nowTime() < feishu.reminderTime) return
  const digest = buildDigest(state, today)
  try {
    await sendFeishuText(feishu.webhook, digest.text)
    await mutateState((draft) => {
      draft.settings.feishu.lastSentDate = today
      draft.settings.feishu.lastError = ''
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await mutateState((draft) => {
      draft.settings.feishu.lastError = message
    })
  }
}

async function handleRequest(request: IncomingMessage, response: ServerResponse, path: string, url: URL): Promise<void> {
  if (request.method === 'GET' && path === `${PREFIX}/health`) {
    sendJson(response, 200, { ok: true, plugin: 'dsh-lanbao-production' })
    return
  }

  if (request.method === 'GET' && path === `${PREFIX}/state`) {
    const { state, warning } = await loadState()
    sendJson(response, 200, { ok: true, state: toClientState(state, warning) })
    return
  }

  if (request.method === 'GET' && path === `${PREFIX}/schedule/template`) {
    response.writeHead(200, {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="production-schedule-template.csv"',
      'cache-control': 'no-store',
    })
    response.end(buildTemplateCsv())
    return
  }

  if (request.method === 'GET' && path === `${PREFIX}/export`) {
    const content = await exportState()
    response.writeHead(200, {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="lanbao-production-${todayString()}.json"`,
      'cache-control': 'no-store',
    })
    response.end(content)
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/import`) {
    const body = await readJsonBody(request, MAX_UPLOAD_BYTES)
    const state = await importState(body.state)
    sendJson(response, 200, { ok: true, state: toClientState(state, '已导入数据') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/project`) {
    const body = await readJsonBody(request)
    const raw = asRecord(body.project)
    const { state } = await mutateState((draft) => {
      draft.project = {
        name: asString(raw.name) || draft.project.name || '未命名项目',
        code: asString(raw.code),
        manager: asString(raw.manager),
        address: asString(raw.address),
        startDate: asDate(raw.startDate),
        endDate: asDate(raw.endDate),
        notes: asString(raw.notes),
      }
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/settings`) {
    const body = await readJsonBody(request)
    const raw = asRecord(body.settings)
    const { state } = await mutateState((draft) => {
      const feishuRaw = asRecord(raw.feishu)
      const reminder = asString(feishuRaw.reminderTime)
      if (reminder && !/^\d{2}:\d{2}$/.test(reminder)) throw new HttpError(400, '提醒时间格式应为 HH:MM')
      draft.settings.feishu.enabled = feishuRaw.enabled === true
      if (reminder) draft.settings.feishu.reminderTime = reminder
      const webhook = asString(feishuRaw.webhook)
      if (webhook && !webhook.includes('*')) draft.settings.feishu.webhook = webhook
      if (raw.lookaheadDays !== undefined) {
        draft.settings.lookaheadDays = Math.max(1, Math.min(60, Math.round(asNumber(raw.lookaheadDays, 7))))
      }
      if (raw.deviationThreshold !== undefined) {
        draft.settings.deviationThreshold = Math.max(1, Math.min(60, Math.round(asNumber(raw.deviationThreshold, 10))))
      }
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/schedule/preview`) {
    const body = await readJsonBody(request, MAX_UPLOAD_BYTES)
    const fileName = asString(body.fileName)
    const data = Buffer.from(asString(body.dataBase64), 'base64')
    if (!fileName) throw new HttpError(400, '缺少文件名')
    if (data.byteLength === 0) throw new HttpError(400, '文件内容为空')
    if (data.byteLength > MAX_UPLOAD_BYTES) throw new HttpError(400, '文件超过 32MB')
    const preview = previewSchedule(data, fileName)
    sendJson(response, 200, { ok: true, preview })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/schedule/import`) {
    const body = await readJsonBody(request, MAX_UPLOAD_BYTES)
    const fileName = asString(body.fileName)
    const data = Buffer.from(asString(body.dataBase64), 'base64')
    if (!fileName) throw new HttpError(400, '缺少文件名')
    if (data.byteLength === 0) throw new HttpError(400, '文件内容为空')
    const mappingRaw = asRecord(body.mapping)
    const mapping = {} as Record<ScheduleField, number | null>
    for (const field of SCHEDULE_FIELDS) {
      const value = mappingRaw[field]
      mapping[field] = typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null
    }
    for (const field of REQUIRED_FIELDS) {
      if (mapping[field] === null) throw new HttpError(400, `缺少必填字段映射：${field}`)
    }
    const parsed = parseSchedule(data, mapping)
    const mode = asString(body.mode) === 'append' ? 'append' : 'replace'

    const { state, result } = await mutateState((draft) => {
      // 自动补齐分包单位记录
      const byName = new Map(draft.subcontractors.map(sub => [normalizeLookup(sub.name), sub]))
      for (const task of parsed.tasks) {
        const name = task.subcontractorName.trim()
        if (!name) continue
        let sub = byName.get(normalizeLookup(name))
        if (!sub) {
          sub = {
            id: randomUUID(),
            name,
            specialty: '',
            contact: '',
            phone: '',
            contractAmount: 0,
            status: 'active',
            evaluations: [],
            createdAt: nowIso(),
            updatedAt: nowIso(),
          }
          draft.subcontractors.push(sub)
          byName.set(normalizeLookup(name), sub)
        }
        task.subcontractorId = sub.id
        task.subcontractorName = sub.name
      }

      if (mode === 'replace') {
        draft.tasks = parsed.tasks
        for (const issue of draft.issues) issue.taskId = ''
        for (const resource of draft.resources) resource.taskId = ''
        for (const change of draft.changes) change.taskId = ''
      } else {
        draft.tasks.push(...parsed.tasks)
      }
      draft.scheduleMeta = {
        fileName,
        sheetName: asString(body.sheetName),
        importedAt: nowIso(),
        rowCount: parsed.rowCount,
        mode,
      }
      return { imported: parsed.rowCount, warnings: parsed.warnings, mode }
    })

    sendJson(response, 200, { ok: true, ...result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/tasks`) {
    const body = await readJsonBody(request)
    const { state, result } = await mutateState(draft => upsertTask(draft, asRecord(body.task)))
    sendJson(response, 200, { ok: true, task: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/tasks/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.tasks = draft.tasks.filter(task => task.id !== id)
      for (const task of draft.tasks) task.predecessorIds = task.predecessorIds.filter(pred => pred !== id)
      for (const issue of draft.issues) if (issue.taskId === id) issue.taskId = ''
      for (const resource of draft.resources) if (resource.taskId === id) resource.taskId = ''
      for (const change of draft.changes) if (change.taskId === id) change.taskId = ''
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/issues`) {
    const body = await readJsonBody(request)
    const { state, result } = await mutateState(draft => upsertIssue(draft, asRecord(body.issue)))
    sendJson(response, 200, { ok: true, issue: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/issues/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.issues = draft.issues.filter(item => item.id !== id)
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/resources`) {
    const body = await readJsonBody(request)
    const { state, result } = await mutateState(draft => upsertResource(draft, asRecord(body.resource)))
    sendJson(response, 200, { ok: true, resource: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/resources/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.resources = draft.resources.filter(item => item.id !== id)
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/subcontractors`) {
    const body = await readJsonBody(request)
    const { state, result } = await mutateState(draft => upsertSubcontractor(draft, asRecord(body.subcontractor)))
    sendJson(response, 200, { ok: true, subcontractor: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/subcontractors/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.subcontractors = draft.subcontractors.filter(item => item.id !== id)
      for (const task of draft.tasks) {
        if (task.subcontractorId === id) {
          task.subcontractorId = ''
          task.subcontractorName = ''
        }
      }
      for (const issue of draft.issues) if (issue.subcontractorId === id) issue.subcontractorId = ''
      for (const resource of draft.resources) if (resource.subcontractorId === id) resource.subcontractorId = ''
      for (const change of draft.changes) if (change.subcontractorId === id) change.subcontractorId = ''
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/subcontractors/evaluate`) {
    const body = await readJsonBody(request)
    const raw = asRecord(body.evaluation)
    const { state, result } = await mutateState(draft => addEvaluation(draft, {
      ...raw,
      subcontractorId: asString(body.subcontractorId) || asString(raw.subcontractorId),
    }))
    sendJson(response, 200, { ok: true, subcontractor: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/subcontractors/evaluations/delete`) {
    const body = await readJsonBody(request)
    const subcontractorId = asString(body.subcontractorId)
    const evaluationId = asString(body.evaluationId)
    const { state } = await mutateState((draft) => {
      const sub = draft.subcontractors.find(item => item.id === subcontractorId)
      if (sub) sub.evaluations = sub.evaluations.filter(entry => entry.id !== evaluationId)
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/changes`) {
    const body = await readJsonBody(request)
    const { state, result } = await mutateState(draft => upsertChange(draft, asRecord(body.change)))
    sendJson(response, 200, { ok: true, change: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/changes/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.changes = draft.changes.filter(item => item.id !== id)
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/feishu/test`) {
    const body = await readJsonBody(request)
    const { state } = await loadState()
    if (!state.settings.feishu.webhook) throw new HttpError(400, '请先在设置里填写飞书 Webhook')
    const text = asString(body.text) || `【生产经理工作台】连通性测试 ${todayString()} ${nowTime()}`
    await sendFeishuText(state.settings.feishu.webhook, text)
    sendJson(response, 200, { ok: true })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/feishu/digest`) {
    const { state } = await loadState()
    if (!state.settings.feishu.webhook) throw new HttpError(400, '请先在设置里填写飞书 Webhook')
    const today = todayString()
    const digest = buildDigest(state, today)
    try {
      await sendFeishuText(state.settings.feishu.webhook, digest.text)
      const { state: next } = await mutateState((draft) => {
        draft.settings.feishu.lastSentDate = today
        draft.settings.feishu.lastError = ''
      })
      sendJson(response, 200, { ok: true, digest, state: toClientState(next, '') })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      await mutateState((draft) => {
        draft.settings.feishu.lastError = message
      })
      sendJson(response, 200, { ok: false, code: 'feishu_error', error: message, digest })
    }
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
            await handleRequest(request, response, url.pathname, url)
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
    'lanbao-production: host routes',
  )

  ctx.effect(() => {
    const kick = setTimeout(() => {
      void maybeSendDaily().catch(() => undefined)
    }, 60_000)
    const timer = setInterval(() => {
      void maybeSendDaily().catch(() => undefined)
    }, REMINDER_INTERVAL_MS)
    return () => {
      clearTimeout(kick)
      clearInterval(timer)
    }
  }, 'lanbao-production: daily digest')
}