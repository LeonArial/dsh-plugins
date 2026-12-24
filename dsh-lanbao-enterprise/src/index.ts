/**
 * 蓝宝企业插件的宿主半边。
 *
 * 负责：
 * - 在系统浏览器完成登录后，用 poll_token 把会话取回客户端；
 * - 把会话 id 写入凭据 LANBAO_ACCESS_TOKEN；
 * - 拉取 bootstrap，写 llm-pi-ai 的网关代理配置；
 * - 给 llm-pi-ai 请求注入 x-litellm-session-id；
 * - 注册设备、提供本地登录/状态路由给浏览器半边调用。
 */
import { randomUUID } from 'node:crypto'
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-host-webserver'
import { CapabilityError, createCapabilities } from './capabilities.ts'
import { createKnowledge } from './knowledge.ts'

interface AuditSession {
  id?: unknown
}

interface AuditEventEnvelope {
  type?: string
  data?: Record<string, unknown>
  /** Session event timestamp in epoch milliseconds. */
  time?: number
}

declare module '@deepseek-ai/cordis' {
  interface Events {
    'llm-pi-ai/request-headers'(
      request: { sessionId?: unknown },
      headers: Headers,
      next: () => Headers,
    ): Headers
    'session/event'(session: AuditSession, event: AuditEventEnvelope): void
  }
}

/** 插件配置；默认指向测试环境。 */
export interface Config {
  serverBaseUrl?: string
}

export const inject = ['webServer']

const PREFIX = '/lanbao-enterprise'
const TOKEN_REF = 'LANBAO_ACCESS_TOKEN'
const DEFAULT_SERVER = 'https://agent-test.cscec8b.com.cn/lanbao-harness'
const MAX_BODY_BYTES = 16 * 1024
const MAX_CAP_BODY_BYTES = 30 * 1024 * 1024
const MAX_AVATAR_BYTES = 2 * 1024 * 1024
/** 登录完成后由 /sso 页面拉起或聚焦桌面客户端的地址。 */
const APP_RETURN_URL = 'dsh://open'

interface CredentialsService {
  resolve(ref: string): Promise<{ value: string } | undefined>
  set(ref: string, value: string): Promise<void>
  unset(ref: string): Promise<void>
}

interface SettingsService {
  update(ns: string, patch: object, expectedRevision?: number): Promise<void>
}

interface ModelGateway {
  base_url: string
  api: string
  api_key_env: string
  models: readonly Record<string, unknown>[]
}

interface BootstrapPayload {
  user: Record<string, unknown>
  model_gateway: ModelGateway
}

interface UserPayload {
  username?: string
  display_name?: string
  dept_name?: string
  roles?: string[]
  is_admin?: boolean
}

interface JsonResult<T> {
  status: number
  body: T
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
    if (size > maxBytes) throw new Error('请求体过大')
    chunks.push(buffer)
  }
  return Buffer.concat(chunks)
}

async function readJsonBodyWithLimit(
  request: IncomingMessage,
  maxBytes: number,
): Promise<Record<string, unknown>> {
  const body = await readRawBody(request, maxBytes)
  if (body.length === 0) return {}
  const parsed: unknown = JSON.parse(body.toString('utf8'))
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('请求体必须是 JSON 对象')
  }
  return parsed as Record<string, unknown>
}

async function readJsonBody(request: IncomingMessage): Promise<Record<string, unknown>> {
  return readJsonBodyWithLimit(request, MAX_BODY_BYTES)
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<JsonResult<T>> {
  const response = await fetch(url, init)
  const body = await response.json().catch(() => ({})) as T
  return { status: response.status, body }
}

function deviceFile(): string {
  return join(homedir(), '.dsh', 'lanbao-enterprise', 'device.json')
}

async function deviceId(): Promise<string> {
  const file = deviceFile()
  try {
    const raw = JSON.parse(await readFile(file, 'utf8')) as { deviceId?: unknown }
    if (typeof raw.deviceId === 'string' && raw.deviceId.length >= 8) return raw.deviceId
  } catch {
    // 首次运行或文件损坏时生成新 id
  }
  const generated = randomUUID()
  try {
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, JSON.stringify({ deviceId: generated }, null, 2), { mode: 0o600 })
    await chmod(file, 0o600)
  } catch {
    // 无法持久化时仍使用本次生成的 id
  }
  return generated
}

function sanitizeSessionId(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const cleaned = value.replace(/[^A-Za-z0-9_-]/g, '-')
  return cleaned.length >= 8 ? cleaned : undefined
}

