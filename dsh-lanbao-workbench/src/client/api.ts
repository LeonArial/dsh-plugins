export type BridgePluginInfo = {
  name?: string
  version?: string
  [key: string]: unknown
} | null

export type BridgeStatus = {
  bridgeUp: boolean
  bridgeUrl: string
  pluginConnected: boolean
  plugin?: BridgePluginInfo
  pendingCalls?: number
  pairing?: { wsUrl: string; token: string }
  error?: string
}

export type PendingItem = {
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

export type PendingResult = {
  ok: boolean
  items: PendingItem[]
  count: number
  hasMore?: boolean
  code?: string
  error?: string
  status: BridgeStatus
}

const OFFLINE_STATUS: BridgeStatus = {
  bridgeUp: false,
  bridgeUrl: 'http://127.0.0.1:28100',
  pluginConnected: false,
}

export async function fetchStatus(): Promise<BridgeStatus> {
  try {
    const response = await fetch('/lanbao-workbench/status', { cache: 'no-store' })
    const payload = await response.json() as { ok?: boolean; status?: BridgeStatus }
    return payload.status ?? OFFLINE_STATUS
  } catch {
    return OFFLINE_STATUS
  }
}

export async function fetchPending(size = 20, force = false): Promise<PendingResult> {
  try {
    const query = new URLSearchParams({ size: String(size), force: force ? '1' : '0' })
    const response = await fetch(`/lanbao-workbench/pending?${query.toString()}`, { cache: 'no-store' })
    const payload = await response.json() as Partial<PendingResult>
    return {
      ok: payload.ok === true,
      items: Array.isArray(payload.items) ? payload.items : [],
      count: typeof payload.count === 'number' ? payload.count : 0,
      hasMore: payload.hasMore === true,
      code: payload.code,
      error: payload.error,
      status: payload.status ?? OFFLINE_STATUS,
    }
  } catch (error) {
    return {
      ok: false,
      items: [],
      count: 0,
      code: 'bridge_down',
      error: error instanceof Error ? error.message : String(error),
      status: OFFLINE_STATUS,
    }
  }
}

export async function fetchDetailUrl(affairId: string): Promise<{ ok: boolean; url?: string; code?: string; error?: string }> {
  try {
    const response = await fetch('/lanbao-workbench/detail', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ affairId }),
      cache: 'no-store',
    })
    return await response.json() as { ok: boolean; url?: string; code?: string; error?: string }
  } catch (error) {
    return { ok: false, code: 'bridge_down', error: error instanceof Error ? error.message : String(error) }
  }
}

export async function processAffair(
  affairId: string,
  action: 'read',
  content = '',
): Promise<{ ok: boolean; code?: string; error?: string }> {
  try {
    const response = await fetch('/lanbao-workbench/process', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ affairId, action, content, confirm: true }),
      cache: 'no-store',
    })
    return await response.json() as { ok: boolean; code?: string; error?: string }
  } catch (error) {
    return { ok: false, code: 'bridge_down', error: error instanceof Error ? error.message : String(error) }
  }
}