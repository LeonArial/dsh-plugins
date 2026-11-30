import { searchCatalogItems } from './search.js'

const OA_LOGIN = 'https://app.cscec8b.com.cn/portalwebii/index.html#/home'
const OA_PENDING =
  'https://dp.cscec8b.com.cn:28444/main-mobile/portal/6974925013506605732/main-mobile/portal/spacemenu/-1503878751196866604'

const tabsEl = document.getElementById('tabs')
const listEl = document.getElementById('list')
const searchEl = document.getElementById('search')
const dotEl = document.getElementById('dot')
const statusTextEl = document.getElementById('statusText')

let catalog = null
let systemId = 'oa-desktop'
let query = ''

async function loadCatalog() {
  const response = await fetch(chrome.runtime.getURL('catalog.json'), { cache: 'no-store' })
  catalog = await response.json()
  renderTabs()
  renderList()
}

function renderTabs() {
  tabsEl.replaceChildren()
  for (const system of catalog.systems) {
    const count = catalog.items.filter(item => item.system === system.id).length
    const button = document.createElement('button')
    button.className = 'tab' + (system.id === systemId ? ' active' : '')
    button.textContent = `${system.label} ${count}`
    button.addEventListener('click', () => {
      systemId = system.id
      query = ''
      searchEl.value = ''
      renderTabs()
      renderList()
    })
    tabsEl.appendChild(button)
  }
}

function renderList() {
  if (!catalog) return
  const needle = query.trim()
  const searching = needle.length > 0
  const source = searching
    ? searchCatalogItems(catalog.items, needle, catalog.systems)
    : catalog.items.filter(item => item.system === systemId)
  const items = source.slice(0, 80)
  const systemLabels = new Map(catalog.systems.map(system => [system.id, system.label]))

  listEl.replaceChildren()
  if (items.length === 0) {
    const empty = document.createElement('div')
    empty.className = 'empty'
    empty.textContent = '没有匹配的流程'
    listEl.appendChild(empty)
    return
  }

  for (const item of items) {
    const row = document.createElement('div')
    row.className = 'item'

    const main = document.createElement('div')
    main.className = 'item-main'
    const name = document.createElement('div')
    name.className = 'item-name'
    name.textContent = item.name
    name.title = item.name
    const path = document.createElement('div')
    path.className = 'item-path'
    const pathText = searching
      ? `${systemLabels.get(item.system) || item.system} · ${item.categoryPath}`
      : item.categoryPath
    path.textContent = pathText
    path.title = pathText
    main.append(name, path)

    const action = document.createElement('button')
    action.textContent = '发起'
    action.addEventListener('click', event => {
      event.stopPropagation()
      chrome.tabs.create({ url: item.open.url })
      window.close()
    })

    row.append(main, action)
    row.addEventListener('click', () => {
      chrome.tabs.create({ url: item.open.url })
      window.close()
    })
    listEl.appendChild(row)
  }
}

async function refreshStatus() {
  const response = await chrome.runtime.sendMessage({ type: 'status' })
  const ws = String(response?.status?.ws || '未连接')
  statusTextEl.textContent = ws
  dotEl.className = 'dot'
  if (ws === '已连接') dotEl.classList.add('ok')
  else if (ws.includes('失败') || ws.includes('未配置')) dotEl.classList.add('bad')
}

searchEl.addEventListener('input', () => {
  query = searchEl.value
  renderList()
})

document.getElementById('pending').addEventListener('click', () => {
  chrome.tabs.create({ url: OA_PENDING })
  window.close()
})
document.getElementById('login').addEventListener('click', () => {
  chrome.tabs.create({ url: OA_LOGIN })
  window.close()
})
document.getElementById('settings').addEventListener('click', () => {
  chrome.runtime.openOptionsPage()
})

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.status) void refreshStatus()
})

void loadCatalog()
void refreshStatus()