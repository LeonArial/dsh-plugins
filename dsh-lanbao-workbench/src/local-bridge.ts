/**
 * 插件内置的 OA 助手桥。
 *
 * 浏览器扩展作为 worker 连接本机 WebSocket；插件向扩展下发工具调用，
 * 扩展在 OA 页面上下文里带 Cookie 执行后回传结果。桥只监听 127.0.0.1。
 */
import { createServer, type Server } from 'node:http'
import type { IncomingMessage } from 'node:http'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { WebSocket, WebSocketServer } from 'ws'

const HOST = '127.0.0.1'
const PORT = 28110
const TOKEN_FILE = join(homedir(), '.dsh', 'lanbao-workbench', 'bridge.json')
const HEARTBEAT_MS = 25_000
const CLIENT_TIMEOUT_MS = 10_000

export type BridgePluginInfo = {
  name?: string
  version?: string
  [key: string]: unknown
} | null

export type LocalBridgeStatus = {
  listening: boolean
  port: number
  extensionConnected: boolean
  plugin: BridgePluginInfo
  pendingCalls: number
  pairing: { wsUrl: string; token: string }
  error?: string
}

type PendingCall = {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
  timer: ReturnType<typeof setTimeout>
}

let server: Server | null = null
let wss: WebSocketServer | null = null
let socket: WebSocket | null = null
let pluginInfo: BridgePluginInfo = null
let token = ''
let bridgeError: string | null = null
let heartbeatTimer: ReturnType<typeof setInterval> | null = null
let lastPong = 0
let sequence = 0
const pending = new Map<string, PendingCall>()

function loadToken(): string {
  try {
    const raw = JSON.parse(readFileSync(TOKEN_FILE, 'utf8')) as { token?: unknown }
    if (typeof raw.token === 'string' && raw.token.length >= 16) return raw.token
  } catch {
    // 首次运行或文件损坏时重新生成
  }

  const generated = randomBytes(24).toString('hex')
  try {
    mkdirSync(dirname(TOKEN_FILE), { recursive: true })
    writeFileSync(TOKEN_FILE, JSON.stringify({ token: generated, createdAt: new Date().toISOString() }, null, 2), {
      mode: 0o600,
    })
    chmodSync(TOKEN_FILE, 0o600)
  } catch {
    // 无法持久化时仍使用本次生成的 token
  }
  return generated
}

function tokenMatches(candidate: unknown): boolean {
  if (typeof candidate !== 'string') return false
  const left = Buffer.from(candidate)
  const right = Buffer.from(token)
  return left.length === right.length && timingSafeEqual(left, right)
}

function sendJson(socketLike: WebSocket, payload: unknown): void {
  if (socketLike.readyState === WebSocket.OPEN) socketLike.send(JSON.stringify(payload))
}

function rejectPending(message: string): void {
  for (const [id, call] of pending) {
    clearTimeout(call.timer)
    call.reject(new Error(message))
    pending.delete(id)
  }
}

function handleToolResult(message: Record<string, unknown>): void {
  const id = typeof message.id === 'string' ? message.id : ''
  const call = pending.get(id)
  if (!call) return
  pending.delete(id)
  clearTimeout(call.timer)
  if (message.ok === true) {
    call.resolve(message.data)
  } else {
    call.reject(new Error(typeof message.error === 'string' ? message.error : '扩展执行失败'))
  }
}

function attachSocket(ws: WebSocket): void {
  let authenticated = false
  const handshakeTimer = setTimeout(() => {
    if (!authenticated) ws.close(4001, 'auth timeout')
  }, 5000)

  ws.on('message', (raw) => {
    let message: Record<string, unknown>
    try {
      message = JSON.parse(raw.toString()) as Record<string, unknown>
    } catch {
      return
    }

    if (!authenticated) {
      if (message.t !== 'hello' || !tokenMatches(message.token)) {
        ws.close(4001, 'invalid token')
        return
      }
      authenticated = true
      clearTimeout(handshakeTimer)
      if (socket && socket !== ws) {
        try { socket.close(4002, 'replaced by a newer extension') } catch { /* ignore */ }
      }
      socket = ws
      pluginInfo = (message.ext && typeof message.ext === 'object')
        ? message.ext as BridgePluginInfo
        : { name: typeof message.ext === 'string' ? message.ext : 'lanbao-oa-helper', version: String(message.version ?? '') }
      lastPong = Date.now()
      sendJson(ws, { t: 'hello-ok', bridge: 'lanbao-workbench' })
      return
    }

    if (message.t === 'pong') {
      lastPong = Date.now()
      return
    }
    if (message.t === 'ping') {
      sendJson(ws, { t: 'pong' })
      return
    }
    if (message.t === 'tool-result') {
      handleToolResult(message)
    }
  })

  ws.on('pong', () => { lastPong = Date.now() })

  ws.on('close', () => {
    clearTimeout(handshakeTimer)
    if (socket === ws) {
      socket = null
      pluginInfo = null
      rejectPending('浏览器扩展已断开')
    }
  })

  ws.on('error', () => {
    // close 事件负责清理
  })
}

