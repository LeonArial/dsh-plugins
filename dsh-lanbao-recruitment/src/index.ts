/**
 * 蓝宝招聘工作台的宿主半边。
 *
 * 负责：本地数据读写、简历解析与匹配、飞书 Webhook 推送、每日跟进提醒。
 * 所有路由只服务本机回环地址，浏览器半边用同源 fetch 调用。
 */
import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-host-webserver'
import {
  DATA_DIR,
  deleteResumeFiles,
  exportState,
  importState,
  loadState,
  mutateState,
  readResumeText,
  saveResumeFile,
  saveResumeText,
} from './storage.ts'
import { extractResumeText, parseResume } from './resume.ts'
import { formatResumeName, matchPositions, scoreResume, uniqueName } from './match.ts'
import { buildDigest, maskWebhook, nowTime, sendFeishuText, todayString } from './feishu.ts'
import { ACTIVE_STAGES, DEFAULT_PROFILE, DIMENSION_KEYS, STAGE_LABELS } from './types.ts'
import type {
  Candidate,
  Channel,
  ClientState,
  Communication,
  Interview,
  Position,
  PositionStatus,
  RecruitmentState,
  Resume,
  Stage,
} from './types.ts'

export const inject = ['webServer']

const PREFIX = '/lanbao-recruitment'
const MAX_JSON_BYTES = 1024 * 1024
const MAX_IMPORT_BYTES = 32 * 1024 * 1024
const MAX_FILE_BYTES = 20 * 1024 * 1024
const REMINDER_INTERVAL_MS = 30 * 60 * 1000
const STAGE_ORDER: readonly Stage[] = ['screening', 'phone', 'first', 'second', 'offer', 'hired']
const STAGE_KEYS = Object.keys(STAGE_LABELS) as Stage[]
const POSITION_STATUSES: readonly PositionStatus[] = ['open', 'paused', 'closed']
const CHANNELS: readonly Channel[] = ['phone', 'wechat', 'email', 'other']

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

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map(item => asString(item)).filter(Boolean)
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function nowIso(): string {
  return new Date().toISOString()
}

function dateOnly(value: unknown): string {
  return asString(value).slice(0, 10)
}

function toClientState(state: RecruitmentState, warning: string): ClientState {
  return {
    schemaVersion: state.schemaVersion,
    positions: state.positions,
    resumes: state.resumes,
    candidates: state.candidates,
    communications: state.communications,
    interviews: state.interviews,
    settings: {
      ...state.settings,
      feishu: { ...state.settings.feishu, webhook: maskWebhook(state.settings.feishu.webhook) },
    },
    dataDir: DATA_DIR,
    warning,
  }
}

function upsertPosition(state: RecruitmentState, raw: Record<string, unknown>): Position {
  const id = asString(raw.id)
  const existing = id ? state.positions.find(item => item.id === id) : undefined
  const title = asString(raw.title)
  if (!title) throw new HttpError(400, '岗位名称不能为空')

  const profileRaw = asRecord(raw.profile)
  const profile = { ...DEFAULT_PROFILE }
  for (const key of DIMENSION_KEYS) {
    profile[key] = Math.max(0, Math.round(asNumber(profileRaw[key], DEFAULT_PROFILE[key])))
  }

  const bankRaw = asRecord(raw.questionBank)
  const statusRaw = asString(raw.status) as PositionStatus
  const position: Position = {
    id: existing?.id ?? randomUUID(),
    title,
    department: asString(raw.department),
    location: asString(raw.location),
    headcount: Math.max(1, Math.round(asNumber(raw.headcount, 1))),
    status: POSITION_STATUSES.includes(statusRaw) ? statusRaw : 'open',
    jdText: asString(raw.jdText),
    keywords: asStringArray(raw.keywords),
    profile,
    questionBank: { first: asStringArray(bankRaw.first), second: asStringArray(bankRaw.second) },
    createdAt: existing?.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  }

  if (existing) Object.assign(existing, position)
  else state.positions.push(position)
  return position
}