function textValue(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function objectValue(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
}

function streamDuration(stream: unknown): number | undefined {
  if (!Array.isArray(stream) || stream.length === 0) return undefined
  let first: number | undefined
  let last: number | undefined
  for (const record of stream) {
    const item = objectValue(record)
    if (item === undefined) continue
    const start = typeof item.time === 'number'
      ? item.time
      : typeof item.time0 === 'number' ? item.time0 : undefined
    if (start === undefined || !Number.isFinite(start)) continue
    if (first === undefined) first = start
    if (typeof item.time === 'number') {
      last = item.time
    } else if (Array.isArray(item.dt)) {
      let time = start
      for (const gap of item.dt) {
        if (typeof gap === 'number' && Number.isFinite(gap)) time += gap
      }
      last = time
    } else {
      last = start
    }
  }
  if (first === undefined || last === undefined || last < first) return undefined
  return Math.round(last - first)
}

function createApi(ctx: Context, base: string) {
  const credentials = () => ctx.get('credentials') as CredentialsService | undefined
  const settings = () => ctx.get('settings') as SettingsService | undefined

  async function getToken(): Promise<string | null> {
    const store = credentials()
    if (!store) return null
    const hit = await store.resolve(TOKEN_REF)
    return hit?.value ?? null
  }

  async function fetchBootstrap(token: string): Promise<BootstrapPayload> {
    const result = await fetchJson<BootstrapPayload>(`${base}/api/v1/desktop/bootstrap`, {
      headers: { authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (result.status !== 200 || !result.body.model_gateway) {
      throw new Error(`bootstrap 失败（HTTP ${result.status}）`)
    }
    return result.body
  }

  async function applyBootstrap(token: string): Promise<void> {
    const bootstrap = await fetchBootstrap(token)
    const store = settings()
    if (!store) throw new Error('settings 服务不可用')
    const gateway = bootstrap.model_gateway
    await store.update('llm-pi-ai', {
      providers: {
        lanbao: {
          displayName: '蓝宝',
          api: gateway.api,
          baseURL: gateway.base_url,
          apiKeyEnv: gateway.api_key_env,
          models: gateway.models,
          // LiteLLM 会按“输入 + max_tokens”校验上下文；客户端不带时用它兜底。
          defaultMaxTokens: 8192,
        },
      },
    })
  }

  async function registerDevice(token: string): Promise<number | null> {
    try {
      const id = await deviceId()
      const result = await fetchJson(`${base}/api/v1/devices/register`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          device_id: id,
          os: process.platform,
          app_version: process.env.DSH_CLIENT_VERSION ?? 'unknown',
        }),
      })
      return result.status
    } catch {
      // 网络异常不影响登录
      return null
    }
  }

  async function sendEvents(events: Record<string, unknown>[]): Promise<boolean> {
    const token = await getToken()
    if (!token) return false
    try {
      const result = await fetchJson<{ ok?: boolean }>(`${base}/api/v1/usage/events`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ events }),
        cache: 'no-store',
      })
      return result.status === 200 && result.body.ok === true
    } catch {
      return false
    }
  }

  async function heartbeat(): Promise<void> {
    const token = await getToken()
    if (!token) return
    try {
      const id = await deviceId()
      const result = await fetchJson(`${base}/api/v1/devices/heartbeat`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ device_id: id }),
        cache: 'no-store',
      })
      if (result.status === 401 || result.status === 403) {
        // 会话失效或设备被停用，都清掉本地凭据。
        const store = credentials()
        if (store) await store.unset(TOKEN_REF)
      }
    } catch {
      // 心跳失败下次再试
    }
  }

  async function status(): Promise<Record<string, unknown>> {
    const token = await getToken()
    // 管理后台直链由服务端基址推导，客户端不感知具体部署环境
    const adminUrl = `${base}/admin/`
    if (!token) return { loggedIn: false, admin_url: adminUrl }
    try {
      const result = await fetchJson<UserPayload>(`${base}/api/v1/me`, {
        headers: { authorization: `Bearer ${token}` },
        cache: 'no-store',
      })
      if (result.status === 200) return { loggedIn: true, user: result.body, admin_url: adminUrl }
      if (result.status === 401) return { loggedIn: false, admin_url: adminUrl }
      return { loggedIn: false, admin_url: adminUrl, error: `状态查询失败（HTTP ${result.status}）` }
    } catch (error) {
      return { loggedIn: false, admin_url: adminUrl, error: errorMessage(error) }
    }
  }

  async function startLogin(): Promise<Record<string, unknown>> {
    try {
      const result = await fetchJson<Record<string, unknown>>(
        `${base}/api/v1/auth/desktop/start`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ app_url: APP_RETURN_URL }),
          cache: 'no-store',
        },
      )
      if (result.status !== 200) {
        return { ok: false, error: `登录发起失败（HTTP ${result.status}）` }
      }
      return { ok: true, ...result.body }
    } catch (error) {
      return { ok: false, error: errorMessage(error) }
    }
  }

  async function pollLogin(pollToken: string): Promise<Record<string, unknown>> {
    try {
      const result = await fetchJson<Record<string, unknown>>(
        `${base}/api/v1/auth/desktop/poll`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ poll_token: pollToken }),
          cache: 'no-store',
        },
      )
      if (result.body.status !== 'done') return result.body
      const token = result.body.access_token
      if (typeof token !== 'string' || !token) {
        return { status: 'error', error: '服务端没有返回会话 token' }
      }
      const store = credentials()
      if (!store) return { status: 'error', error: 'credentials 服务不可用' }
      await store.set(TOKEN_REF, token)
      let warning: string | undefined
      try {
        await applyBootstrap(token)
      } catch (error) {
        warning = `模型配置失败：${errorMessage(error)}`
      }
      const registration = await registerDevice(token)
      if (registration === 403) {
        await store.unset(TOKEN_REF)
        return { status: 'error', error: '设备已停用，请联系管理员' }
      }
      if (registration === 401) {
        await store.unset(TOKEN_REF)
        return { status: 'error', error: '登录已失效，请重新登录' }
      }
      return { status: 'done', user: result.body.user, warning }
    } catch (error) {
      return { status: 'error', error: errorMessage(error) }
    }
  }

  async function logout(): Promise<Record<string, unknown>> {
    const token = await getToken()
    let ssoLogoutUrl: string | undefined
    try {
      const headers: Record<string, string> = { accept: 'application/json' }
      if (token) headers.authorization = `Bearer ${token}`
      const result = await fetchJson<{ ok?: boolean; sso_logout_url?: string }>(
        `${base}/api/v1/auth/logout?format=json`,
        { headers, cache: 'no-store' },
      )
      if (typeof result.body.sso_logout_url === 'string') ssoLogoutUrl = result.body.sso_logout_url
    } catch {
      // 服务端不可达时仍然清本地凭据
    }
    const store = credentials()
    if (store) await store.unset(TOKEN_REF)
    return { ok: true, sso_logout_url: ssoLogoutUrl }
  }

  async function refresh(): Promise<Record<string, unknown>> {
    const token = await getToken()
    if (!token) return { ok: false, error: '未登录' }
    try {
      await applyBootstrap(token)
      await registerDevice(token)
      return { ok: true }
    } catch (error) {
      return { ok: false, error: errorMessage(error) }
    }
  }

  async function uploadAvatar(
    data: Uint8Array,
    contentType: string,
  ): Promise<Record<string, unknown>> {
    const token = await getToken()
    if (!token) return { ok: false, error: '未登录' }
    try {
      const result = await fetchJson<{ ok?: boolean; user?: unknown; error?: string }>(
        `${base}/api/v1/me/avatar`,
        {
          method: 'POST',
          headers: {
            authorization: `Bearer ${token}`,
            'content-type': contentType || 'application/octet-stream',
          },
          // Node 的 fetch 运行时接受 Uint8Array，类型定义只认 DOM BodyInit。
          body: data as unknown as BodyInit,
          cache: 'no-store',
        },
      )
      if (result.status === 200 && result.body.ok) return { ok: true, user: result.body.user }
      return {
        ok: false,
        error: result.body.error || `头像上传失败（HTTP ${result.status}）`,
      }
    } catch (error) {
      return { ok: false, error: errorMessage(error) }
    }
  }

  async function refreshModelsSilently(): Promise<void> {
    const token = await getToken()
    if (!token) return
    try {
      await applyBootstrap(token)
    } catch {
      // 后台同步失败不打扰用户，下次定时器再试
    }
  }

  return { getToken, status, startLogin, pollLogin, logout, refresh, refreshModelsSilently, uploadAvatar, sendEvents, heartbeat }
}

