/**
 * 工作台与「蓝宝 OA 助手」扩展之间的业务封装。
 *
 * 数据通道完全在插件进程内：local-bridge 负责 WebSocket 与配对，
 * 这里只做工具调用、待办归一化和缓存。
 */
import { callExtensionTool, getLocalBridgeStatus } from './local-bridge.ts'
import type { BridgePluginInfo } from './local-bridge.ts'

const PENDING_CACHE_MS = 20_000

export type BridgeStatus = {
  bridgeUp: boolean
  bridgeUrl: string
  pluginConnected: boolean
  plugin?: BridgePluginInfo
  pendingCalls?: number
  pairing?: { wsUrl: string; token: string }
  error?: string
}

export type PendingAffair = {
  affairId: string
  title: string
  caseId: string | null
  templateId: string | null
  appName: string | null
  state: string | null
  subState: string | null
  nodeName: string | null
  prevNodeName: string | null
  currentPendingNodeName: string | null
  currentPendingMemberIds: string | null
  nodePermissionName: string | null
  attachmentFlag: boolean | null
  billCode: string | null
  startTime: number | null
  receiveTime: number | null
  dealTime: number | null
  startDepartmentId: string | null
}

export type BridgeErrorCode = 'bridge_down' | 'extension_down' | 'auth_required' | 'detail_unavailable' | 'bridge_error'

export class BridgeError extends Error {
  readonly code: BridgeErrorCode

  constructor(message: string, code: BridgeErrorCode) {
    super(message)
    this.name = 'BridgeError'
    this.code = code
  }
}

function text(value: unknown): string | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') return value.trim() === '' ? null : value
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    const preferred = record.zh_CN ?? Object.values(record)[0]
    return typeof preferred === 'string' ? preferred : null
  }
  return String(value)
}

function numeric(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function normalizeAffair(raw: Record<string, unknown>): PendingAffair {
  return {
    affairId: String(raw.affairId ?? raw.id ?? ''),
    title: text(raw.title) || '（无标题）',
    caseId: text(raw.caseId),
    templateId: text(raw.templateId),
    appName: text(raw.appName),
    state: text(raw.state),
    subState: text(raw.subState),
    nodeName: text(raw.nodeName),
    prevNodeName: text(raw.prevNodeName),
    currentPendingNodeName: text(raw.currentPendingNodeName),
    currentPendingMemberIds: text(raw.currentPendingMemberIds),
    nodePermissionName: text(raw.nodePermissionName),
    attachmentFlag: typeof raw.attachmentFlag === 'boolean' ? raw.attachmentFlag : null,
    billCode: text(raw.billCode),
    startTime: numeric(raw.startTime),
    receiveTime: numeric(raw.receiveTime),
    dealTime: numeric(raw.dealTime),
    startDepartmentId: text(raw.startDepartmentId),
  }
}

function classifyError(message: string): BridgeErrorCode {
  if (message.includes('扩展未连接') || message.includes('扩展已断开')) return 'extension_down'
  if (/登录|会话.*(过期|失效)|login[-_ ]?required/i.test(message)) return 'auth_required'
  if (message.includes('模板未学习') || message.includes('未取得详情路由') || message.includes('未取得单据')) return 'detail_unavailable'
  return 'bridge_error'
}

export function getBridgeStatus(): BridgeStatus {
  const status = getLocalBridgeStatus()
  return {
    bridgeUp: status.listening,
    bridgeUrl: status.pairing.wsUrl,
    pluginConnected: status.extensionConnected,
    plugin: status.plugin,
    pendingCalls: status.pendingCalls,
    pairing: status.pairing,
    error: status.error,
  }
}

let pendingCache: { at: number; items: PendingAffair[] } | null = null

export async function listPending(force = false, pageSize = 20): Promise<PendingAffair[]> {
  if (!force && pendingCache && Date.now() - pendingCache.at < PENDING_CACHE_MS) {
    return pendingCache.items
  }

  let data: unknown
  try {
    data = await callExtensionTool('oa_list_affairs', {
      state: 'PENDING',
      pageNumber: 1,
      pageSize: Math.max(1, Math.min(pageSize, 100)),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new BridgeError(message, classifyError(message))
  }

  const list = Array.isArray(data) ? data : []
  const items = list
    .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object')
    .map(normalizeAffair)

  pendingCache = { at: Date.now(), items }
  return items
}

export type AffairDetail = {
  affair: {
    affairId: string
    webUrl: string
    [key: string]: unknown
  }
}

export async function getAffairDetail(affairId: string): Promise<AffairDetail> {
  let data: unknown
  try {
    data = await callExtensionTool('oa_get_affair_url', { affairId })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new BridgeError(message, classifyError(message))
  }

  const record = data && typeof data === 'object' ? data as Record<string, unknown> : {}
  const webUrl = typeof record.webUrl === 'string' ? record.webUrl : ''
  if (!webUrl) {
    throw new BridgeError('未取得单据详情地址', 'detail_unavailable')
  }
  return { affair: { affairId, webUrl } }
}

export type ProcessResult = {
  affairId: string
  action: 'read'
  result: unknown
}

export async function readAffair(affairId: string, content = ''): Promise<ProcessResult> {
  let data: unknown
  try {
    data = await callExtensionTool('oa_read_affair', { affairId, content })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new BridgeError(message, classifyError(message))
  }

  pendingCache = null
  const record = data && typeof data === 'object' ? data as Record<string, unknown> : {}
  return {
    affairId,
    action: 'read',
    result: record.result ?? data,
  }
}