function upsertCandidate(state: RecruitmentState, raw: Record<string, unknown>): Candidate {
  const id = asString(raw.id)
  const existing = id ? state.candidates.find(item => item.id === id) : undefined
  const name = asString(raw.name)
  if (!name) throw new HttpError(400, '候选人姓名不能为空')

  const stageRaw = asString(raw.stage) as Stage
  const stage: Stage = STAGE_KEYS.includes(stageRaw) ? stageRaw : 'screening'
  const statusRaw = asString(raw.status)
  const history = existing?.stageHistory ?? []

  const candidate: Candidate = {
    id: existing?.id ?? randomUUID(),
    name,
    phone: asString(raw.phone),
    email: asString(raw.email),
    positionId: asString(raw.positionId) || null,
    resumeId: asString(raw.resumeId) || null,
    source: asString(raw.source),
    stage,
    status: statusRaw === 'paused' || statusRaw === 'archived' ? statusRaw : 'active',
    owner: asString(raw.owner),
    nextFollowUpAt: raw.nextFollowUpAt === undefined ? existing?.nextFollowUpAt ?? '' : dateOnly(raw.nextFollowUpAt),
    lastContactAt: asString(raw.lastContactAt) || existing?.lastContactAt || '',
    notes: asString(raw.notes),
    stageHistory: existing && existing.stage === stage
      ? history
      : [...history, { stage, at: nowIso(), note: existing ? '阶段变更' : '创建' }],
    createdAt: existing?.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  }

  if (existing) Object.assign(existing, candidate)
  else state.candidates.push(candidate)
  return candidate
}

function recomputeResumeMatch(state: RecruitmentState, resume: Resume, text: string): void {
  const parsed = parseResume(text, resume.fileName)
  const position = resume.positionId ? state.positions.find(item => item.id === resume.positionId) ?? null : null
  if (position) {
    const detail = scoreResume(text, position, parsed)
    resume.matchDetail = detail
    resume.matchScore = detail.overall
  } else {
    resume.matchDetail = null
    resume.matchScore = 0
  }

  const matches = matchPositions(text, parsed, state.positions)
  const best = matches.length > 0 && matches[0].detail.overall >= state.settings.autoCategoryThreshold
    ? matches[0]
    : null
  resume.autoCategory = best ? best.position.title : '未分类'
  resume.yearsOfExperience = parsed.yearsOfExperience
  resume.education = parsed.education || resume.education
  if (!resume.candidateName) resume.candidateName = parsed.candidateName
  if (!resume.phone) resume.phone = parsed.phone
  if (!resume.email) resume.email = parsed.email
  resume.updatedAt = nowIso()
}

