/**
 * 技能·连接器的宿主侧能力：
 * - 从蓝宝服务端拉取 AI Portal 的 SkillHub / MCP 广场目录；
 * - 在本地保存已安装技能与连接器；
 * - 把启用的技能注册到 dsh 的 skills 服务，把连接器注册到 mcpManager；
 * - 支持本地新建、编辑、启停、删除和测试连接。
 */
import { randomBytes } from 'node:crypto'
import { chmod, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'

const SKILL_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const MAX_SKILL_NAME_LENGTH = 64
const MCP_NAME_RE = /^[A-Za-z0-9_-]{1,32}$/
const FRONTMATTER_RE = /^---\s*\n[\s\S]*?\n---\s*\n?/

interface CatalogSkill {
  slug: string
  name: string
  description: string
  version: string
  downloadCount: number
  starCount: number
  updatedAt: string
  namespace: string
  added: boolean
  installed?: boolean
}

interface CatalogMcp {
  id: string
  name: string
  description: string
  type: string
  provider: string
  supported: boolean
  installed?: boolean
}

interface StoredSkill {
  name: string
  displayName: string
  description: string
  /** 广场列表里的短简介，仅用于界面展示；为空时回落 description。 */
  displayDescription?: string
  whenToUse?: string
  modelInvocable?: boolean
  userInvocable?: boolean
  source: 'hub' | 'local'
  slug?: string
  namespace?: string
  version?: string
  enabled: boolean
  installedAt: string
  updatedAt: string
}

interface ExtraSkillFile {
  path: string
  content: string
}

interface StoredMcp {
  serverName: string
  displayName: string
  description: string
  source: 'gateway' | 'local'
  gatewayId?: string
  provider?: string
  enabled: boolean
  transport: 'streamable-http' | 'stdio'
  url?: string
  headers?: Record<string, string>
  command?: string
  args?: string[]
  env?: Record<string, string>
  cwd?: string
  installedAt: string
  updatedAt: string
}

interface CapabilitiesState {
  version: 1
  skills: StoredSkill[]
  mcps: StoredMcp[]
}

interface SkillPackageResponse {
  ok: boolean
  name?: string
  description?: string
  whenToUse?: string
  modelInvocable?: boolean
  userInvocable?: boolean
  content?: string
  files?: { path: string; base64: string }[]
  code?: string
  error?: string
}

interface RuntimeSkill {
  name: string
  description: string
  content: string
  source: string
  provider?: string
  path?: string
  resourceBase?: { kind: 'directory'; path: string }
  whenToUse?: string
  invocation?: { modelInvocable: boolean; userInvocable: boolean }
}

interface SkillRegistryService {
  register(skill: RuntimeSkill): () => void
}

interface McpProbeResult {
  ok: boolean
  toolNames?: string[]
  message?: string
  stage?: string
  durationMs?: number
}

interface McpServerStatus {
  state: string
  [key: string]: unknown
}

interface McpServerView {
  name: string
  configured: boolean
  status: McpServerStatus
}

interface McpManagerService {
  register(name: string, entry: Record<string, unknown>): () => void
  list(): McpServerView[]
  probe(name: string, options?: { signal?: AbortSignal }): Promise<McpProbeResult>
}

/** 可返回给客户端的能力错误；status/code 透传给本地路由。 */
export class CapabilityError extends Error {
  status: number
  code?: string

  constructor(message: string, status = 400, code?: string) {
    super(message)
    this.name = 'CapabilityError'
    this.status = status
    this.code = code
  }
}

function nowIso(): string {
  return new Date().toISOString()
}

function textValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function stringMap(value: unknown): Record<string, string> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {}
  const result: Record<string, string> = {}
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const cleanKey = key.trim()
    if (!cleanKey || typeof raw !== 'string') continue
    result[cleanKey] = raw
  }
  return result
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

function stripFrontmatter(raw: string): string {
  return raw.replace(FRONTMATTER_RE, '').trim()
}

function buildSkillMarkdown(
  name: string,
  description: string,
  content: string,
  options?: { whenToUse?: string; modelInvocable?: boolean; userInvocable?: boolean },
): string {
  const lines = ['---', `name: ${JSON.stringify(name)}`, `description: ${JSON.stringify(description)}`]
  const whenToUse = options?.whenToUse?.trim()
  if (whenToUse) lines.push(`whenToUse: ${JSON.stringify(whenToUse)}`)
  if (options?.modelInvocable === false) lines.push('disable-model-invocation: true')
  if (options?.userInvocable === false) lines.push('user-invocable: false')
  lines.push('---', '')
  const body = content.trimEnd()
  return body ? `${lines.join('\n')}\n${body}\n` : `${lines.join('\n')}\n`
}

