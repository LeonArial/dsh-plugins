/** 技能·连接器客户端 API。 */

export interface CatalogSkill {
  slug: string
  name: string
  description: string
  version: string
  updatedAt: string
  namespace: string
  added: boolean
  installed: boolean
}

export interface SkillFileMeta {
  path: string
  size: number
  contentType?: string
  text?: boolean
}

export interface ExtraSkillFile {
  path: string
  content?: string
  base64?: string
  keep?: boolean
}

export interface ScannedAgentSkill {
  id: string
  name: string
  displayName: string
  description: string
  source: string
  path: string
  fileCount: number
  size: number
  imported: boolean
}

export interface ScannedMcpServer {
  id: string
  name: string
  description: string
  source: string
  transport: 'streamable-http' | 'stdio'
  url?: string
  headers?: Record<string, string>
  command?: string
  args?: string[]
  env?: Record<string, string>
  cwd?: string
  supported: boolean
  reason?: string
  imported?: boolean
}

export interface HubSkillDetail {
  slug: string
  name: string
  description: string
  version: string
  namespace: string
  owner: string
  status: string
  visibility: string
  labels: string[]
  files: SkillFileMeta[]
}

export interface SkillFileContent {
  path: string
  size: number
  contentType: string
  content: string
}

export interface CatalogMcp {
  id: string
  name: string
  description: string
  type: string
  provider: string
  supported: boolean
  installed: boolean
}

export interface StoredSkill {
  name: string
  displayName: string
  description: string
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
  registered: boolean
}

export interface StoredSkillDetail extends StoredSkill {
  instructions: string
  files: SkillFileMeta[]
  extraFiles: ExtraSkillFile[]
}

export interface McpStatus {
  state: string
  toolCount?: number
  lastError?: string
  reason?: string
  attempt?: number
  maxAttempts?: number
}

export interface StoredMcp {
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
  registered: boolean
  status: McpStatus
}

export interface McpTestResult {
  ok: boolean
  toolNames: string[]
  message: string
  stage?: string
  durationMs?: number
}

export class CapabilityApiError extends Error {
  code?: string

