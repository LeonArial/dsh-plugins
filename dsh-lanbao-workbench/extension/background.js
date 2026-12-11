import { getAffairUrl, listAffairs, readAffair } from './oa.js'

const DEFAULT_BRIDGE = 'ws://127.0.0.1:28110/bridge'
const KEEPALIVE_ALARM = 'lanbao-oa-helper-keepalive'

let socket = null
let socketToken = null
let reconnectTimer = null
let reconnectDelay = 1000
let pingTimer = null

async function getConfig() {
  const stored = await chrome.storage.local.get('config')
  return { bridgeUrl: DEFAULT_BRIDGE, token: '', ...(stored.config || {}) }
}

async function setStatus(patch) {
  const current = (await chrome.storage.local.get('status')).status || {}
  await chrome.storage.local.set({
    status: { ...current, ...patch, at: new Date().toISOString() },
  })
}

function stopTimers() {
  if (pingTimer) {
    clearInterval(pingTimer)
    pingTimer = null
  }
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
}

function disconnect() {
  stopTimers()
  if (socket) {
    try { socket.close() } catch { /* ignore */ }
  }
  socket = null
  socketToken = null
}

async function connect() {
  const config = await getConfig()
  if (!config.token) {
    await setStatus({ ws: '未配置配对令牌' })
    return
  }

  if (socket && [0, 1].includes(socket.readyState) && socket.url === config.bridgeUrl && socketToken === config.token) {
    return
  }

  disconnect()

  let next
  try {
    next = new WebSocket(config.bridgeUrl)
  } catch (error) {
    await setStatus({ ws: '连接失败: ' + (error?.message || error) })
    return
  }
  socket = next
  socketToken = config.token

  next.onopen = () => {
    reconnectDelay = 1000
    next.send(JSON.stringify({
      t: 'hello',
      token: config.token,
      ext: 'lanbao-oa-helper',
      version: chrome.runtime.getManifest().version,
    }))
    pingTimer = setInterval(() => {
      if (socket === next && next.readyState === WebSocket.OPEN) {
        next.send(JSON.stringify({ t: 'ping' }))
      }
    }, 25_000)
    void setStatus({ ws: '已连接' })
  }

  next.onmessage = async event => {
    let message
    try {
      message = JSON.parse(event.data)
    } catch {
      return
    }

    if (message.t === 'ping') {
      next.send(JSON.stringify({ t: 'pong' }))
      return
    }
    if (message.t === 'hello-ok') {
      await setStatus({ ws: '已连接' })
      return
    }
    if (!message.id || !message.tool) return

    try {
      let data
      if (message.tool === 'oa_list_affairs') {
        data = await listAffairs(
          message.args?.state || 'PENDING',
          message.args?.pageNumber,
          message.args?.pageSize,
        )
      } else if (message.tool === 'oa_get_affair_url') {
        data = await getAffairUrl(message.args?.affairId)
      } else if (message.tool === 'oa_read_affair') {
        data = await readAffair(message.args?.affairId, message.args?.content)
      } else {
        throw new Error('未知工具: ' + message.tool)
      }
      if (socket === next && next.readyState === WebSocket.OPEN) {
        next.send(JSON.stringify({ t: 'tool-result', id: message.id, ok: true, data }))
      }
    } catch (error) {
      if (socket === next && next.readyState === WebSocket.OPEN) {
        next.send(JSON.stringify({
          t: 'tool-result',
          id: message.id,
          ok: false,
          error: String(error?.message || error),
        }))
      }
    }
  }

  next.onclose = () => {
    if (socket !== next) return
    socket = null
    socketToken = null
    stopTimers()
    void setStatus({ ws: '未连接' })
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      void connect()
    }, reconnectDelay)
    reconnectDelay = Math.min(reconnectDelay * 2, 30_000)
  }

  next.onerror = () => {}
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(KEEPALIVE_ALARM, { periodInMinutes: 1 })
  void connect()
})

chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create(KEEPALIVE_ALARM, { periodInMinutes: 1 })
  void connect()
})

chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name !== KEEPALIVE_ALARM) return
  if (!socket || socket.readyState > 1) void connect()
})

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.config) void connect()
})

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'reconnect') {
    disconnect()
    void connect()
    sendResponse({ ok: true })
    return true
  }
  if (message?.type === 'status') {
    chrome.storage.local.get('status').then(stored => {
      sendResponse({ ok: true, status: stored.status || {} })
    })
    return true
  }
  sendResponse({ ok: false })
  return false
})

void connect()