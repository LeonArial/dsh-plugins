import { PROVIDER_META } from './types.ts'
import type { JobEvent, ProviderId, SettingsView } from './types.ts'

export interface ProviderSummary {
  label: string
  ok: boolean
  detail: string
  tone: 'ok' | 'warn' | 'bad' | 'info' | 'muted'
}

export function providerSummary(settings: SettingsView): ProviderSummary {
  const meta = PROVIDER_META[settings.provider]
  const model = settings.model.trim() || meta.defaultModel
  const provider = settings.provider

  if (provider === 'openrouter' || provider === 'vercel' || provider === 'custom') {
    const slot = provider as 'openrouter' | 'vercel' | 'custom'
    const keys = settings.keys[slot]
    const hasKey = keys.saved || keys.env
    if (provider === 'custom') {
      const hasBase = Boolean(settings.customBaseUrl.trim()) || settings.customEnvBaseUrl
      if (!hasBase) {
        return { label: '自定义网关', ok: false, detail: '缺少 Base URL', tone: 'warn' }
      }
      if (!settings.model.trim()) {
        return { label: '自定义网关', ok: false, detail: '缺少模型 ID', tone: 'warn' }
      }
      return { label: '自定义网关', ok: true, detail: settings.model.trim(), tone: 'ok' }
    }
    if (!hasKey) {
      return { label: meta.short, ok: false, detail: '未配置 API Key', tone: 'warn' }
    }
    return { label: meta.short, ok: true, detail: model, tone: 'ok' }
  }

  if (provider === 'auto') {
    const detected = settings.keys.openrouter.env || settings.keys.vercel.env || settings.customEnvBaseUrl
    if (detected) {
      return { label: '自动检测', ok: true, detail: '检测到环境变量', tone: 'ok' }
    }
    return { label: '自动检测', ok: false, detail: '本地命令可用，AI 需配置模型', tone: 'warn' }
  }

  if (provider === 'ollama') {
    return { label: 'Ollama', ok: true, detail: model, tone: 'info' }
  }

  return { label: 'ChatGPT', ok: true, detail: model || 'Codex 登录态', tone: 'info' }
}

export function formatClock(iso: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function friendlyError(message: string): { title: string; detail: string } {
  const raw = message.trim()
  const lower = raw.toLowerCase()
  if (!raw) return { title: '执行失败', detail: 'OpenSky 未返回错误详情。' }

  if (lower.includes('no provider configured')) {
    return {
      title: '尚未配置模型服务',
      detail: '本地命令（如 open downloads、scroll down、label 测试）无需模型即可执行；自然语言桌面控制需要先在「模型与权限」选择模型服务并配置 API Key。',
    }
  }
  if (/set [a-z0-9_]+_api_key/i.test(raw) || /set opensky_custom_base_url/i.test(raw)) {
    return {
      title: '模型服务配置不完整',
      detail: `${raw}\n请到「模型与权限」补齐 API Key、Base URL 或模型 ID 后重试。`,
    }
  }
  if (lower === 'action cancelled' || lower.includes('action cancelled')) {
    return { title: '操作已拒绝', detail: '你拒绝了该批桌面操作，OpenSky 没有向桌面发送输入。' }
  }
  if (lower === 'cancelled' || lower.includes('cancelled')) {
    return { title: '任务已取消', detail: 'OpenSky 已停止当前任务。' }
  }
  if (lower.includes('you took control')) {
    return { title: '操作已暂停', detail: '检测到你接管了鼠标或键盘，OpenSky 已停止本次操作。' }
  }
  if (lower.includes('which window has focus') || lower.includes('typing can’t be checked') || lower.includes("typing can't be checked")) {
    return {
      title: 'macOS 暂不支持模型键入/按键',
      detail: 'OpenSky headless CLI 在 macOS/Windows 上无法读取焦点窗口，因此模型提出的键入（type）和按键（press）批次会被拒绝；纯点击批次仍可使用，内置本地命令不受影响。这是上游限制。',
    }
  }
  if (lower.includes('the target changed') || lower.includes('target changed')) {
    return { title: '目标区域已变化', detail: '审批期间窗口、焦点或屏幕内容发生变化，OpenSky 没有发送输入。请重新下达指令。' }
  }
  if (lower.includes('check your desktop session and permissions') || lower.includes('screencapture') || lower.includes('ffmpeg')) {
    return {
      title: '屏幕截图失败',
      detail: `${raw}\n请在「模型与权限」检查 macOS 屏幕录制权限；如刚授权，请重启蓝宝后再试。`,
    }
  }
  if (lower.includes('codex')) {
    return { title: 'Codex CLI 不可用', detail: `${raw}\n如使用 ChatGPT 服务，请先在终端执行 codex login，并确认本机已安装 Codex CLI。` }
  }
  if (lower.includes('cannot find module') || lower.includes('koffi')) {
    return { title: 'OpenSky 运行时依赖缺失', detail: `${raw}\n请到「模型与权限」修复运行时依赖，或重新检测运行时路径。` }
  }
  return { title: '执行失败', detail: raw }
}

export function eventStepNames(event: JobEvent): string[] {
  if (!Array.isArray(event.steps)) return []
  return event.steps
    .map(step => (step && typeof step.action === 'string' ? step.action : ''))
    .filter(Boolean)
}

export function markEventText(event: JobEvent): string {
  const action = typeof event.action === 'string' ? event.action : 'mark'
  const text = typeof event.text === 'string' && event.text ? ` “${event.text}”` : ''
  const x = typeof event.x === 'number' ? Math.round(event.x) : null
  const y = typeof event.y === 'number' ? Math.round(event.y) : null
  const at = x !== null && y !== null ? `（位置 ${x}, ${y}）` : ''
  return `标记 ${action}${text}${at}`
}

export function providerLabel(provider: ProviderId | string): string {
  if (provider && provider in PROVIDER_META) return PROVIDER_META[provider as ProviderId].short
  return String(provider || '自动检测')
}