function normalizeExtraFiles(value: unknown): ExtraSkillFile[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>(['skill.md'])
  const files: ExtraSkillFile[] = []
  for (const item of value) {
    if (item === null || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    const rawPath = typeof record.path === 'string' ? record.path.trim().replace(/\\/g, '/') : ''
    const segments = rawPath.split('/').filter(Boolean)
    if (!rawPath || rawPath.startsWith('/') || segments.includes('..') || rawPath.includes('\0')) {
      throw new CapabilityError(`附加文件路径不合法：${rawPath || '空路径'}`)
    }
    if (segments.some((segment) => segment.startsWith('.'))) {
      throw new CapabilityError(`附加文件路径不能以点开头：${rawPath}`)
    }
    const path = segments.join('/')
    const key = path.toLowerCase()
    if (key === 'skill.md') throw new CapabilityError('附加文件不能覆盖 SKILL.md')
    if (seen.has(key)) throw new CapabilityError(`附加文件路径重复：${path}`)
    seen.add(key)
    const content = typeof record.content === 'string' ? record.content : ''
    if (Buffer.byteLength(content, 'utf8') > 512 * 1024) {
      throw new CapabilityError(`文件内容超过 512KB：${path}`)
    }
    files.push({ path, content })
    if (files.length > 50) throw new CapabilityError('附加文件数量不能超过 50 个')
  }
  return files
}

function isSafeName(name: string): boolean {
  return SKILL_NAME_RE.test(name) && name.length <= MAX_SKILL_NAME_LENGTH
}

function sanitizeBaseName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
}

function skillHome(): string {
  return join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'lanbao-enterprise')
}

function stateFile(): string {
  return join(skillHome(), 'capabilities.json')
}

function skillsRoot(): string {
  return join(skillHome(), 'skills')
}

function emptyState(): CapabilitiesState {
  return { version: 1, skills: [], mcps: [] }
}

function normalizeState(raw: unknown): CapabilitiesState {
  if (raw === null || typeof raw !== 'object') return emptyState()
  const source = raw as Record<string, unknown>
  const skills = Array.isArray(source.skills)
    ? source.skills.filter((item): item is StoredSkill =>
      item !== null && typeof item === 'object' && isSafeName(String((item as StoredSkill).name ?? '')))
    : []
  const mcps = Array.isArray(source.mcps)
    ? source.mcps.filter((item): item is StoredMcp =>
      item !== null && typeof item === 'object'
      && MCP_NAME_RE.test(String((item as StoredMcp).serverName ?? '')))
    : []
  return { version: 1, skills, mcps }
}

export interface CapabilitiesOptions {
  ctx: Context
  base: string
  getToken: () => Promise<string | null>
}