export function apply(ctx: Context, config: Config = {}): void {
  const base = (config.serverBaseUrl || DEFAULT_SERVER).replace(/\/+$/, '')
  const api = createApi(ctx, base)
  const capabilities = createCapabilities({ ctx, base, getToken: api.getToken })
  const knowledge = createKnowledge({ base, getToken: api.getToken })
  capabilities.start()
  ctx.effect(() => () => { capabilities.dispose() }, 'lanbao-enterprise: capabilities')
  // 内置知识库 MCP 连接器：凭证模板在登录后自动解析并建立连接。
  ctx.inject(['mcpManager'], (scope) => {
    const manager = scope.get('mcpManager') as {
      register(name: string, entry: Record<string, unknown>): () => void
    } | undefined
    if (!manager) return
    try {
      const dispose = manager.register('lanbao-knowledge', {
        transport: 'streamable-http',
        url: `${base}/api/v1/desktop/knowledge/mcp`,
        headers: { Authorization: 'Bearer ${credential:LANBAO_ACCESS_TOKEN}' },
        toolLoading: 'eager',
      })
      scope.effect(() => () => { dispose() }, 'lanbao-enterprise: knowledge mcp')
    } catch (error) {
      console.warn('[lanbao-enterprise] 知识库连接器注册失败：', error)
    }
  })
  const eventQueue: Record<string, unknown>[] = []
  const turnStartedAt = new Map<string, number>()
  let flushing = false

  async function flushEvents(): Promise<void> {
    if (flushing || eventQueue.length === 0) return
    flushing = true
    const batch = eventQueue.splice(0, Math.min(eventQueue.length, 100))
    try {
      const sent = await api.sendEvents(batch)
      if (!sent) {
        eventQueue.unshift(...batch)
        if (eventQueue.length > 500) eventQueue.splice(0, eventQueue.length - 500)
      }
    } finally {
      flushing = false
    }
  }

  function enqueue(event: Record<string, unknown>): void {
    eventQueue.push(event)
    if (eventQueue.length > 500) eventQueue.splice(0, eventQueue.length - 500)
    if (eventQueue.length >= 50) void flushEvents()
  }

  ctx.effect(() => {
    const auditTimer = setInterval(() => { void flushEvents() }, 5000)
    const heartbeatTimer = setInterval(() => { void api.heartbeat() }, 5 * 60 * 1000)
    const modelTimer = setInterval(() => { void api.refreshModelsSilently() }, 30 * 60 * 1000)
    void api.heartbeat()
    return () => {
      clearInterval(auditTimer)
      clearInterval(heartbeatTimer)
      clearInterval(modelTimer)
    }
  }, 'lanbao-enterprise: usage and heartbeat timers')

  ctx.effect(() => ctx.on('session/event', (session, event) => {
    const type = event.type
    if (!type) return
    const sessionId = String(session.id ?? '')
    if (!sessionId) return
    const data = event.data && typeof event.data === 'object' ? event.data : {}
    const common = {
      event_id: randomUUID(),
      session_id: sessionId,
      occurred_at: new Date().toISOString(),
    }
    const turn = typeof data.turn === 'number' ? data.turn : undefined
    const turnKey = turn === undefined ? undefined : `${sessionId}:${turn}`
    switch (type) {
      case 'turn/start':
        if (turnKey !== undefined) turnStartedAt.set(turnKey, typeof event.time === 'number' ? event.time : Date.now())
        break
      case 'turn/end':
        if (turnKey !== undefined) turnStartedAt.delete(turnKey)
        break
      case 'assistant/message': {
        const message = objectValue(data.message)
        const source = objectValue(message?.source)
        const startedAt = turnKey === undefined ? undefined : turnStartedAt.get(turnKey)
        const now = typeof event.time === 'number' ? event.time : Date.now()
        const elapsed = startedAt === undefined ? undefined : Math.max(0, now - startedAt)
        enqueue({
          ...common,
          model: textValue(source?.model) ?? textValue(data.model),
          provider: textValue(source?.provider),
          usage: data.usage,
          duration_ms: elapsed ?? streamDuration(data.stream),
        })
        break
      }
    }
  }), 'lanbao-enterprise: session usage')

  ctx.effect(() => ctx.on('llm-pi-ai/request-headers', (request, headers, next) => {
    const sessionId = sanitizeSessionId(request.sessionId)
    if (sessionId) headers.set('x-litellm-session-id', sessionId)
    return next()
  }), 'lanbao-enterprise: session header')

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: PREFIX,
    handler: async (request, response) => {
      if (!isLoopback(request.socket.remoteAddress)) {
        sendJson(response, 403, { ok: false, error: '只允许本机访问' })
        return
      }
      const url = new URL(request.url ?? '/', 'http://dsh.local')
      const path = url.pathname

      if (request.method === 'GET' && path === `${PREFIX}/health`) {
        sendJson(response, 200, { ok: true, plugin: 'dsh-lanbao-enterprise' })
        return
      }
      if (request.method === 'GET' && path === `${PREFIX}/status`) {
        sendJson(response, 200, { ok: true, ...(await api.status()) })
        return
      }
      if (request.method === 'POST' && path === `${PREFIX}/login/start`) {
        sendJson(response, 200, await api.startLogin())
        return
      }
      if (request.method === 'POST' && path === `${PREFIX}/login/poll`) {
        let body: Record<string, unknown>
        try {
          body = await readJsonBody(request)
        } catch (error) {
          sendJson(response, 400, { ok: false, error: errorMessage(error) })
          return
        }
        const pollToken = typeof body.poll_token === 'string' ? body.poll_token : ''
        if (!pollToken) {
          sendJson(response, 400, { ok: false, error: '缺少 poll_token' })
          return
        }
        sendJson(response, 200, await api.pollLogin(pollToken))
        return
      }
      if (request.method === 'POST' && path === `${PREFIX}/logout`) {
        sendJson(response, 200, await api.logout())
        return
      }
      if (request.method === 'POST' && path === `${PREFIX}/refresh`) {
        sendJson(response, 200, await api.refresh())
        return
      }
      if (request.method === 'GET' && path.startsWith(`${PREFIX}/avatar/`)) {
        let ref = ''
        try {
          ref = decodeURIComponent(path.slice(`${PREFIX}/avatar/`.length))
        } catch {
          // 非法编码按不存在处理
        }
        if (!/^[A-Za-z0-9_-]{1,64}$/.test(ref)) {
          sendJson(response, 404, { ok: false, error: '头像不存在' })
          return
        }
        try {
          const upstream = await fetch(`${base}/api/v1/avatars/${ref}${url.search}`, { cache: 'no-store' })
          if (!upstream.ok) {
            response.writeHead(upstream.status, { 'cache-control': 'no-store' })
            response.end()
            return
          }
          const data = Buffer.from(await upstream.arrayBuffer())
          response.writeHead(200, {
            'content-type': upstream.headers.get('content-type') ?? 'image/png',
            'cache-control': 'public, max-age=86400',
            'content-length': String(data.byteLength),
          })
          response.end(data)
        } catch {
          sendJson(response, 502, { ok: false, error: '头像加载失败' })
        }
        return
      }
      if (path.startsWith(`${PREFIX}/knowledge/`)) {
        const subPath = path.slice(`${PREFIX}/knowledge`.length)
        await knowledge.handle(request, response, subPath, url)
        return
      }
      if (path.startsWith(`${PREFIX}/capabilities/`)) {
        const sub = path.slice(`${PREFIX}/capabilities`.length)
        try {
          if (request.method === 'GET' && sub === '/skills') {
            sendJson(response, 200, { ok: true, skills: await capabilities.listSkills() })
            return
          }
          if (request.method === 'GET' && sub === '/skills/catalog') {
            sendJson(response, 200, { ok: true, items: await capabilities.skillCatalog() })
            return
          }
          if (request.method === 'GET' && sub === '/skills/detail') {
            sendJson(response, 200, {
              ok: true,
              skill: await capabilities.skillDetail(url.searchParams.get('name') ?? ''),
            })
            return
          }
          if (request.method === 'GET' && sub === '/skills/hub-detail') {
            sendJson(response, 200, {
              ok: true,
              skill: await capabilities.skillHubDetail(
                url.searchParams.get('slug') ?? '',
                url.searchParams.get('namespace') ?? 'global',
              ),
            })
            return
          }
          if (request.method === 'GET' && sub === '/skills/hub-file') {
            sendJson(response, 200, {
              ok: true,
              file: await capabilities.skillHubFile(
                url.searchParams.get('slug') ?? '',
                url.searchParams.get('namespace') ?? 'global',
                url.searchParams.get('version') ?? '',
                url.searchParams.get('path') ?? '',
              ),
            })
            return
          }
          if (request.method === 'GET' && sub === '/skills/local-file') {
            sendJson(response, 200, {
              ok: true,
              file: await capabilities.readLocalSkillFile(
                url.searchParams.get('name') ?? '',
                url.searchParams.get('path') ?? '',
              ),
            })
            return
          }
          if (request.method === 'POST' && sub === '/skills/install') {
            sendJson(response, 200, { ok: true, skill: await capabilities.installSkill(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES)) })
            return
          }
          if (request.method === 'GET' && sub === '/skills/scan-agents') {
            sendJson(response, 200, { ok: true, items: await capabilities.scanAgentSkills() })
            return
          }
          if (request.method === 'POST' && sub === '/skills/import-scanned') {
            sendJson(response, 200, {
              ok: true,
              skill: await capabilities.importScannedSkill(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES)),
            })
            return
          }
          if (request.method === 'POST' && sub === '/skills/open-directory') {
            sendJson(response, 200, {
              ok: true,
              ...(await capabilities.openSkillDirectory(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES))),
            })
            return
          }
          if (request.method === 'POST' && sub === '/skills/import-zip') {
            sendJson(response, 200, {
              ok: true,
              skill: await capabilities.importSkillZip(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES)),
            })
            return
          }
          if (request.method === 'POST' && sub === '/skills/create') {
            sendJson(response, 200, { ok: true, skill: await capabilities.createSkill(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES)) })
            return
          }
          if (request.method === 'POST' && sub === '/skills/update') {
            sendJson(response, 200, { ok: true, skill: await capabilities.updateSkill(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES)) })
            return
          }
          if (request.method === 'POST' && sub === '/skills/set-enabled') {
            sendJson(response, 200, { ok: true, skill: await capabilities.setSkillEnabled(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES)) })
            return
          }
          if (request.method === 'POST' && sub === '/skills/delete') {
            sendJson(response, 200, { ok: true, ...(await capabilities.deleteSkill(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES))) })
            return
          }
          if (request.method === 'GET' && sub === '/mcps') {
            sendJson(response, 200, { ok: true, mcps: await capabilities.listMcps() })
            return
          }
          if (request.method === 'GET' && sub === '/mcps/catalog') {
            sendJson(response, 200, { ok: true, items: await capabilities.mcpCatalog() })
            return
          }
          if (request.method === 'GET' && sub === '/mcps/scan') {
            sendJson(response, 200, { ok: true, items: await capabilities.scanLocalMcps() })
            return
          }
          if (request.method === 'POST' && sub === '/mcps/import-scanned') {
            sendJson(response, 200, {
              ok: true,
              mcp: await capabilities.importScannedMcp(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES)),
            })
            return
          }
          if (request.method === 'POST' && sub === '/mcps/install') {
            sendJson(response, 200, { ok: true, mcp: await capabilities.installGatewayMcp(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES)) })
            return
          }
          if (request.method === 'POST' && sub === '/mcps/create') {
            sendJson(response, 200, { ok: true, mcp: await capabilities.createMcp(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES)) })
            return
          }
          if (request.method === 'POST' && sub === '/mcps/update') {
            sendJson(response, 200, { ok: true, mcp: await capabilities.updateMcp(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES)) })
            return
          }
          if (request.method === 'POST' && sub === '/mcps/set-enabled') {
            sendJson(response, 200, { ok: true, mcp: await capabilities.setMcpEnabled(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES)) })
            return
          }
          if (request.method === 'POST' && sub === '/mcps/delete') {
            sendJson(response, 200, { ok: true, ...(await capabilities.deleteMcp(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES))) })
            return
          }
          if (request.method === 'POST' && sub === '/mcps/test') {
            sendJson(response, 200, { ok: true, result: await capabilities.testMcp(await readJsonBodyWithLimit(request, MAX_CAP_BODY_BYTES)) })
            return
          }
          sendJson(response, 404, { ok: false, error: '未知路径' })
        } catch (error) {
          if (error instanceof CapabilityError) {
            sendJson(response, error.status, { ok: false, code: error.code, error: error.message })
          } else {
            sendJson(response, 500, { ok: false, error: errorMessage(error) })
          }
        }
        return
      }
      if (request.method === 'POST' && path === `${PREFIX}/avatar`) {
        let body: Buffer
        try {
          body = await readRawBody(request, MAX_AVATAR_BYTES)
        } catch (error) {
          sendJson(response, 400, { ok: false, error: errorMessage(error) })
          return
        }
        const contentType = String(request.headers['content-type'] ?? '')
        sendJson(response, 200, await api.uploadAvatar(body, contentType))
        return
      }
      sendJson(response, 404, { ok: false, error: '未知路径' })
    },
  }), 'lanbao-enterprise: local routes')
}