function handleUpgrade(req: IncomingMessage, socketLike: import('node:stream').Duplex, head: Buffer): void {
  if (!wss) return
  const url = new URL(req.url ?? '/', `http://${HOST}:${PORT}`)
  if (url.pathname !== '/bridge') {
    socketLike.destroy()
    return
  }
  wss.handleUpgrade(req, socketLike, head, (ws) => {
    wss?.emit('connection', ws, req)
  })
}

function handleHttp(req: IncomingMessage, res: import('node:http').ServerResponse): void {
  const url = new URL(req.url ?? '/', `http://${HOST}:${PORT}`)
  const send = (body: unknown): void => {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    res.end(JSON.stringify(body))
  }

  if (req.method === 'GET' && url.pathname === '/health') {
    send({
      ok: true,
      bridge: 'lanbao-workbench',
      extensionConnected: socket !== null,
      plugin: pluginInfo,
      pendingCalls: pending.size,
    })
    return
  }

  if (req.method === 'GET' && url.pathname === '/pairing') {
    send({ wsUrl: `ws://${HOST}:${PORT}/bridge`, token })
    return
  }

  res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify({ ok: false, error: '未知路径' }))
}

export async function startLocalBridge(): Promise<void> {
  if (server) return
  token = loadToken()
  bridgeError = null

  server = createServer(handleHttp)
  wss = new WebSocketServer({ noServer: true })
  wss.on('connection', (ws) => attachSocket(ws))
  server.on('upgrade', handleUpgrade)

  await new Promise<void>((resolve, reject) => {
    const onError = (error: Error): void => {
      bridgeError = error.message
      reject(error)
    }
    server?.once('error', onError)
    server?.listen(PORT, HOST, () => {
      server?.removeListener('error', onError)
      server?.on('error', (error) => { bridgeError = error.message })
      resolve()
    })
  })

  heartbeatTimer = setInterval(() => {
    if (!socket) return
    if (Date.now() - lastPong > HEARTBEAT_MS * 2 + 5000) {
      try { socket.terminate() } catch { /* ignore */ }
      return
    }
    try { socket.ping() } catch { /* ignore */ }
  }, HEARTBEAT_MS)
}

export function stopLocalBridge(): void {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
  }
  rejectPending('桥已停止')
  try { socket?.close(1001, 'bridge stopped') } catch { /* ignore */ }
  socket = null
  pluginInfo = null
  try { wss?.close() } catch { /* ignore */ }
  wss = null
  try { server?.close() } catch { /* ignore */ }
  server = null
}

export function getLocalBridgeStatus(): LocalBridgeStatus {
  return {
    listening: server !== null,
    port: PORT,
    extensionConnected: socket !== null,
    plugin: pluginInfo,
    pendingCalls: pending.size,
    pairing: { wsUrl: `ws://${HOST}:${PORT}/bridge`, token },
    error: bridgeError ?? undefined,
  }
}

export function callExtensionTool(tool: string, args: Record<string, unknown>, timeoutMs = CLIENT_TIMEOUT_MS): Promise<unknown> {
  return new Promise((resolve, reject) => {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      reject(new Error('浏览器扩展未连接。请加载蓝宝 OA 助手扩展并完成配对。'))
      return
    }
    const id = `${Date.now()}-${++sequence}`
    const timer = setTimeout(() => {
      pending.delete(id)
      reject(new Error('扩展响应超时'))
    }, timeoutMs)
    pending.set(id, { resolve, reject, timer })
    try {
      sendJson(socket, { t: 'tool', id, tool, args })
    } catch (error) {
      pending.delete(id)
      clearTimeout(timer)
      reject(error instanceof Error ? error : new Error(String(error)))
    }
  })
}