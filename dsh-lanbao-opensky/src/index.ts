/**
 * 蓝宝 OpenSky 桌面助手的宿主半边：
 * - 保存本地模型/运行时配置（API Key 只留在本机，不回传浏览器）
 * - 通过子进程调用 OpenSky headless CLI，解析 NDJSON 事件
 * - 把 OpenSky 的终端审批转成蓝宝界面里的审批请求
 * - 检测运行时、官方桌面端、macOS 辅助功能/屏幕录制权限
 */
import { execFile, execFileSync, fork, spawn } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { homedir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-host-webserver'

export const inject = ['webServer']

const PREFIX = '/lanbao-opensky'
const DATA_DIR = join(homedir(), '.dsh', 'lanbao-opensky')
const DATA_FILE = join(DATA_DIR, 'data.json')
const DEFAULT_RUNTIME_DIR = join(DATA_DIR, 'runtime')
const LIB_DIR = dirname(fileURLToPath(import.meta.url))
const RUNNER_PATH = join(LIB_DIR, 'runner.cjs')
const PERMCHECK_PATH = join(LIB_DIR, 'permcheck.cjs')
const MAX_JSON_BYTES = 256 * 1024
const MAX_REQUEST_CHARS = 8000
const MAX_JOBS = 50
const OPEN_SKY_REPO = 'https://github.com/saadkamal/opensky'
const OPEN_SKY_RELEASES = `${OPEN_SKY_REPO}/releases/latest`
const OPEN_SKY_README = `${OPEN_SKY_REPO}#readme`
const OPEN_SKY_LICENSE = `${OPEN_SKY_REPO}/blob/main/LICENSE`

const execFileAsync = promisify(execFile)

type ProviderId = 'auto' | 'openrouter' | 'vercel' | 'custom' | 'ollama' | 'chatgpt'

const PROVIDERS: ProviderId[] = ['auto', 'openrouter', 'vercel', 'custom', 'ollama', 'chatgpt']
const KEY_SLOTS: Partial<Record<ProviderId, string>> = {
  openrouter: 'openrouter',
  vercel: 'vercel',
  custom: 'custom',
}
const ENV_KEY_NAMES: Partial<Record<ProviderId, string>> = {
  openrouter: 'OPENROUTER_API_KEY',
  vercel: 'AI_GATEWAY_API_KEY',
  custom: 'OPENSKY_CUSTOM_API_KEY',
}

interface StoredSettings {
  provider: ProviderId
  model: string
  customBaseUrl: string
  slow: boolean
  runtimePath: string
  keys: Record<string, string>
}

interface RuntimeInfo {
  ready: boolean
  path: string
  version: string
  missing: string[]
}

interface AppInfo {
  platform: string
  installed: boolean
  path: string
  version: string
  downloadUrl: string
}

interface PermissionsInfo {
  platform: string
  accessibility: boolean | null
  screenRecording: boolean | null
  note: string
}

interface ApprovalStep {
  action: string
  summary: string
}

interface ApprovalRecord {
  id: string
  status: 'pending' | 'allowed' | 'denied' | 'expired'
  steps: ApprovalStep[]
  createdAt: string
}

interface JobView {
  id: string
  request: string
  status: 'running' | 'done' | 'error' | 'cancelled'
  provider: ProviderId
  createdAt: string
  finishedAt: string
  answer: string
  error: string
  events: Record<string, unknown>[]
  approvals: ApprovalRecord[]
}

interface JobRecord extends JobView {
  child: ChildProcess | null
  buffer: string
  stderr: string
  argv: string[]
}

const jobs = new Map<string, JobRecord>()
let activeJobId: string | null = null

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

const DEFAULT_SETTINGS: StoredSettings = {
  provider: 'auto',
  model: '',
  customBaseUrl: '',
  slow: false,
  runtimePath: '',
  keys: {},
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

function asBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value
  return fallback
}

function nowIso(): string {
  return new Date().toISOString()
}

function expandHome(input: string): string {
  const text = input.trim()
  if (!text) return DEFAULT_RUNTIME_DIR
  if (text === '~') return homedir()
  if (text.startsWith('~/') || text.startsWith('~\\')) return join(homedir(), text.slice(2))
  return text
}

function sanitizeSettings(raw: unknown): StoredSettings {
  const record = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {}
  const providerRaw = asString(record.provider)
  const provider = PROVIDERS.includes(providerRaw as ProviderId) ? providerRaw as ProviderId : 'auto'
  const keysRaw = record.keys && typeof record.keys === 'object' && !Array.isArray(record.keys)
    ? record.keys as Record<string, unknown>
    : {}
  const keys: Record<string, string> = {}
  for (const slot of Object.values(KEY_SLOTS)) {
    if (!slot) continue
    const value = asString(keysRaw[slot])
    if (value) keys[slot] = value
  }
  return {
    provider,
    model: asString(record.model).slice(0, 200),
    customBaseUrl: asString(record.customBaseUrl).slice(0, 500),
    slow: asBool(record.slow, false),
    runtimePath: asString(record.runtimePath).slice(0, 500),
    keys,
  }
}

async function loadSettings(): Promise<StoredSettings> {
  try {
    const raw = await readFile(DATA_FILE, 'utf8')
    return sanitizeSettings(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_SETTINGS, keys: {} }
  }
}

async function saveSettings(settings: StoredSettings): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true })
  const temp = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`
  await writeFile(temp, JSON.stringify(settings, null, 2), { encoding: 'utf8', mode: 0o600 })
  try {
    await rename(temp, DATA_FILE)
  } catch {
    await writeFile(DATA_FILE, JSON.stringify(settings, null, 2), { encoding: 'utf8', mode: 0o600 })
  }
}

function runtimeInfo(settings: StoredSettings): RuntimeInfo {
  const path = expandHome(settings.runtimePath)
  const missing: string[] = []
  if (!existsSync(join(path, 'bin', 'opensky-cli.js'))) missing.push('bin/opensky-cli.js')
  if (!existsSync(join(path, 'app', 'headless', 'cli.js'))) missing.push('app/headless/cli.js')
  if (!existsSync(join(path, 'node_modules', 'koffi'))) missing.push('node_modules/koffi')
  let version = ''
  try {
    const pkg = JSON.parse(readFileSync(join(path, 'package.json'), 'utf8')) as { version?: unknown }
    if (typeof pkg.version === 'string') version = pkg.version
  } catch {
    // 版本读取失败不影响可用性判断。
  }
  return { ready: missing.length === 0, path, version, missing }
}

function appInfo(): AppInfo {
  const platform = process.platform
  const candidates: string[] = []
  if (platform === 'darwin') {
    candidates.push('/Applications/Opensky.app', '/Applications/OpenSky.app')
    candidates.push(join(homedir(), 'Applications', 'Opensky.app'), join(homedir(), 'Applications', 'OpenSky.app'))
  } else if (platform === 'win32') {
    const local = process.env.LOCALAPPDATA || ''
    const programs = process.env.ProgramFiles || ''
    if (local) {
      candidates.push(
        join(local, 'Programs', 'Opensky', 'Opensky.exe'),
        join(local, 'Programs', 'opensky', 'Opensky.exe'),
        join(local, 'Opensky', 'Opensky.exe'),
      )
    }
    if (programs) candidates.push(join(programs, 'Opensky', 'Opensky.exe'))
  } else {
    candidates.push(
      '/usr/bin/opensky',
      '/usr/local/bin/opensky',
      '/opt/Opensky/opensky',
      join(homedir(), 'Applications', 'Opensky.AppImage'),
    )
  }
  const path = candidates.find(candidate => existsSync(candidate)) ?? ''
  let version = ''
  if (path && platform === 'darwin') {
    try {
      version = String(execFileSyncSafe('/usr/bin/defaults', [
        'read',
        join(path, 'Contents', 'Info'),
        'CFBundleShortVersionString',
      ])).trim()
    } catch {
      version = ''
    }
  }
  return { platform, installed: Boolean(path), path, version, downloadUrl: OPEN_SKY_RELEASES }
}

function execFileSyncSafe(file: string, args: string[]): string {
  // 同步读取 mac 应用版本；失败直接抛给调用方。
  return execFileSync(file, args, { encoding: 'utf8', timeout: 2000, stdio: ['ignore', 'pipe', 'ignore'] })
}

function settingsView(settings: StoredSettings): Record<string, unknown> {
  const keys: Record<string, unknown> = {}
  for (const provider of ['openrouter', 'vercel', 'custom'] as const) {
    const slot = KEY_SLOTS[provider]!
    const envName = ENV_KEY_NAMES[provider]!
    keys[provider] = {
      saved: Boolean(settings.keys[slot]),
      env: Boolean(process.env[envName]),
    }
  }
  return {
    provider: settings.provider,
    model: settings.model,
    customBaseUrl: settings.customBaseUrl,
    slow: settings.slow,
    runtimePath: settings.runtimePath,
    keys,
    customEnvBaseUrl: Boolean(process.env.OPENSKY_CUSTOM_BASE_URL),
  }
}

function buildChildEnv(settings: StoredSettings, runtime: RuntimeInfo): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env }
  if (process.versions.electron) env.ELECTRON_RUN_AS_NODE = '1'
  env.OPENSKY_RUNTIME = runtime.path
  if (settings.keys.openrouter) env.OPENROUTER_API_KEY = settings.keys.openrouter
  if (settings.keys.vercel) env.AI_GATEWAY_API_KEY = settings.keys.vercel
  if (settings.customBaseUrl) env.OPENSKY_CUSTOM_BASE_URL = settings.customBaseUrl
  if (settings.keys.custom) env.OPENSKY_CUSTOM_API_KEY = settings.keys.custom
  return env
}

function buildRunArgv(settings: StoredSettings, env: NodeJS.ProcessEnv, request: string, slow: boolean): string[] {
  const argv: string[] = ['--json']
  if (slow) argv.push('--slow')
  const provider = settings.provider
  const model = settings.model.trim()
  let configured = false

  if (provider === 'openrouter' && env.OPENROUTER_API_KEY) {
    argv.push('--provider', 'openrouter')
    configured = true
  } else if (provider === 'vercel' && env.AI_GATEWAY_API_KEY) {
    argv.push('--provider', 'vercel')
    configured = true
  } else if (provider === 'custom' && env.OPENSKY_CUSTOM_BASE_URL && model) {
    argv.push('--provider', 'custom')
    configured = true
  } else if (provider === 'ollama') {
    argv.push('--provider', 'ollama')
    configured = true
  } else if (provider === 'chatgpt') {
    argv.push('--provider', 'chatgpt')
    configured = true
  }

  if (model && (configured || provider === 'auto')) argv.push('--model', model)
  argv.push('--', request)
  return argv
}

function appendEvent(job: JobRecord, event: Record<string, unknown>): void {
  if (job.status !== 'running') return
  if (event.type === 'status') {
    const text = typeof event.text === 'string' ? event.text : ''
    if (!text) return
    const last = job.events[job.events.length - 1]
    if (last && last.type === 'status') {
      last.text = text
      return
    }
    job.events.push({ type: 'status', text })
    return
  }
  if (event.type === 'done') {
    if (typeof event.text === 'string') job.answer = event.text
    job.events.push({ type: 'done', text: job.answer })
    return
  }
  if (event.type === 'error') {
    const message = typeof event.message === 'string' ? event.message : 'OpenSky 返回错误'
    job.error = message
    job.events.push({ type: 'error', message })
    return
  }
  job.events.push(event)
}

function handleStdoutLine(job: JobRecord, line: string): void {
  const trimmed = line.trim()
  if (!trimmed) return
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return
  appendEvent(job, parsed as Record<string, unknown>)
}

function handleChildMessage(job: JobRecord, message: unknown): void {
  if (!message || typeof message !== 'object') return
  const record = message as Record<string, unknown>
  if (record.type === 'ready') {
    if (job.child?.connected) job.child.send({ type: 'run', argv: job.argv })
    return
  }
  if (record.type === 'approval') {
    if (job.status !== 'running') return
    const id = typeof record.id === 'string' ? record.id : String(record.id ?? '')
    if (!id) return
    const steps: ApprovalStep[] = Array.isArray(record.steps)
      ? record.steps
        .filter((step): step is Record<string, unknown> => Boolean(step) && typeof step === 'object')
        .map(step => ({
          action: typeof step.action === 'string' ? step.action : '',
          summary: typeof step.summary === 'string' ? step.summary : String(step.action ?? ''),
        }))
      : []
    job.approvals.push({ id, status: 'pending', steps, createdAt: nowIso() })
    job.events.push({ type: 'approval_request', approvalId: id, steps })
    return
  }
  if (record.type === 'approval_closed') {
    const id = typeof record.id === 'string' ? record.id : String(record.id ?? '')
    const approval = job.approvals.find(item => item.id === id)
    if (approval && approval.status === 'pending') approval.status = 'expired'
    return
  }
}

function publicJob(job: JobRecord): JobView {
  return {
    id: job.id,
    request: job.request,
    status: job.status,
    provider: job.provider,
    createdAt: job.createdAt,
    finishedAt: job.finishedAt,
    answer: job.answer,
    error: job.error,
    events: job.events,
    approvals: job.approvals,
  }
}

function recentJobs(): JobView[] {
  return [...jobs.values()].slice(-20).map(publicJob)
}

function pruneJobs(): void {
  const finished = [...jobs.values()].filter(job => job.status !== 'running')
  while (finished.length > MAX_JOBS) {
    const oldest = finished.shift()
    if (oldest) jobs.delete(oldest.id)
  }
}

function spawnJob(settings: StoredSettings, runtime: RuntimeInfo, request: string, slow: boolean): JobRecord {
  const env = buildChildEnv(settings, runtime)
  const argv = buildRunArgv(settings, env, request, slow)
  const job: JobRecord = {
    id: randomUUID(),
    request,
    status: 'running',
    provider: settings.provider,
    createdAt: nowIso(),
    finishedAt: '',
    answer: '',
    error: '',
    events: [],
    approvals: [],
    child: null,
    buffer: '',
    stderr: '',
    argv,
  }

  let child: ChildProcess
  try {
    child = fork(RUNNER_PATH, [], {
      env,
      execPath: process.execPath,
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    })
  } catch (error) {
    job.status = 'error'
    job.error = `无法启动 OpenSky 运行时：${error instanceof Error ? error.message : String(error)}`
    job.finishedAt = nowIso()
    return job
  }

  job.child = child
  const stdout = child.stdout
  const stderr = child.stderr
  if (stdout) {
    stdout.setEncoding('utf8')
    stdout.on('data', (chunk: string) => {
      job.buffer += chunk
      let index = job.buffer.indexOf('\n')
      while (index !== -1) {
        handleStdoutLine(job, job.buffer.slice(0, index))
        job.buffer = job.buffer.slice(index + 1)
        index = job.buffer.indexOf('\n')
      }
    })
  }
  if (stderr) {
    stderr.setEncoding('utf8')
    stderr.on('data', (chunk: string) => {
      job.stderr = (job.stderr + chunk).slice(-16000)
    })
  }
  child.on('message', message => handleChildMessage(job, message))
  child.on('error', (error) => {
    if (job.status !== 'running') return
    job.error = `无法启动 OpenSky 运行时：${error.message}`
  })
  child.on('exit', (code, signal) => {
    job.child = null
    if (job.buffer.trim()) {
      for (const line of job.buffer.split('\n')) handleStdoutLine(job, line)
      job.buffer = ''
    }
    for (const approval of job.approvals) {
      if (approval.status === 'pending') approval.status = 'expired'
    }
    if (job.status === 'running') {
      const stderrText = job.stderr.trim()
      if (job.error) {
        job.status = 'error'
      } else if (code === 0) {
        job.status = 'done'
      } else {
        job.status = 'error'
        const suffix = signal ? `信号 ${signal}` : `退出码 ${code ?? '未知'}`
        job.error = stderrText.split('\n').filter(Boolean).slice(-3).join(' / ') || `OpenSky 运行失败（${suffix}）`
      }
    }
    job.finishedAt = job.finishedAt || nowIso()
    if (activeJobId === job.id) activeJobId = null
    pruneJobs()
  })
  child.on('spawn', () => {
    // 不在这里发送 run：等 runner 发出 ready，确保 IPC 监听已经就绪。
  })
  return job
}

async function permissionsInfo(settings: StoredSettings, runtime: RuntimeInfo): Promise<PermissionsInfo> {
  const platform = process.platform
  if (platform !== 'darwin') {
    return { platform, accessibility: null, screenRecording: null, note: '仅 macOS 需要辅助功能/屏幕录制授权检测' }
  }
  if (!runtime.ready) {
    return { platform, accessibility: null, screenRecording: null, note: '运行时未就绪，安装后可检测权限' }
  }
  const env = buildChildEnv(settings, runtime)
  try {
    const { stdout } = await execFileAsync(process.execPath, [PERMCHECK_PATH], {
      env,
      timeout: 8000,
      maxBuffer: 256 * 1024,
    })
    const parsed = JSON.parse(stdout) as { accessibility?: unknown; screenRecording?: unknown; error?: unknown }
    const error = typeof parsed.error === 'string' ? parsed.error : ''
    return {
      platform,
      accessibility: typeof parsed.accessibility === 'boolean' ? parsed.accessibility : null,
      screenRecording: typeof parsed.screenRecording === 'boolean' ? parsed.screenRecording : null,
      note: error,
    }
  } catch (error) {
    return {
      platform,
      accessibility: null,
      screenRecording: null,
      note: `权限检测失败：${error instanceof Error ? error.message : String(error)}`,
    }
  }
}

function findEnvName(name: string, candidates: string[]): string {
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }
  return name
}

function findNpm(): string {
  const home = homedir()
  const candidates = [
    '/opt/homebrew/bin/npm',
    '/usr/local/bin/npm',
    join(dirname(process.execPath), 'npm'),
  ]
  const nvmRoot = join(home, '.nvm', 'versions', 'node')
  try {
    const versions = readdirSync(nvmRoot).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
    for (const version of versions) candidates.push(join(nvmRoot, version, 'bin', 'npm'))
  } catch {
    // 没有 nvm 目录时忽略。
  }
  return findEnvName('npm', candidates)
}

function installEnv(npmPath: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env }
  const extra: string[] = ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin']
  if (npmPath.includes('/') || npmPath.includes('\\')) extra.unshift(dirname(npmPath))
  env.PATH = [...extra, env.PATH || ''].filter(Boolean).join(delimiter)
  return env
}

function tailOutput(error: unknown): string {
  if (!error || typeof error !== 'object') return String(error)
  const record = error as { stderr?: unknown; stdout?: unknown; message?: unknown }
  const stderr = typeof record.stderr === 'string' ? record.stderr : ''
  const stdout = typeof record.stdout === 'string' ? record.stdout : ''
  const text = (stderr || stdout || (typeof record.message === 'string' ? record.message : '')).trim()
  return text.split('\n').filter(Boolean).slice(-4).join(' / ').slice(0, 800)
}

async function installRuntime(settings: StoredSettings, repair: boolean): Promise<{ path: string; version: string; steps: string[] }> {
  const runtime = runtimeInfo(settings)
  const target = runtime.path
  const steps: string[] = []
  await mkdir(dirname(target), { recursive: true })
  const hasCode = existsSync(join(target, 'app', 'headless', 'cli.js'))

  if (!hasCode) {
    if (existsSync(target)) {
      const entries = await readdir(target)
      if (entries.length > 0) {
        throw new HttpError(400, `目标目录已存在且不是 OpenSky 运行时：${target}。请清空该目录或改用其他运行时路径。`)
      }
    }
    const git = findEnvName('git', ['/opt/homebrew/bin/git', '/usr/local/bin/git', '/usr/bin/git'])
    const env = installEnv(findNpm())
    try {
      await execFileAsync(git, ['clone', '--depth', '1', `${OPEN_SKY_REPO}.git`, target], {
        env,
        timeout: 180_000,
        maxBuffer: 2 * 1024 * 1024,
      })
      steps.push('已下载 OpenSky 源码')
    } catch (error) {
      throw new HttpError(400, `下载 OpenSky 运行时失败：${tailOutput(error)}。可检查网络或在终端手动克隆到 ${target}`)
    }
  }

  const npm = findNpm()
  const needsDeps = repair || !existsSync(join(target, 'node_modules', 'koffi'))
  if (needsDeps) {
    try {
      await execFileAsync(npm, ['install', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'], {
        cwd: target,
        env: installEnv(npm),
        timeout: 180_000,
        maxBuffer: 2 * 1024 * 1024,
      })
      steps.push('已安装 OpenSky 生产依赖')
    } catch (error) {
      throw new HttpError(400, `安装 OpenSky 依赖失败：${tailOutput(error)}。请确认本机可用 npm/Node 22+ 后重试。`)
    }
  }

  const next = runtimeInfo(settings)
  if (!next.ready) {
    throw new HttpError(400, `OpenSky 运行时仍不完整，缺少：${next.missing.join('、')}`)
  }
  return { path: next.path, version: next.version, steps }
}

async function launchDetached(file: string, args: string[]): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(file, args, { detached: true, stdio: 'ignore' })
    child.once('error', error => reject(error))
    child.once('spawn', () => {
      child.unref()
      resolve()
    })
  })
}

async function openExternal(url: string): Promise<void> {
  if (process.platform === 'darwin') {
    await execFileAsync('/usr/bin/open', [url], { timeout: 5000 })
  } else if (process.platform === 'win32') {
    await launchDetached('cmd', ['/c', 'start', '', url])
  } else {
    await launchDetached('xdg-open', [url])
  }
}

async function openPane(pane: string): Promise<void> {
  if (process.platform === 'darwin') {
    const panes: Record<string, string> = {
      accessibility: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility',
      screen: 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture',
      microphone: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone',
    }
    const url = panes[pane]
    if (!url) throw new HttpError(400, '未知的设置面板')
    await execFileAsync('/usr/bin/open', [url], { timeout: 5000 })
    return
  }
  if (process.platform === 'win32') {
    const panes: Record<string, string> = {
      accessibility: 'ms-settings:easeofaccess',
      screen: 'ms-settings:privacy-screenrecording',
      microphone: 'ms-settings:privacy-microphone',
    }
    const url = panes[pane]
    if (!url) throw new HttpError(400, '未知的设置面板')
    await launchDetached('cmd', ['/c', 'start', '', url])
    return
  }
  throw new HttpError(400, '当前系统请手动在系统设置中授权')
}

async function handleRequest(request: IncomingMessage, response: ServerResponse, path: string, url: URL): Promise<void> {
  if (request.method === 'GET' && path === `${PREFIX}/health`) {
    sendJson(response, 200, { ok: true, plugin: 'dsh-lanbao-opensky' })
    return
  }

  if (request.method === 'GET' && path === `${PREFIX}/state`) {
    const settings = await loadSettings()
    const runtime = runtimeInfo(settings)
    const permissions = await permissionsInfo(settings, runtime)
    const active = activeJobId ? jobs.get(activeJobId) : null
    sendJson(response, 200, {
      ok: true,
      runtime,
      app: appInfo(),
      permissions,
      settings: settingsView(settings),
      jobs: recentJobs(),
      activeJobId: active && active.status === 'running' ? active.id : null,
    })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/settings`) {
    const body = await readJsonBody(request)
    const settings = await loadSettings()
    const providerRaw = asString(body.provider)
    if (providerRaw && !PROVIDERS.includes(providerRaw as ProviderId)) {
      throw new HttpError(400, '未知的模型服务')
    }
    if (providerRaw) settings.provider = providerRaw as ProviderId
    if (typeof body.model === 'string') settings.model = body.model.trim().slice(0, 200)
    if (typeof body.slow === 'boolean') settings.slow = body.slow
    if (typeof body.runtimePath === 'string') settings.runtimePath = body.runtimePath.trim().slice(0, 500)
    if (typeof body.customBaseUrl === 'string') {
      const baseUrl = body.customBaseUrl.trim().replace(/\/+$/, '').slice(0, 500)
      if (baseUrl) {
        let parsed: URL
        try {
          parsed = new URL(baseUrl)
        } catch {
          throw new HttpError(400, '自定义 Base URL 不是合法地址')
        }
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          throw new HttpError(400, '自定义 Base URL 仅支持 http:// 或 https://')
        }
      }
      settings.customBaseUrl = baseUrl
    }

    const slot = KEY_SLOTS[settings.provider]
    if (body.clearKey === true && slot) {
      delete settings.keys[slot]
    }
    if (typeof body.apiKey === 'string' && body.apiKey.trim()) {
      if (!slot) throw new HttpError(400, '当前模型服务不使用 API Key（或为自动检测）')
      settings.keys[slot] = body.apiKey.trim()
    }

    await saveSettings(settings)
    sendJson(response, 200, {
      ok: true,
      settings: settingsView(settings),
      runtime: runtimeInfo(settings),
    })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/run`) {
    const settings = await loadSettings()
    const runtime = runtimeInfo(settings)
    if (!runtime.ready) {
      sendJson(response, 200, {
        ok: false,
        code: 'runtime_missing',
        error: `OpenSky 运行时未就绪，缺少：${runtime.missing.join('、') || '运行时文件'}`,
        runtime,
      })
      return
    }
    if (activeJobId) {
      const active = jobs.get(activeJobId)
      if (active && active.status === 'running') {
        sendJson(response, 200, { ok: false, code: 'busy', error: '当前有 OpenSky 任务正在执行，请等待完成或先取消。' })
        return
      }
      activeJobId = null
    }
    const body = await readJsonBody(request)
    const text = typeof body.request === 'string' ? body.request.trim() : ''
    if (!text) {
      sendJson(response, 200, { ok: false, code: 'empty', error: '请输入要交给 OpenSky 执行的指令' })
      return
    }
    if (text.length > MAX_REQUEST_CHARS) {
      sendJson(response, 200, { ok: false, code: 'too_long', error: `指令过长（最多 ${MAX_REQUEST_CHARS} 个字符）` })
      return
    }
    if (typeof body.slow === 'boolean') settings.slow = body.slow
    const job = spawnJob(settings, runtime, text, settings.slow)
    jobs.set(job.id, job)
    if (job.status === 'running') activeJobId = job.id
    pruneJobs()
    sendJson(response, 200, { ok: true, job: publicJob(job) })
    return
  }

  if (request.method === 'GET' && path === `${PREFIX}/job`) {
    const id = url.searchParams.get('id') || ''
    const job = jobs.get(id)
    if (!job) {
      sendJson(response, 200, { ok: false, code: 'not_found', error: '任务不存在或已过期' })
      return
    }
    sendJson(response, 200, { ok: true, job: publicJob(job) })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/approve`) {
    const body = await readJsonBody(request)
    const jobId = asString(body.jobId)
    const approvalId = asString(body.approvalId)
    const allow = body.allow === true
    const job = jobs.get(jobId)
    if (!job) {
      sendJson(response, 200, { ok: false, code: 'not_found', error: '任务不存在或已过期' })
      return
    }
    if (job.status !== 'running') {
      sendJson(response, 200, { ok: false, code: 'not_running', error: '任务已结束，无需审批' })
      return
    }
    const approval = job.approvals.find(item => item.id === approvalId)
    if (!approval) {
      sendJson(response, 200, { ok: false, code: 'not_found', error: '审批请求不存在' })
      return
    }
    if (approval.status !== 'pending') {
      sendJson(response, 200, { ok: false, code: 'closed', error: '该审批已处理或已过期' })
      return
    }
    if (!job.child || !job.child.connected) {
      sendJson(response, 200, { ok: false, code: 'child_gone', error: 'OpenSky 任务已退出' })
      return
    }
    try {
      job.child.send({ type: 'approval_response', id: approvalId, allow })
    } catch (error) {
      sendJson(response, 200, { ok: false, code: 'send_failed', error: error instanceof Error ? error.message : String(error) })
      return
    }
    approval.status = allow ? 'allowed' : 'denied'
    job.events.push({ type: 'approval_result', approvalId, allowed: allow })
    sendJson(response, 200, { ok: true, job: publicJob(job) })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/cancel`) {
    const body = await readJsonBody(request)
    const job = jobs.get(asString(body.jobId))
    if (!job) {
      sendJson(response, 200, { ok: false, code: 'not_found', error: '任务不存在或已过期' })
      return
    }
    if (job.status !== 'running') {
      sendJson(response, 200, { ok: false, code: 'not_running', error: '任务已结束' })
      return
    }
    job.status = 'cancelled'
    job.error = ''
    job.finishedAt = nowIso()
    for (const approval of job.approvals) {
      if (approval.status === 'pending') approval.status = 'expired'
    }
    job.events.push({ type: 'cancelled', text: '已取消' })
    if (activeJobId === job.id) activeJobId = null
    try {
      job.child?.kill('SIGTERM')
    } catch {
      // 进程已退出时忽略。
    }
    sendJson(response, 200, { ok: true, job: publicJob(job) })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/open-app`) {
    const body = await readJsonBody(request)
    const app = appInfo()
    if (!app.installed) {
      sendJson(response, 200, {
        ok: false,
        code: 'app_missing',
        error: '本机未安装 OpenSky 官方桌面端',
        downloadUrl: app.downloadUrl,
      })
      return
    }
    try {
      const withSettings = body.settings === true
      if (app.platform === 'darwin') {
        const args = [app.path]
        if (withSettings) args.push('--args', '--settings')
        await launchDetached('/usr/bin/open', args)
      } else if (app.platform === 'win32') {
        await launchDetached(app.path, withSettings ? ['--settings'] : [])
      } else {
        await launchDetached(app.path, withSettings ? ['--settings'] : [])
      }
      sendJson(response, 200, { ok: true })
    } catch (error) {
      sendJson(response, 200, { ok: false, code: 'launch_failed', error: error instanceof Error ? error.message : String(error) })
    }
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/open-url`) {
    const body = await readJsonBody(request)
    const target = asString(body.target)
    const urls: Record<string, string> = {
      github: OPEN_SKY_REPO,
      releases: OPEN_SKY_RELEASES,
      readme: OPEN_SKY_README,
      license: OPEN_SKY_LICENSE,
    }
    const urlToOpen = urls[target]
    if (!urlToOpen) throw new HttpError(400, '未知的链接目标')
    await openExternal(urlToOpen)
    sendJson(response, 200, { ok: true })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/open-pane`) {
    const body = await readJsonBody(request)
    await openPane(asString(body.pane))
    sendJson(response, 200, { ok: true })
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/open-folder`) {
    const body = await readJsonBody(request)
    const target = asString(body.target)
    const settings = await loadSettings()
    const dir = target === 'runtime' ? runtimeInfo(settings).path : target === 'data' ? DATA_DIR : ''
    if (!dir) throw new HttpError(400, '未知的目录')
    if (!existsSync(dir)) throw new HttpError(400, `目录不存在：${dir}`)
    try {
      if (process.platform === 'darwin') await launchDetached('/usr/bin/open', [dir])
      else if (process.platform === 'win32') await launchDetached('explorer.exe', [dir])
      else await launchDetached('xdg-open', [dir])
      sendJson(response, 200, { ok: true })
    } catch (error) {
      sendJson(response, 200, { ok: false, code: 'open_failed', error: error instanceof Error ? error.message : String(error) })
    }
    return
  }

  if (request.method === 'POST' && path === `${PREFIX}/runtime/install`) {
    const body = await readJsonBody(request)
    const settings = await loadSettings()
    const repair = body.repair === true
    const result = await installRuntime(settings, repair)
    sendJson(response, 200, { ok: true, runtime: runtimeInfo(settings), ...result })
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
    'lanbao-opensky: host routes',
  )

  ctx.effect(() => () => {
    for (const job of jobs.values()) {
      if (job.status === 'running') {
        job.status = 'cancelled'
        try {
          job.child?.kill('SIGTERM')
        } catch {
          // 宿主卸载时忽略。
        }
      }
    }
    activeJobId = null
  }, 'lanbao-opensky: cleanup jobs')
}