export function createCapabilities(options: CapabilitiesOptions) {
  const { ctx } = options
  const base = options.base.replace(/\/+$/, '')

  let state: CapabilitiesState = emptyState()
  let skillsService: SkillRegistryService | undefined
  let mcpManager: McpManagerService | undefined
  const skillDisposers = new Map<string, () => void>()
  const mcpDisposers = new Map<string, () => void>()
  let lock: Promise<void> = Promise.resolve()
  const ready = loadState()

  async function loadState(): Promise<void> {
    try {
      const raw = JSON.parse(await readFile(stateFile(), 'utf8')) as unknown
      state = normalizeState(raw)
    } catch {
      state = emptyState()
    }
  }

  async function persist(): Promise<void> {
    const file = stateFile()
    await mkdir(dirname(file), { recursive: true })
    const temporary = `${file}.${randomBytes(4).toString('hex')}.tmp`
    await writeFile(temporary, JSON.stringify(state, null, 2), { mode: 0o600 })
    await chmod(temporary, 0o600)
    await rename(temporary, file)
  }

  async function exclusive<T>(operation: () => Promise<T>): Promise<T> {
    const previous = lock
    let release!: () => void
    lock = new Promise<void>((resolveLock) => { release = resolveLock })
    await previous
    try {
      return await operation()
    } finally {
      release()
    }
  }

  function skillDirectory(name: string): string {
    return join(skillsRoot(), name)
  }

  function skillFile(name: string): string {
    return join(skillDirectory(name), 'SKILL.md')
  }

  function safeTarget(root: string, relativePath: string): string {
    const normalized = relativePath.replace(/\\/g, '/')
    if (!normalized || normalized.startsWith('/') || normalized.includes('\0')) {
      throw new CapabilityError('技能包包含非法文件路径')
    }
    const target = resolve(root, normalized)
    const relativeToRoot = relative(root, target)
    if (!relativeToRoot || relativeToRoot.startsWith('..') || isAbsolute(relativeToRoot)) {
      throw new CapabilityError('技能包包含非法文件路径')
    }
    return target
  }

  async function portalRequest<T>(path: string): Promise<T> {
    const token = await options.getToken()
    if (!token) throw new CapabilityError('请先登录企业账号', 401, 'not_authenticated')
    let response: Response
    try {
      response = await fetch(`${base}${path}`, {
        headers: { authorization: `Bearer ${token}` },
        cache: 'no-store',
      })
    } catch {
      throw new CapabilityError('无法连接蓝宝服务，请检查网络', 502, 'network_error')
    }
    const body = await response.json().catch(() => ({})) as Record<string, unknown>
    if (!response.ok || body.ok === false) {
      const message = typeof body.error === 'string' && body.error
        ? body.error
        : `请求失败（HTTP ${response.status}）`
      const code = typeof body.code === 'string' ? body.code : undefined
      throw new CapabilityError(message, response.status, code)
    }
    return body as T
  }

  function skillRegistration(skill: StoredSkill): RuntimeSkill {
    const directory = skillDirectory(skill.name)
    const registration: RuntimeSkill = {
      name: skill.name,
      description: skill.description || skill.displayName || skill.name,
      content: '',
      source: 'lanbao',
      provider: 'dsh-lanbao-enterprise',
      path: skillFile(skill.name),
      resourceBase: { kind: 'directory', path: directory },
      invocation: {
        modelInvocable: skill.modelInvocable !== false,
        userInvocable: skill.userInvocable !== false,
      },
    }
    if (skill.whenToUse?.trim()) registration.whenToUse = skill.whenToUse.trim()
    return registration
  }

  async function registerSkill(skill: StoredSkill): Promise<void> {
    const service = skillsService
    if (!service || !skill.enabled) return
    const markdown = await readFile(skillFile(skill.name), 'utf8')
    const payload = skillRegistration(skill)
    payload.content = stripFrontmatter(markdown)
    disposeSkill(skill.name)
    skillDisposers.set(skill.name, service.register(payload))
  }

  function disposeSkill(name: string): void {
    const dispose = skillDisposers.get(name)
    if (!dispose) return
    skillDisposers.delete(name)
    try {
      dispose()
    } catch (error) {
      console.warn('[lanbao-enterprise] 注销技能失败：', error)
    }
  }

  async function registerMcp(entry: StoredMcp): Promise<void> {
    const manager = mcpManager
    if (!manager || !entry.enabled) return
    disposeMcp(entry.serverName)
    const dispose = manager.register(entry.serverName, mcpRegistration(entry))
    mcpDisposers.set(entry.serverName, dispose)
  }

  function disposeMcp(serverName: string): void {
    const dispose = mcpDisposers.get(serverName)
    if (!dispose) return
    mcpDisposers.delete(serverName)
    try {
      dispose()
    } catch (error) {
      console.warn('[lanbao-enterprise] 注销连接器失败：', error)
    }
  }

  function mcpRegistration(entry: StoredMcp): Record<string, unknown> {
    if (entry.source === 'gateway') {
      return {
        transport: 'streamable-http',
        url: `${base}/api/v1/desktop/capabilities/mcp-proxy/${encodeURIComponent(entry.gatewayId || '')}`,
        headers: { Authorization: 'Bearer ${credential:LANBAO_ACCESS_TOKEN}' },
        toolLoading: 'eager',
      }
    }
    if (entry.transport === 'stdio') {
      return {
        transport: 'stdio',
        command: entry.command || '',
        args: entry.args || [],
        env: entry.env || {},
        cwd: entry.cwd || '',
        toolLoading: 'eager',
      }
    }
    return {
      transport: 'streamable-http',
      url: entry.url || '',
      headers: entry.headers || {},
      toolLoading: 'eager',
    }
  }

  async function syncSkills(): Promise<void> {
    await ready
    if (!skillsService) return
    for (const skill of state.skills) {
      if (!skill.enabled) {
        disposeSkill(skill.name)
        continue
      }
      try {
        await registerSkill(skill)
      } catch (error) {
        console.warn(`[lanbao-enterprise] 技能 ${skill.name} 注册失败：`, error)
      }
    }
  }

  async function syncMcps(): Promise<void> {
    await ready
    if (!mcpManager) return
    for (const entry of state.mcps) {
      if (!entry.enabled) {
        disposeMcp(entry.serverName)
        continue
      }
      if (mcpDisposers.has(entry.serverName)) continue
      try {
        await registerMcp(entry)
      } catch (error) {
        console.warn(`[lanbao-enterprise] 连接器 ${entry.serverName} 注册失败：`, error)
      }
    }
  }

  function attachSkills(service: SkillRegistryService): void {
    skillsService = service
    void syncSkills()
  }

  function detachSkills(): void {
    for (const name of [...skillDisposers.keys()]) disposeSkill(name)
    skillsService = undefined
  }

  function attachMcpManager(manager: McpManagerService): void {
    mcpManager = manager
    void syncMcps()
  }

  function detachMcpManager(): void {
    for (const name of [...mcpDisposers.keys()]) disposeMcp(name)
    mcpManager = undefined
  }

  function dispose(): void {
    detachSkills()
    detachMcpManager()
  }

  function usedMcpNames(exceptServerName?: string): Set<string> {
    const names = new Set<string>()
    for (const entry of state.mcps) {
      if (entry.serverName !== exceptServerName) names.add(entry.serverName)
    }
    for (const view of mcpManager?.list() ?? []) {
      if (view.name !== exceptServerName) names.add(view.name)
    }
    return names
  }

  function deriveMcpName(displayName: string, source: 'gateway' | 'local', preferred: string): string {
    const used = usedMcpNames()
    const raw = sanitizeBaseName(preferred || displayName)
    const prefix = source === 'gateway' ? 'lb-' : 'mcp-'
    const baseName = `${prefix}${raw || randomBytes(3).toString('hex')}`.slice(0, 32).replace(/-+$/g, '')
    let candidate = baseName || `mcp-${randomBytes(3).toString('hex')}`
    let index = 1
    while (used.has(candidate) || !MCP_NAME_RE.test(candidate)) {
      const suffix = `-${index++}`
      candidate = `${baseName.slice(0, 32 - suffix.length).replace(/-+$/g, '')}${suffix}`
    }
    return candidate
  }

  function findSkill(name: string): StoredSkill | undefined {
    return state.skills.find((item) => item.name === name)
  }

  function findMcp(serverName: string): StoredMcp | undefined {
    return state.mcps.find((item) => item.serverName === serverName)
  }

  async function writeSkillFiles(name: string, files: { path: string; data: Buffer }[]): Promise<void> {
    const directory = skillDirectory(name)
    await rm(directory, { recursive: true, force: true })
    await mkdir(directory, { recursive: true })
    for (const file of files) {
      const target = safeTarget(directory, file.path)
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, file.data)
    }
  }

  async function writeLocalSkillTree(
    name: string,
    markdown: string,
    extraFiles: ExtraSkillFile[],
  ): Promise<void> {
    const directory = skillDirectory(name)
    await rm(directory, { recursive: true, force: true })
    await mkdir(directory, { recursive: true })
    await writeFile(join(directory, 'SKILL.md'), markdown)
    for (const file of extraFiles) {
      const target = safeTarget(directory, file.path)
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, file.content)
    }
  }

  async function listSkillFiles(name: string): Promise<{ path: string; size: number }[]> {
    const root = skillDirectory(name)
    const result: { path: string; size: number }[] = []
    async function walk(directory: string, prefix: string): Promise<void> {
      let entries
      try {
        entries = await readdir(directory, { withFileTypes: true })
      } catch {
        return
      }
      for (const entry of entries) {
        if (entry.name.startsWith('.')) continue
        const full = join(directory, entry.name)
        const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name
        if (entry.isDirectory()) {
          await walk(full, relativePath)
        } else if (entry.isFile()) {
          try {
            const info = await stat(full)
            result.push({ path: relativePath, size: info.size })
          } catch {
            // 读取不到大小的条目跳过
          }
        }
      }
    }
    await walk(root, '')
    result.sort((left, right) => {
      const leftMain = left.path.toLowerCase() === 'skill.md'
      const rightMain = right.path.toLowerCase() === 'skill.md'
      if (leftMain && !rightMain) return -1
      if (!leftMain && rightMain) return 1
      return left.path.localeCompare(right.path)
    })
    return result
  }

  async function readLocalSkillFile(name: string, filePath: string) {
    await ready
    const entry = findSkill(name)
    if (!entry) throw new CapabilityError('技能不存在', 404, 'skill_not_found')
    const normalized = filePath.replace(/\\/g, '/')
    if (!normalized || normalized.startsWith('/') || normalized.split('/').includes('..')) {
      throw new CapabilityError('非法文件路径')
    }
    const directory = skillDirectory(name)
    const target = safeTarget(directory, normalized)
    let info
    try {
      info = await stat(target)
    } catch {
      throw new CapabilityError('文件不存在', 404, 'file_not_found')
    }
    if (!info.isFile()) throw new CapabilityError('文件不存在', 404, 'file_not_found')
    if (info.size > 200 * 1024) throw new CapabilityError('文件超过 200KB 预览上限')
    const data = await readFile(target)
    let content: string
    try {
      content = new TextDecoder('utf-8', { fatal: true }).decode(data)
    } catch {
      throw new CapabilityError('该文件不支持在线预览')
    }
    if (content.includes('\0')) throw new CapabilityError('该文件不支持在线预览')
    return { path: normalized, size: info.size, contentType: 'text/plain', content }
  }

  async function readLocalExtraFiles(name: string): Promise<ExtraSkillFile[]> {
    const files = await listSkillFiles(name)
    const result: ExtraSkillFile[] = []
    for (const file of files) {
      if (file.path.toLowerCase() === 'skill.md') continue
      if (result.length >= 50) break
      try {
        const content = await readLocalSkillFile(name, file.path)
        result.push({ path: file.path, content: content.content })
      } catch {
        // 二进制或超大文件不进入可编辑文本列表
      }
    }
    return result
  }

  async function listSkills() {
    await ready
    return state.skills.map((skill) => ({
      ...skill,
      registered: skillDisposers.has(skill.name),
    }))
  }

  async function skillCatalog(): Promise<CatalogSkill[]> {
    await ready
    const data = await portalRequest<{ items?: unknown }>('/api/v1/desktop/capabilities/skills/catalog')
    const items = Array.isArray(data.items) ? data.items : []
    return items.filter((item): item is Record<string, unknown> =>
      item !== null && typeof item === 'object' && typeof (item as Record<string, unknown>).slug === 'string')
      .map((item) => {
        const slug = String(item.slug)
        const namespace = typeof item.namespace === 'string' && item.namespace ? item.namespace : 'global'
        return {
          slug,
          name: typeof item.name === 'string' && item.name ? item.name : slug,
          description: typeof item.description === 'string' ? item.description : '',
          version: typeof item.version === 'string' ? item.version : '',
          downloadCount: typeof item.downloadCount === 'number' ? item.downloadCount : 0,
          starCount: typeof item.starCount === 'number' ? item.starCount : 0,
          updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : '',
          namespace,
          added: item.added === true,
          installed: state.skills.some((skill) =>
            skill.source === 'hub' && skill.slug === slug && (skill.namespace || 'global') === namespace),
        }
      })
  }

  async function installSkill(body: Record<string, unknown>) {
    return exclusive(async () => {
      await ready
      const slug = textValue(body.slug)
      const namespace = textValue(body.namespace) || 'global'
      if (!slug) throw new CapabilityError('缺少技能标识')
      const query = new URLSearchParams({ slug, namespace }).toString()
      const pkg = await portalRequest<SkillPackageResponse>(
        `/api/v1/desktop/capabilities/skills/package?${query}`,
      )
      const name = textValue(pkg.name)
      if (!isSafeName(name)) throw new CapabilityError('技能包里的 name 不符合 dsh 命名规则')
      const displayName = textValue(body.displayName) || textValue(body.name) || name
      const description = textValue(pkg.description) || textValue(body.description) || displayName
      const displayDescription = textValue(body.description) || description
      const files = Array.isArray(pkg.files) ? pkg.files : []
      if (!files.some((file) => file.path === 'SKILL.md')) {
        throw new CapabilityError('技能包缺少 SKILL.md')
      }
      const decoded = files.map((file) => {
        const path = String(file.path ?? '').replace(/\\/g, '/')
        if (!path || path.startsWith('/') || path.split('/').includes('..')) {
          throw new CapabilityError('技能包包含非法文件路径')
        }
        return { path, data: Buffer.from(String(file.base64 ?? ''), 'base64') }
      })
      const existing = findSkill(name)
      if (existing && !(existing.source === 'hub' && existing.slug === slug && (existing.namespace || 'global') === namespace)) {
        throw new CapabilityError(`已存在同名技能「${name}」，请先删除或重命名`, 409, 'skill_conflict')
      }
      await writeSkillFiles(name, decoded)
      const timestamp = nowIso()
      const next: StoredSkill = {
        name,
        displayName,
        description,
        displayDescription,
        whenToUse: textValue(pkg.whenToUse) || undefined,
        modelInvocable: pkg.modelInvocable !== false,
        userInvocable: pkg.userInvocable !== false,
        source: 'hub',
        slug,
        namespace,
        version: textValue(body.version),
        enabled: true,
        installedAt: existing?.installedAt ?? timestamp,
        updatedAt: timestamp,
      }
      if (existing) Object.assign(existing, next)
      else state.skills.push(next)
      await persist()
      try {
        await registerSkill(next)
      } catch (error) {
        console.warn(`[lanbao-enterprise] 技能 ${name} 注册失败：`, error)
      }
      return { ...next, registered: skillDisposers.has(name) }
    })
  }

  async function createSkill(body: Record<string, unknown>) {
    return exclusive(async () => {
      await ready
      const name = textValue(body.name)
      if (!isSafeName(name)) {
        throw new CapabilityError('名称只能使用小写字母、数字和连字符，且不能以连字符开头或结尾')
      }
      if (findSkill(name)) throw new CapabilityError(`技能「${name}」已存在`, 409, 'skill_conflict')
      const description = textValue(body.description)
      if (!description) throw new CapabilityError('请填写描述')
      const content = typeof body.instructions === 'string' ? body.instructions : ''
      const whenToUse = textValue(body.whenToUse) || undefined
      const modelInvocable = body.modelInvocable !== false
      const userInvocable = body.userInvocable !== false
      const extraFiles = normalizeExtraFiles(body.files)
      const markdown = buildSkillMarkdown(name, description, content, {
        whenToUse,
        modelInvocable,
        userInvocable,
      })
      await writeLocalSkillTree(name, markdown, extraFiles)
      const timestamp = nowIso()
      const entry: StoredSkill = {
        name,
        displayName: name,
        description,
        whenToUse,
        modelInvocable,
        userInvocable,
        source: 'local',
        enabled: true,
        installedAt: timestamp,
        updatedAt: timestamp,
      }
      state.skills.push(entry)
      await persist()
      await registerSkill(entry)
      return { ...entry, registered: skillDisposers.has(name) }
    })
  }

  async function updateSkill(body: Record<string, unknown>) {
    return exclusive(async () => {
      await ready
      const name = textValue(body.name)
      const entry = findSkill(name)
      if (!entry) throw new CapabilityError('技能不存在', 404, 'skill_not_found')
      const description = textValue(body.description)
      if (!description) throw new CapabilityError('请填写描述')
      const content = typeof body.instructions === 'string' ? body.instructions : ''
      const whenToUse = textValue(body.whenToUse) || undefined
      const modelInvocable = body.modelInvocable !== false
      const userInvocable = body.userInvocable !== false
      const markdown = buildSkillMarkdown(name, description, content, {
        whenToUse,
        modelInvocable,
        userInvocable,
      })
      if (entry.source === 'local') {
        const extraFiles = normalizeExtraFiles(body.files)
        await writeLocalSkillTree(name, markdown, extraFiles)
      } else {
        await writeFile(skillFile(name), markdown)
      }
      entry.description = description
      entry.displayDescription = description
      entry.whenToUse = whenToUse
      entry.modelInvocable = modelInvocable
      entry.userInvocable = userInvocable
      entry.updatedAt = nowIso()
      await persist()
      if (entry.enabled) await registerSkill(entry)
      return { ...entry, registered: skillDisposers.has(name) }
    })
  }

  async function setSkillEnabled(body: Record<string, unknown>) {
    return exclusive(async () => {
      await ready
      const name = textValue(body.name)
      const entry = findSkill(name)
      if (!entry) throw new CapabilityError('技能不存在', 404, 'skill_not_found')
      const enabled = body.enabled === true
      if (enabled) {
        try {
          await readFile(skillFile(name), 'utf8')
        } catch {
          throw new CapabilityError('技能文件缺失，请重新安装')
        }
      }
      entry.enabled = enabled
      entry.updatedAt = nowIso()
      await persist()
      if (enabled) await registerSkill(entry)
      else disposeSkill(name)
      return { ...entry, registered: skillDisposers.has(name) }
    })
  }

  async function deleteSkill(body: Record<string, unknown>) {
    return exclusive(async () => {
      await ready
      const name = textValue(body.name)
      const index = state.skills.findIndex((item) => item.name === name)
      if (index < 0) throw new CapabilityError('技能不存在', 404, 'skill_not_found')
      disposeSkill(name)
      await rm(skillDirectory(name), { recursive: true, force: true })
      state.skills.splice(index, 1)
      await persist()
      return { name }
    })
  }

  async function skillDetail(name: string) {
    await ready
    const entry = findSkill(name)
    if (!entry) throw new CapabilityError('技能不存在', 404, 'skill_not_found')
    let instructions = ''
    try {
      instructions = stripFrontmatter(await readFile(skillFile(name), 'utf8'))
    } catch {
      // 文件缺失时仍返回元数据
    }
    const files = await listSkillFiles(name)
    const extraFiles = entry.source === 'local' ? await readLocalExtraFiles(name) : []
    return { ...entry, instructions, files, extraFiles, registered: skillDisposers.has(name) }
  }

  async function skillHubDetail(slug: string, namespace = 'global') {
    const query = new URLSearchParams({ slug, namespace }).toString()
    const data = await portalRequest<{ skill?: unknown }>(
      `/api/v1/desktop/capabilities/skills/detail?${query}`,
    )
    if (!data.skill || typeof data.skill !== 'object') {
      throw new CapabilityError('技能详情为空')
    }
    return data.skill as Record<string, unknown>
  }

  async function skillHubFile(slug: string, namespace: string, version: string, path: string) {
    const query = new URLSearchParams({ slug, namespace, version, path }).toString()
    const data = await portalRequest<{ path?: string; content?: string; size?: number; contentType?: string }>(
      `/api/v1/desktop/capabilities/skills/file?${query}`,
    )
    return {
      path: typeof data.path === 'string' ? data.path : path,
      content: typeof data.content === 'string' ? data.content : '',
      size: typeof data.size === 'number' ? data.size : 0,
      contentType: typeof data.contentType === 'string' ? data.contentType : 'text/plain',
    }
  }

  async function listMcps() {
    await ready
    const views = new Map((mcpManager?.list() ?? []).map((view) => [view.name, view]))
    return state.mcps.map((entry) => {
      let status: McpServerStatus
      if (!entry.enabled) {
        status = { state: 'disabled' }
      } else if (!mcpManager) {
        status = { state: 'unavailable' }
      } else {
        status = views.get(entry.serverName)?.status ?? { state: 'unknown' }
      }
      return { ...entry, status, registered: mcpDisposers.has(entry.serverName) }
    })
  }

  async function mcpCatalog(): Promise<CatalogMcp[]> {
    await ready
    const data = await portalRequest<{ items?: unknown }>('/api/v1/desktop/capabilities/mcp/catalog')
    const items = Array.isArray(data.items) ? data.items : []
    return items.filter((item): item is Record<string, unknown> =>
      item !== null && typeof item === 'object' && typeof (item as Record<string, unknown>).id === 'string')
      .map((item) => {
        const id = String(item.id)
        return {
          id,
          name: typeof item.name === 'string' && item.name ? item.name : id,
          description: typeof item.description === 'string' ? item.description : '',
          type: typeof item.type === 'string' ? item.type : '',
          provider: typeof item.provider === 'string' ? item.provider : '',
          supported: item.supported !== false && !id.startsWith('template:'),
          installed: state.mcps.some((entry) => entry.source === 'gateway' && entry.gatewayId === id),
        }
      })
  }

  async function installGatewayMcp(body: Record<string, unknown>) {
    return exclusive(async () => {
      await ready
      const gatewayId = textValue(body.gatewayId)
      if (!gatewayId) throw new CapabilityError('缺少连接器标识')
      if (gatewayId.startsWith('template:')) {
        throw new CapabilityError('沙箱插件暂不支持在桌面端安装', 400, 'unsupported_mcp')
      }
      if (!/^[A-Za-z0-9_.-]{1,100}$/.test(gatewayId)) {
        throw new CapabilityError('连接器标识不合法')
      }
      if (state.mcps.some((entry) => entry.source === 'gateway' && entry.gatewayId === gatewayId)) {
        throw new CapabilityError('该连接器已安装', 409, 'mcp_conflict')
      }
      const displayName = textValue(body.name) || gatewayId
      const description = textValue(body.description)
      const provider = textValue(body.provider)
      const serverName = deriveMcpName(displayName, 'gateway', gatewayId)
      const timestamp = nowIso()
      const entry: StoredMcp = {
        serverName,
        displayName,
        description,
        source: 'gateway',
        gatewayId,
        provider,
        enabled: true,
        transport: 'streamable-http',
        installedAt: timestamp,
        updatedAt: timestamp,
      }
      await registerMcp(entry)
      state.mcps.push(entry)
      await persist()
      return { ...entry, registered: mcpDisposers.has(serverName) }
    })
  }

  function normalizeLocalMcp(body: Record<string, unknown>): Pick<
    StoredMcp, 'displayName' | 'description' | 'transport' | 'url' | 'headers' | 'command' | 'args' | 'env' | 'cwd'
  > {
    const displayName = textValue(body.displayName)
    if (!displayName) throw new CapabilityError('请填写名称')
    const transport = body.transport === 'stdio' ? 'stdio' : 'streamable-http'
    const description = textValue(body.description)
    if (transport === 'stdio') {
      const command = textValue(body.command)
      if (!command) throw new CapabilityError('请填写启动命令')
      return {
        displayName,
        description,
        transport,
        command,
        args: stringList(body.args),
        env: stringMap(body.env),
        cwd: textValue(body.cwd) || undefined,
      }
    }
    const url = textValue(body.url)
    let parsed: URL
    try {
      parsed = new URL(url)
    } catch {
      throw new CapabilityError('请填写有效的 HTTP 地址')
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new CapabilityError('连接器地址只支持 http:// 或 https://')
    }
    return {
      displayName,
      description,
      transport,
      url,
      headers: stringMap(body.headers),
    }
  }

  async function createMcp(body: Record<string, unknown>) {
    return exclusive(async () => {
      await ready
      const fields = normalizeLocalMcp(body)
      const identifier = textValue(body.identifier)
      if (identifier && !/^[A-Za-z0-9_-]{1,26}$/.test(identifier)) {
        throw new CapabilityError('标识只能使用字母、数字、下划线和连字符，且不超过 26 个字符')
      }
      const serverName = deriveMcpName(fields.displayName, 'local', identifier || fields.displayName)
      const timestamp = nowIso()
      const entry: StoredMcp = {
        serverName,
        source: 'local',
        enabled: true,
        installedAt: timestamp,
        updatedAt: timestamp,
        ...fields,
        args: fields.args ?? [],
        env: fields.env ?? {},
        headers: fields.headers ?? {},
      }
      await registerMcp(entry)
      state.mcps.push(entry)
      await persist()
      return { ...entry, registered: mcpDisposers.has(serverName) }
    })
  }

  async function updateMcp(body: Record<string, unknown>) {
    return exclusive(async () => {
      await ready
      const serverName = textValue(body.serverName)
      const entry = findMcp(serverName)
      if (!entry) throw new CapabilityError('连接器不存在', 404, 'mcp_not_found')
      if (entry.source !== 'local') {
        throw new CapabilityError('广场安装的连接器不支持编辑参数')
      }
      const fields = normalizeLocalMcp(body)
      const next: StoredMcp = {
        ...entry,
        displayName: fields.displayName,
        description: fields.description,
        transport: fields.transport,
        url: fields.url,
        headers: fields.headers,
        command: fields.command,
        args: fields.args,
        env: fields.env,
        cwd: fields.cwd,
        updatedAt: nowIso(),
      }
      disposeMcp(serverName)
      if (next.enabled) {
        try {
          await registerMcp(next)
        } catch (error) {
          try {
            await registerMcp(entry)
          } catch {
            // 恢复失败时保持停用，让用户重新保存
          }
          throw error
        }
      }
      Object.assign(entry, next)
      await persist()
      return { ...entry, registered: mcpDisposers.has(serverName) }
    })
  }

  async function setMcpEnabled(body: Record<string, unknown>) {
    return exclusive(async () => {
      await ready
      const serverName = textValue(body.serverName)
      const entry = findMcp(serverName)
      if (!entry) throw new CapabilityError('连接器不存在', 404, 'mcp_not_found')
      const enabled = body.enabled === true
      if (enabled) {
        const next: StoredMcp = { ...entry, enabled: true }
        try {
          await registerMcp(next)
        } catch (error) {
          throw error instanceof Error
            ? new CapabilityError(`启用失败：${error.message}`)
            : new CapabilityError('启用失败')
        }
        entry.enabled = true
      } else {
        disposeMcp(serverName)
        entry.enabled = false
      }
      entry.updatedAt = nowIso()
      await persist()
      return { ...entry, registered: mcpDisposers.has(serverName) }
    })
  }

  async function deleteMcp(body: Record<string, unknown>) {
    return exclusive(async () => {
      await ready
      const serverName = textValue(body.serverName)
      const index = state.mcps.findIndex((item) => item.serverName === serverName)
      if (index < 0) throw new CapabilityError('连接器不存在', 404, 'mcp_not_found')
      disposeMcp(serverName)
      state.mcps.splice(index, 1)
      await persist()
      return { serverName }
    })
  }

  async function testMcp(body: Record<string, unknown>) {
    await ready
    const serverName = textValue(body.serverName)
    const entry = findMcp(serverName)
    if (!entry) throw new CapabilityError('连接器不存在', 404, 'mcp_not_found')
    if (!entry.enabled) throw new CapabilityError('请先启用连接器再测试')
    const manager = mcpManager
    if (!manager) throw new CapabilityError('当前环境不支持 MCP 连接')
    const controller = new AbortController()
    const timer = setTimeout(() => { controller.abort() }, 20_000)
    try {
      const result = await manager.probe(serverName, { signal: controller.signal })
      return {
        ok: result.ok === true,
        toolNames: result.ok && Array.isArray(result.toolNames) ? result.toolNames : [],
        message: result.ok ? '' : (result.message || '连接失败'),
        stage: result.ok ? undefined : result.stage,
        durationMs: result.durationMs,
      }
    } finally {
      clearTimeout(timer)
    }
  }

  function start(): void {
    ctx.inject(['skills'], (scope) => {
      const service = scope.get('skills') as SkillRegistryService | undefined
      if (!service) return
      attachSkills(service)
      scope.effect(() => () => { detachSkills() }, 'lanbao-enterprise: skills')
    })
    ctx.inject(['mcpManager'], (scope) => {
      const manager = scope.get('mcpManager') as McpManagerService | undefined
      if (!manager) return
      attachMcpManager(manager)
      scope.effect(() => () => { detachMcpManager() }, 'lanbao-enterprise: mcp-manager')
    })
  }

  return {
    start,
    dispose,
    listSkills,
    skillCatalog,
    installSkill,
    createSkill,
    updateSkill,
    setSkillEnabled,
    deleteSkill,
    skillDetail,
    skillHubDetail,
    skillHubFile,
    readLocalSkillFile,
    listMcps,
    mcpCatalog,
    installGatewayMcp,
    createMcp,
    updateMcp,
    setMcpEnabled,
    deleteMcp,
    testMcp,
  }
}

export type CapabilitiesService = ReturnType<typeof createCapabilities>