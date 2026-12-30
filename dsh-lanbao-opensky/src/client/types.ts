export type ProviderId = 'auto' | 'openrouter' | 'vercel' | 'custom' | 'ollama' | 'chatgpt'

export interface RuntimeInfo {
  ready: boolean
  path: string
  version: string
  missing: string[]
}

export interface AppInfo {
  platform: string
  installed: boolean
  path: string
  version: string
  downloadUrl: string
}

export interface PermissionsInfo {
  platform: string
  accessibility: boolean | null
  screenRecording: boolean | null
  note: string
}

export interface KeyStatus {
  saved: boolean
  env: boolean
}

export interface SettingsView {
  provider: ProviderId
  model: string
  customBaseUrl: string
  slow: boolean
  runtimePath: string
  keys: Record<'openrouter' | 'vercel' | 'custom', KeyStatus>
  customEnvBaseUrl: boolean
}

export interface SettingsDraft {
  provider: ProviderId
  model: string
  customBaseUrl: string
  slow: boolean
  runtimePath: string
  apiKey: string
  clearKey: boolean
}

export interface ApprovalStep {
  action: string
  summary: string
}

export interface ApprovalRecord {
  id: string
  status: 'pending' | 'allowed' | 'denied' | 'expired'
  steps: ApprovalStep[]
  createdAt: string
}

export interface JobEvent {
  type: string
  text?: string
  message?: string
  steps?: Array<{ action?: string; text?: string; x?: number; y?: number }>
  approvalId?: string
  allowed?: boolean
  action?: string
  x?: number
  y?: number
  [key: string]: unknown
}

export interface JobView {
  id: string
  request: string
  status: 'running' | 'done' | 'error' | 'cancelled'
  provider: ProviderId
  createdAt: string
  finishedAt: string
  answer: string
  error: string
  events: JobEvent[]
  approvals: ApprovalRecord[]
}

export interface StateResponse {
  ok: true
  runtime: RuntimeInfo
  app: AppInfo
  permissions: PermissionsInfo
  settings: SettingsView
  jobs: JobView[]
  activeJobId: string | null
}

export interface SettingsResponse {
  ok: true
  settings: SettingsView
  runtime: RuntimeInfo
}

export interface RunResponse {
  ok: true
  job: JobView
}

export interface JobResponse {
  ok: true
  job: JobView
}

export interface InstallRuntimeResponse {
  ok: true
  runtime: RuntimeInfo
  path: string
  version: string
  steps: string[]
}

export const PROVIDER_META: Record<ProviderId, {
  label: string
  short: string
  description: string
  env: string
  keySlot?: 'openrouter' | 'vercel' | 'custom'
  defaultModel: string
  modelPlaceholder: string
}> = {
  auto: {
    label: '自动检测（环境变量）',
    short: '自动检测',
    description: '按 OPENROUTER_API_KEY、AI_GATEWAY_API_KEY、OPENSKY_CUSTOM_BASE_URL 自动选择。无需模型配置也能执行本地命令。',
    env: 'OPENROUTER_API_KEY / AI_GATEWAY_API_KEY / OPENSKY_CUSTOM_BASE_URL',
    defaultModel: '',
    modelPlaceholder: '留空使用所选服务默认模型',
  },
  openrouter: {
    label: 'OpenRouter',
    short: 'OpenRouter',
    description: '通过 OpenRouter 调用视觉模型，需要 OPENROUTER_API_KEY；每轮会把当前主屏截图发给服务商。',
    env: 'OPENROUTER_API_KEY',
    keySlot: 'openrouter',
    defaultModel: 'openai/gpt-6.1-terra',
    modelPlaceholder: '默认 openai/gpt-6.1-terra',
  },
  vercel: {
    label: 'Vercel AI Gateway',
    short: 'Vercel',
    description: '通过 Vercel AI Gateway 调用视觉模型，需要 AI_GATEWAY_API_KEY。',
    env: 'AI_GATEWAY_API_KEY',
    keySlot: 'vercel',
    defaultModel: 'openai/gpt-6.1-terra',
    modelPlaceholder: '默认 openai/gpt-6.1-terra',
  },
  custom: {
    label: '自定义 OpenAI 兼容网关',
    short: '自定义网关',
    description: '对接企业内部或自建 OpenAI 兼容视觉模型网关，需要 Base URL 和模型 ID；API Key 按网关要求填写。',
    env: 'OPENSKY_CUSTOM_BASE_URL（+ OPENSKY_CUSTOM_API_KEY）',
    keySlot: 'custom',
    defaultModel: '',
    modelPlaceholder: '必填，例如 gpt-4o / qwen-vl-max',
  },
  ollama: {
    label: 'Ollama（本机视觉模型）',
    short: 'Ollama',
    description: '在本机运行视觉模型，不把截图发给云端。需先安装 Ollama 并拉取对应模型（默认 qwen3-vl:2b-instruct）。',
    env: '无需 Key，可用 OPENSKY_OLLAMA_PORT 改端口',
    defaultModel: 'qwen3-vl:2b-instruct',
    modelPlaceholder: '默认 qwen3-vl:2b-instruct',
  },
  chatgpt: {
    label: 'ChatGPT（Codex CLI）',
    short: 'ChatGPT',
    description: '复用本机 codex login 的登录态，无需 API Key；需要本机可用的 Codex CLI。',
    env: '无需 API Key，先执行 codex login',
    defaultModel: '',
    modelPlaceholder: '由 Codex 账号决定，可留空',
  },
}