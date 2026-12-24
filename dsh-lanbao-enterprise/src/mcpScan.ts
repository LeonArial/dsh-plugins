/** 扫描本机其他智能体/客户端的 MCP 配置，供桌面端导入。 */
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'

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
}

function stringRecord(value: unknown): Record<string, string> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {}
  const result: Record<string, string> = {}
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw === 'string') result[key] = raw
    else if (typeof raw === 'number' || typeof raw === 'boolean') result[key] = String(raw)
  }
  return result
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

function normalizeEntry(
  name: string,
  raw: unknown,
  source: string,
  id: string,
): ScannedMcpServer | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  const description = typeof record.description === 'string' ? record.description : ''
  const command = typeof record.command === 'string' ? record.command.trim() : ''
  const url = typeof record.url === 'string'
    ? record.url.trim()
    : typeof record.serverUrl === 'string' ? record.serverUrl.trim() : ''
  const typeValue = typeof record.type === 'string'
    ? record.type
    : typeof record.transport === 'string' ? record.transport : ''
  const type = typeValue.trim().toLowerCase()
  if (command) {
    const args = stringArray(record.args)
    const env = stringRecord(record.env)
    const cwd = typeof record.cwd === 'string' ? record.cwd.trim() : ''
    return {
      id,
      name,
      description,
      source,
      transport: 'stdio',
      command,
      ...(args.length > 0 ? { args } : {}),
      ...(Object.keys(env).length > 0 ? { env } : {}),
      ...(cwd ? { cwd } : {}),
      supported: true,
    }
  }
  if (url) {
    const headers = stringRecord(record.headers)
    if (type === 'sse') {
      return {
        id,
        name,
        description,
        source,
        transport: 'streamable-http',
        url,
        headers,
        supported: false,
        reason: 'dsh 不支持 SSE 传输',
      }
    }
    return {
      id,
      name,
      description,
      source,
      transport: 'streamable-http',
      url,
      ...(Object.keys(headers).length > 0 ? { headers } : {}),
      supported: true,
    }
  }
  return null
}

async function readText(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8')
  } catch {
    return null
  }
}

function parseJsonConfig(text: string, source: string, prefix: string): ScannedMcpServer[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return []
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return []
  const record = parsed as Record<string, unknown>
  const result: ScannedMcpServer[] = []
  const servers = record.mcpServers
  if (servers !== null && typeof servers === 'object' && !Array.isArray(servers)) {
    for (const [name, raw] of Object.entries(servers as Record<string, unknown>)) {
      const entry = normalizeEntry(name, raw, source, `${prefix}:${name}`)
      if (entry) result.push(entry)
    }
  }
  return result
}

function splitTomlPath(raw: string): string[] {
  const parts: string[] = []
  let current = ''
  let quote = ''
  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index]
    if (quote) {
      if (char === quote) quote = ''
      else current += char
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === '.') {
      if (current.trim()) parts.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  if (current.trim()) parts.push(current.trim())
  return parts
}

function stripTomlComment(line: string): string {
  let quote = ''
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (quote) {
      if (char === quote && line[index - 1] !== '\\') quote = ''
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === '#') {
      return line.slice(0, index)
    }
  }
  return line
}

function splitTopLevel(text: string, separator: string): string[] {
  const parts: string[] = []
  let current = ''
  let quote = ''
  let depth = 0
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quote) {
      current += char
      if (char === quote && text[index - 1] !== '\\') quote = ''
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      current += char
    } else if (char === '[' || char === '{') {
      depth += 1
      current += char
    } else if (char === ']' || char === '}') {
      depth -= 1
      current += char
    } else if (char === separator && depth === 0) {
      parts.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  if (current.trim()) parts.push(current.trim())
  return parts
}

function parseTomlString(text: string): string | null {
  const trimmed = text.trim()
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return String(JSON.parse(trimmed))
    } catch {
      return trimmed.slice(1, -1)
    }
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1)
  }
  return null
}

function parseTomlValue(text: string): unknown {
  const trimmed = text.trim()
  const quoted = parseTomlString(trimmed)
  if (quoted !== null) return quoted
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    return splitTopLevel(trimmed.slice(1, -1), ',').map((item) => parseTomlValue(item))
  }
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    const record: Record<string, unknown> = {}
    for (const pair of splitTopLevel(trimmed.slice(1, -1), ',')) {
      const eq = pair.indexOf('=')
      if (eq < 0) continue
      const rawKey = pair.slice(0, eq).trim()
      const key = parseTomlString(rawKey) ?? rawKey
      record[key] = parseTomlValue(pair.slice(eq + 1))
    }
    return record
  }
  if (trimmed === 'true') return true
  if (trimmed === 'false') return false
  const number = Number(trimmed)
  if (trimmed !== '' && Number.isFinite(number)) return number
  return trimmed
}