  constructor(message: string, code?: string) {
    super(message)
    this.name = 'CapabilityApiError'
    this.code = code
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/lanbao-enterprise/capabilities${path}`, { cache: 'no-store', ...init })
  } catch {
    throw new CapabilityApiError('无法连接本地插件服务')
  }
  const body = await response.json().catch(() => ({})) as Record<string, unknown>
  if (!response.ok || body.ok === false) {
    const message = typeof body.error === 'string' && body.error ? body.error : `请求失败（HTTP ${response.status}）`
    const code = typeof body.code === 'string' ? body.code : undefined
    throw new CapabilityApiError(message, code)
  }
  return body as T
}

function post<T>(path: string, payload: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export async function fetchSkills(): Promise<StoredSkill[]> {
  return (await request<{ skills: StoredSkill[] }>('/skills')).skills
}

export async function fetchSkillCatalog(): Promise<CatalogSkill[]> {
  return (await request<{ items: CatalogSkill[] }>('/skills/catalog')).items
}

export async function fetchSkillDetail(name: string): Promise<StoredSkillDetail> {
  return (await request<{ skill: StoredSkillDetail }>(`/skills/detail?name=${encodeURIComponent(name)}`)).skill
}

export async function fetchHubSkillDetail(slug: string, namespace = 'global'): Promise<HubSkillDetail> {
  const query = new URLSearchParams({ slug, namespace }).toString()
  return (await request<{ skill: HubSkillDetail }>(`/skills/hub-detail?${query}`)).skill
}

export async function fetchHubSkillFile(
  slug: string,
  namespace: string,
  version: string,
  path: string,
): Promise<SkillFileContent> {
  const query = new URLSearchParams({ slug, namespace, version, path }).toString()
  return (await request<{ file: SkillFileContent }>(`/skills/hub-file?${query}`)).file
}

export async function fetchLocalSkillFile(name: string, path: string): Promise<SkillFileContent> {
  const query = new URLSearchParams({ name, path }).toString()
  return (await request<{ file: SkillFileContent }>(`/skills/local-file?${query}`)).file
}

export async function installSkill(item: {
  slug: string
  namespace: string
  name: string
  description: string
  version: string
}): Promise<StoredSkill> {
  return (await post<{ skill: StoredSkill }>('/skills/install', item)).skill
}

export interface SkillInput {
  name: string
  description: string
  instructions: string
  whenToUse?: string
  modelInvocable?: boolean
  userInvocable?: boolean
  files?: ExtraSkillFile[]
}

export async function createSkill(input: SkillInput): Promise<StoredSkill> {
  return (await post<{ skill: StoredSkill }>('/skills/create', input)).skill
}

export async function updateSkill(input: SkillInput): Promise<StoredSkill> {
  return (await post<{ skill: StoredSkill }>('/skills/update', input)).skill
}

export async function importSkillZip(base64: string): Promise<StoredSkill> {
  return (await post<{ skill: StoredSkill }>('/skills/import-zip', { base64 })).skill
}

export async function scanAgentSkills(): Promise<ScannedAgentSkill[]> {
  return (await request<{ items: ScannedAgentSkill[] }>('/skills/scan-agents')).items
}

export async function importScannedSkill(id: string): Promise<StoredSkill> {
  return (await post<{ skill: StoredSkill }>('/skills/import-scanned', { id })).skill
}

export async function openSkillDirectory(name: string): Promise<void> {
  await post('/skills/open-directory', { name })
}

export async function setSkillEnabled(name: string, enabled: boolean): Promise<StoredSkill> {
  return (await post<{ skill: StoredSkill }>('/skills/set-enabled', { name, enabled })).skill
}

export async function deleteSkill(name: string): Promise<void> {
  await post('/skills/delete', { name })
}

export async function fetchMcps(): Promise<StoredMcp[]> {
  return (await request<{ mcps: StoredMcp[] }>('/mcps')).mcps
}

export async function fetchMcpCatalog(): Promise<CatalogMcp[]> {
  return (await request<{ items: CatalogMcp[] }>('/mcps/catalog')).items
}

export async function installMcp(item: {
  gatewayId: string
  name: string
  description: string
  provider: string
}): Promise<StoredMcp> {
  return (await post<{ mcp: StoredMcp }>('/mcps/install', item)).mcp
}

export interface McpInput {
  displayName: string
  description: string
  transport: 'streamable-http' | 'stdio'
  identifier?: string
  url?: string
  headers?: Record<string, string>
  command?: string
  args?: string[]
  env?: Record<string, string>
  cwd?: string
}

export async function createMcp(input: McpInput & { identifier?: string }): Promise<StoredMcp> {
  return (await post<{ mcp: StoredMcp }>('/mcps/create', input)).mcp
}

export async function updateMcp(serverName: string, input: McpInput): Promise<StoredMcp> {
  return (await post<{ mcp: StoredMcp }>('/mcps/update', { serverName, ...input })).mcp
}

export async function setMcpEnabled(serverName: string, enabled: boolean): Promise<StoredMcp> {
  return (await post<{ mcp: StoredMcp }>('/mcps/set-enabled', { serverName, enabled })).mcp
}

export async function deleteMcp(serverName: string): Promise<void> {
  await post('/mcps/delete', { serverName })
}

export async function testMcp(serverName: string): Promise<McpTestResult> {
  return (await post<{ result: McpTestResult }>('/mcps/test', { serverName })).result
}

export async function scanLocalMcps(): Promise<ScannedMcpServer[]> {
  return (await request<{ items: ScannedMcpServer[] }>('/mcps/scan')).items
}

export async function importScannedMcp(id: string): Promise<StoredMcp> {
  return (await post<{ mcp: StoredMcp }>('/mcps/import-scanned', { id })).mcp
}