async function maybeSendDaily(): Promise<void> {
  const { state } = await loadState()
  const { feishu } = state.settings
  if (!feishu.enabled || !feishu.webhook) return

  const today = todayString()
  if (feishu.lastSentDate === today) return
  if (nowTime() < feishu.reminderTime) return

  const digest = buildDigest(state, today)
  if (digest.dueCount === 0 && digest.interviewCount === 0 && digest.offerCount === 0 && digest.newResumeCount === 0) {
    await mutateState((draft) => {
      draft.settings.feishu.lastSentDate = today
      draft.settings.feishu.lastError = ''
    })
    return
  }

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
    sendJson(response, 200, { ok: true, plugin: 'dsh-lanbao-recruitment' })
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
      'content-disposition': `attachment; filename="lanbao-recruitment-${todayString()}.json"`,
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

  if (request.method === 'POST' && path === `${PREFIX}/positions`) {
    const body = await readJsonBody(request)
    const { state, result } = await mutateState(draft => upsertPosition(draft, asRecord(body.position)))
    sendJson(response, 200, { ok: true, position: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/positions/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.positions = draft.positions.filter(item => item.id !== id)
      for (const resume of draft.resumes) if (resume.positionId === id) resume.positionId = null
      for (const candidate of draft.candidates) if (candidate.positionId === id) candidate.positionId = null
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/candidates`) {
    const body = await readJsonBody(request)
    const { state, result } = await mutateState(draft => upsertCandidate(draft, asRecord(body.candidate)))
    sendJson(response, 200, { ok: true, candidate: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/candidates/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.candidates = draft.candidates.filter(item => item.id !== id)
      draft.communications = draft.communications.filter(item => item.candidateId !== id)
      draft.interviews = draft.interviews.filter(item => item.candidateId !== id)
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/parse-file`) {
    const body = await readJsonBody(request, MAX_IMPORT_BYTES)
    const fileName = asString(body.fileName)
    const data = Buffer.from(asString(body.dataBase64), 'base64')
    if (!fileName || data.byteLength === 0) throw new HttpError(400, '缺少文件内容')
    if (data.byteLength > MAX_FILE_BYTES) throw new HttpError(400, '文件超过 20MB')
    const extracted = await extractResumeText(fileName, data)
    sendJson(response, 200, { ok: true, format: extracted.format, text: extracted.text, warning: extracted.warning })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/resumes/import`) {
    const body = await readJsonBody(request, MAX_IMPORT_BYTES)
    const fileName = asString(body.fileName)
    const data = Buffer.from(asString(body.dataBase64), 'base64')
    if (!fileName) throw new HttpError(400, '缺少文件名')
    if (data.byteLength === 0) throw new HttpError(400, '文件内容为空')
    if (data.byteLength > MAX_FILE_BYTES) throw new HttpError(400, '文件超过 20MB')

    const extracted = await extractResumeText(fileName, data)
    const parsed = parseResume(extracted.text, fileName)

    const { state, result } = await mutateState(async (draft) => {
      const matches = matchPositions(extracted.text, parsed, draft.positions)
      const best = matches.length > 0 && matches[0].detail.overall >= draft.settings.autoCategoryThreshold
        ? matches[0]
        : null

      const id = randomUUID()
      const today = todayString()
      const baseName = formatResumeName(draft.settings.resumeNaming, {
        position: best?.position.title ?? '未分类',
        name: parsed.candidateName || '未知',
        date: today,
        source: '导入',
        index: draft.resumes.length + 1,
      })

      const resume: Resume = {
        id,
        fileName,
        displayName: uniqueName(baseName, draft.resumes.map(item => item.displayName)),
        format: extracted.format,
        size: data.byteLength,
        positionId: best?.position.id ?? null,
        autoCategory: best?.position.title ?? '未分类',
        candidateName: parsed.candidateName,
        phone: parsed.phone,
        email: parsed.email,
        yearsOfExperience: parsed.yearsOfExperience,
        education: parsed.education,
        textFile: await saveResumeText(id, extracted.text),
        tags: [],
        matchScore: best?.detail.overall ?? 0,
        matchDetail: best?.detail ?? null,
        warning: extracted.warning,
        importedAt: nowIso(),
        updatedAt: nowIso(),
      }

      draft.resumes.unshift(resume)
      return { resume, preview: extracted.text.slice(0, 2000) }
    })

    sendJson(response, 200, {
      ok: true,
      resume: result.resume,
      preview: result.preview,
      state: toClientState(state, ''),
    })
    return
  }

  if (request.method === 'GET' && path === `${PREFIX}/resumes/text`) {
    const id = url.searchParams.get('id') ?? ''
    try {
      const text = await readResumeText(id)
      sendJson(response, 200, { ok: true, text })
    } catch {
      sendJson(response, 200, { ok: false, code: 'not_found', error: '简历文本不存在或已删除' })
    }
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/resumes/update`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state, result } = await mutateState(async (draft) => {
      const resume = draft.resumes.find(item => item.id === id)
      if (!resume) throw new HttpError(400, '简历不存在')

      if (body.displayName !== undefined) {
        const name = asString(body.displayName)
        if (name) resume.displayName = uniqueName(name, draft.resumes.filter(item => item.id !== id).map(item => item.displayName))
      }
      if (body.candidateName !== undefined) resume.candidateName = asString(body.candidateName)
      if (body.phone !== undefined) resume.phone = asString(body.phone)
      if (body.email !== undefined) resume.email = asString(body.email)
      if (body.tags !== undefined) resume.tags = asStringArray(body.tags)

      let needRecompute = false
      if (body.positionId !== undefined) {
        const positionId = asString(body.positionId)
        resume.positionId = positionId || null
        needRecompute = true
      }
      if (needRecompute) {
        const text = await readResumeText(resume.id)
        recomputeResumeMatch(draft, resume, text)
      }
      resume.updatedAt = nowIso()
      return resume
    })
    sendJson(response, 200, { ok: true, resume: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/resumes/reanalyze`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const all = body.all === true
    const { state, result } = await mutateState(async (draft) => {
      const targets = all ? draft.resumes : draft.resumes.filter(item => item.id === id)
      let updated = 0
      for (const resume of targets) {
        try {
          const text = await readResumeText(resume.id)
          recomputeResumeMatch(draft, resume, text)
          updated += 1
        } catch {
          // 文本文件缺失时跳过该简历
        }
      }
      return updated
    })
    sendJson(response, 200, { ok: true, updated: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/resumes/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState(async (draft) => {
      const resume = draft.resumes.find(item => item.id === id)
      if (!resume) return
      draft.resumes = draft.resumes.filter(item => item.id !== id)
      for (const candidate of draft.candidates) if (candidate.resumeId === id) candidate.resumeId = null
      await deleteResumeFiles(resume.id, resume.format)
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/communications`) {
    const body = await readJsonBody(request)
    const raw = asRecord(body.communication)
    const { state, result } = await mutateState((draft) => {
      const candidateId = asString(raw.candidateId)
      const candidate = draft.candidates.find(item => item.id === candidateId)
      if (!candidate) throw new HttpError(400, '候选人不存在')

      const id = asString(raw.id)
      const existing = id ? draft.communications.find(item => item.id === id) : undefined
      const channelRaw = asString(raw.channel) as Channel
      const record: Communication = {
        id: existing?.id ?? randomUUID(),
        candidateId,
        channel: CHANNELS.includes(channelRaw) ? channelRaw : 'phone',
        startedAt: asString(raw.startedAt) || nowIso(),
        durationSec: Math.max(0, Math.round(asNumber(raw.durationSec, 0))),
        questions: asStringArray(raw.questions),
        notes: asString(raw.notes),
        outcome: asString(raw.outcome),
        nextAction: asString(raw.nextAction),
        nextFollowUpAt: dateOnly(raw.nextFollowUpAt),
        createdAt: existing?.createdAt ?? nowIso(),
      }

      if (existing) Object.assign(existing, record)
      else draft.communications.push(record)

      candidate.lastContactAt = record.startedAt
      if (record.nextFollowUpAt) candidate.nextFollowUpAt = record.nextFollowUpAt
      if (candidate.stage === 'screening') {
        candidate.stage = 'phone'
        candidate.stageHistory.push({ stage: 'phone', at: nowIso(), note: '电话沟通记录' })
      }
      candidate.updatedAt = nowIso()
      return record
    })
    sendJson(response, 200, { ok: true, communication: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/communications/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.communications = draft.communications.filter(item => item.id !== id)
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/interviews`) {
    const body = await readJsonBody(request)
    const raw = asRecord(body.interview)
    const { state, result } = await mutateState((draft) => {
      const candidateId = asString(raw.candidateId)
      const candidate = draft.candidates.find(item => item.id === candidateId)
      if (!candidate) throw new HttpError(400, '候选人不存在')

      const id = asString(raw.id)
      const existing = id ? draft.interviews.find(item => item.id === id) : undefined
      const round: 1 | 2 = raw.round === 2 || raw.round === '2' ? 2 : 1
      const recommendationRaw = asString(raw.recommendation)
      const record: Interview = {
        id: existing?.id ?? randomUUID(),
        candidateId,
        round,
        scheduledAt: asString(raw.scheduledAt),
        interviewer: asString(raw.interviewer),
        questions: asStringArray(raw.questions),
        notes: asString(raw.notes),
        summary: asString(raw.summary),
        scores: asRecord(raw.scores) as Interview['scores'],
        recommendation: recommendationRaw === 'pass' || recommendationRaw === 'hold' || recommendationRaw === 'reject'
          ? recommendationRaw
          : '',
        createdAt: existing?.createdAt ?? nowIso(),
        updatedAt: nowIso(),
      }

      if (existing) Object.assign(existing, record)
      else draft.interviews.push(record)

      const targetStage: Stage = round === 1 ? 'first' : 'second'
      if (STAGE_ORDER.indexOf(candidate.stage) < STAGE_ORDER.indexOf(targetStage)) {
        candidate.stage = targetStage
        candidate.stageHistory.push({ stage: targetStage, at: nowIso(), note: `安排${round === 1 ? '一面' : '二面'}` })
      }
      if (record.scheduledAt) candidate.nextFollowUpAt = record.scheduledAt.slice(0, 10)
      candidate.updatedAt = nowIso()
      return record
    })
    sendJson(response, 200, { ok: true, interview: result, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/interviews/delete`) {
    const body = await readJsonBody(request)
    const id = asString(body.id)
    const { state } = await mutateState((draft) => {
      draft.interviews = draft.interviews.filter(item => item.id !== id)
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
      // UI 回显的是掩码，带 * 时不覆盖真实地址
      if (webhook && !webhook.includes('*')) draft.settings.feishu.webhook = webhook

      if (raw.resumeNaming !== undefined) {
        const naming = asString(raw.resumeNaming)
        if (naming) draft.settings.resumeNaming = naming
      }
      if (raw.autoCategoryThreshold !== undefined) {
        draft.settings.autoCategoryThreshold = Math.min(95, Math.max(0, Math.round(asNumber(raw.autoCategoryThreshold, 40))))
      }
    })
    sendJson(response, 200, { ok: true, state: toClientState(state, '') })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/feishu/test`) {
    const body = await readJsonBody(request)
    const { state } = await loadState()
    if (!state.settings.feishu.webhook) throw new HttpError(400, '请先在设置里填写飞书 Webhook')
    const text = asString(body.text) || `【招聘工作台】连通性测试 ${todayString()} ${nowTime()}`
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
    'lanbao-recruitment: host routes',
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
  }, 'lanbao-recruitment: daily digest')
}

export { ACTIVE_STAGES }