function tomlBracketBalance(text: string): number {
  let balance = 0
  let quote = ''
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quote) {
      if (char === quote && text[index - 1] !== '\\') quote = ''
      continue
    }
    if (char === '"' || char === "'") quote = char
    else if (char === '[' || char === '{') balance += 1
    else if (char === ']' || char === '}') balance -= 1
  }
  return balance
}

function parseCodexToml(text: string): ScannedMcpServer[] {
  const servers = new Map<string, Record<string, unknown>>()
  let section: string[] = []
  const lines = text.split(/\r?\n/)
  let index = 0
  while (index < lines.length) {
    const stripped = stripTomlComment(lines[index]).trim()
    index += 1
    if (!stripped) continue
    if (stripped.startsWith('[') && stripped.endsWith(']')) {
      section = splitTomlPath(stripped.slice(1, -1))
      continue
    }
    const eq = stripped.indexOf('=')
    if (eq < 0 || section[0] !== 'mcp_servers' || !section[1]) continue
    const rawKey = stripped.slice(0, eq).trim()
    const key = parseTomlString(rawKey) ?? rawKey
    let valueText = stripped.slice(eq + 1).trim()
    while (index < lines.length && tomlBracketBalance(valueText) > 0) {
      valueText += `\n${stripTomlComment(lines[index]).trim()}`
      index += 1
    }
    const value = parseTomlValue(valueText)
    const name = section[1]
    const record = servers.get(name) ?? {}
    if (section.length === 2) {
      record[key] = value
    } else if (section.length === 3 && section[2] === 'env') {
      const env = (record.env && typeof record.env === 'object' ? record.env : {}) as Record<string, unknown>
      env[key] = value
      record.env = env
    } else if (section.length === 3 && (section[2] === 'http_headers' || section[2] === 'headers')) {
      const headers = (record.headers && typeof record.headers === 'object' ? record.headers : {}) as Record<string, unknown>
      headers[key] = value
      record.headers = headers
    }
    servers.set(name, record)
  }
  const result: ScannedMcpServer[] = []
  for (const [name, raw] of servers.entries()) {
    const entry = normalizeEntry(name, raw, 'Codex', `codex:${name}`)
    if (entry) result.push(entry)
  }
  return result
}

async function parseClaudeCode(): Promise<ScannedMcpServer[]> {
  const text = await readText(join(homedir(), '.claude.json'))
  if (!text) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return []
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return []
  const record = parsed as Record<string, unknown>
  const result = parseJsonConfig(JSON.stringify({ mcpServers: record.mcpServers }), 'Claude Code', 'claude-code')
  const projects = record.projects
  if (projects !== null && typeof projects === 'object' && !Array.isArray(projects)) {
    for (const [projectPath, projectRaw] of Object.entries(projects as Record<string, unknown>)) {
      if (projectRaw === null || typeof projectRaw !== 'object') continue
      const project = projectRaw as Record<string, unknown>
      const servers = project.mcpServers
      if (servers === null || typeof servers !== 'object' || Array.isArray(servers)) continue
      const label = basename(projectPath) || projectPath
      for (const [name, raw] of Object.entries(servers as Record<string, unknown>)) {
        const entry = normalizeEntry(
          name,
          raw,
          `Claude Code · ${label}`,
          `claude-code:${projectPath}:${name}`,
        )
        if (entry) result.push(entry)
      }
    }
  }
  return result
}

/** 扫描本机常见智能体/客户端配置中的 MCP 服务器定义。 */
export async function scanMcpConfigs(): Promise<ScannedMcpServer[]> {
  const result: ScannedMcpServer[] = []
  const seen = new Set<string>()
  const add = (items: ScannedMcpServer[]): void => {
    for (const item of items) {
      if (seen.has(item.id)) continue
      seen.add(item.id)
      result.push(item)
    }
  }
  add(await parseClaudeCode())
  const jsonSources: { path: string; source: string; prefix: string }[] = [
    {
      path: join(homedir(), 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json'),
      source: 'Claude Desktop',
      prefix: 'claude-desktop',
    },
    { path: join(homedir(), '.cursor', 'mcp.json'), source: 'Cursor', prefix: 'cursor' },
    {
      path: join(homedir(), '.codeium', 'windsurf', 'mcp_config.json'),
      source: 'Windsurf',
      prefix: 'windsurf',
    },
    { path: join(process.cwd(), '.mcp.json'), source: '项目 .mcp.json', prefix: 'project-mcp' },
  ]
  for (const item of jsonSources) {
    const text = await readText(item.path)
    if (text) add(parseJsonConfig(text, item.source, item.prefix))
  }
  const codexHome = process.env.CODEX_HOME || join(homedir(), '.codex')
  const codexText = await readText(join(codexHome, 'config.toml'))
  if (codexText) add(parseCodexToml(codexText))
  return result.sort((left, right) =>
    left.source.localeCompare(right.source) || left.name.localeCompare(right.name))
}