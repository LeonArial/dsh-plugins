const DEFAULT_BRIDGE = 'ws://127.0.0.1:28110/bridge'
const OA_LOGIN = 'https://app.cscec8b.com.cn/portalwebii/index.html#/home'

const bridgeInput = document.getElementById('bridgeUrl')
const tokenInput = document.getElementById('token')
const dot = document.getElementById('dot')
const statusText = document.getElementById('statusText')
const statusAt = document.getElementById('statusAt')

/**
 * 支持直接粘贴工作台「复制配对信息」的整段文本：
 *   桥地址：ws://127.0.0.1:28110/bridge
 *   配对令牌：xxxx
 * 也支持只粘贴令牌。
 */
function extractPairing(raw) {
  const text = String(raw || '').trim()
  const bridgeMatch = text.match(/ws:\/\/127\.0\.0\.1:\d+\/bridge/)
  const tokenMatch = text.match(/配对令牌[:：]\s*([A-Za-z0-9_-]{16,})/)
    || text.match(/(?:token|令牌)[:：]?\s*([A-Za-z0-9_-]{16,})/i)
    || text.match(/([A-Za-z0-9_-]{32,})/)
  const plainToken = text && !/[\s:：]/.test(text) ? text : null
  return {
    bridgeUrl: bridgeMatch ? bridgeMatch[0] : null,
    token: tokenMatch ? tokenMatch[1] : plainToken,
  }
}

function applyPairingInput() {
  const parsed = extractPairing(tokenInput.value)
  if (parsed.bridgeUrl) bridgeInput.value = parsed.bridgeUrl
  if (parsed.token && parsed.token !== tokenInput.value.trim()) {
    tokenInput.value = parsed.token
    statusText.textContent = '已识别配对信息，点「保存并连接」'
    dot.className = 'dot'
  }
}

async function load() {
  const stored = await chrome.storage.local.get(['config', 'status'])
  const config = stored.config || {}
  bridgeInput.value = config.bridgeUrl || DEFAULT_BRIDGE
  tokenInput.value = config.token || ''
  renderStatus(stored.status || {})
}

function renderStatus(status) {
  const ws = String(status.ws || '未连接')
  statusText.textContent = ws
  statusAt.textContent = status.at ? `更新于 ${new Date(status.at).toLocaleTimeString('zh-CN', { hour12: false })}` : ''
  dot.className = 'dot'
  if (ws === '已连接') dot.classList.add('ok')
  else if (ws.includes('失败') || ws.includes('未配置')) dot.classList.add('bad')
}

async function save() {
  const bridgeUrl = bridgeInput.value.trim() || DEFAULT_BRIDGE
  if (!bridgeUrl.startsWith('ws://127.0.0.1:') && !bridgeUrl.startsWith('wss://127.0.0.1:')) {
    statusText.textContent = '桥地址必须是 127.0.0.1 的 ws/wss 地址'
    dot.className = 'dot bad'
    return
  }
  const parsed = extractPairing(tokenInput.value)
  if (parsed.bridgeUrl) {
    bridgeInput.value = parsed.bridgeUrl
  }
  const token = parsed.token || ''
  if (!token || token.length < 16) {
    statusText.textContent = '配对令牌格式不正确：请粘贴工作台的整段配对信息，或只粘贴令牌'
    dot.className = 'dot bad'
    return
  }
  const effectiveBridge = bridgeInput.value.trim() || DEFAULT_BRIDGE
  if (!effectiveBridge.startsWith('ws://127.0.0.1:') && !effectiveBridge.startsWith('wss://127.0.0.1:')) {
    statusText.textContent = '桥地址必须是 127.0.0.1 的 ws/wss 地址'
    dot.className = 'dot bad'
    return
  }
  await chrome.storage.local.set({ config: { bridgeUrl: effectiveBridge, token } })
  chrome.runtime.sendMessage({ type: 'reconnect' })
  statusText.textContent = '正在连接…'
  dot.className = 'dot'
}

async function testBridge() {
  const bridgeUrl = bridgeInput.value.trim() || DEFAULT_BRIDGE
  let base
  try {
    const url = new URL(bridgeUrl)
    base = `${url.protocol === 'wss:' ? 'https' : 'http'}://${url.host}`
  } catch {
    statusText.textContent = '桥地址格式不正确'
    dot.className = 'dot bad'
    return
  }

  try {
    const response = await fetch(base + '/health', { cache: 'no-store' })
    const payload = await response.json()
    if (payload?.ok !== true) throw new Error('本机桥返回异常')
    statusText.textContent = payload.extensionConnected ? '本机桥在线，扩展已连接' : '本机桥在线，扩展尚未连接'
    dot.className = payload.extensionConnected ? 'dot ok' : 'dot'
  } catch (error) {
    statusText.textContent = `无法连接本机桥：${error?.message || error}`
    dot.className = 'dot bad'
  }
}

async function reconnect() {
  chrome.runtime.sendMessage({ type: 'reconnect' })
  statusText.textContent = '正在重新连接…'
  dot.className = 'dot'
}

function openOa() {
  chrome.tabs.create({ url: OA_LOGIN })
}

tokenInput.addEventListener('input', applyPairingInput)
tokenInput.addEventListener('paste', () => setTimeout(applyPairingInput, 0))

document.getElementById('save').addEventListener('click', () => { void save() })
document.getElementById('test').addEventListener('click', () => { void testBridge() })
document.getElementById('reconnect').addEventListener('click', () => { void reconnect() })
document.getElementById('openOa').addEventListener('click', openOa)

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.status) renderStatus(changes.status.newValue || {})
})

void load()