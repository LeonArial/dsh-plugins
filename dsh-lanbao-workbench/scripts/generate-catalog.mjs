// 生成流程目录：OA 桌面 72 + OA 移动 4 + 工单服务 59。
// 源数据来自 catalog-src/ 的抓包快照；本脚本只做确定性转换和校验。
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = join(root, 'catalog-src')
const outFile = join(root, 'src/assets/catalog.json')
const extensionCatalogFile = join(root, 'extension/catalog.json')

const OA_BASE = 'https://dp.cscec8b.com.cn:28444'
const DOSM_BASE = 'https://app.cscec8b.com.cn:18090'

const readJson = async name => JSON.parse(await readFile(join(srcDir, name), 'utf8'))

const coverage = await readJson('oa-coverage.json')
const oaTree = await readJson('oa-tree.json')
const mobileQuick = await readJson('mobile-quick.json')
const dosmServices = await readJson('dosm-services.json')
const dosmCategoryRoots = await readJson('dosm-categories.json')

function zhName(value) {
  if (value === null || value === undefined) return ''
  if (typeof value !== 'string') return String(value)
  try {
    const parsed = JSON.parse(value)
    if (parsed && typeof parsed === 'object') return parsed.zh_CN || Object.values(parsed)[0] || ''
  } catch {
    return value
  }
  return value
}

const systems = [
  {
    id: 'oa-desktop',
    label: 'OA 流程',
    baseUrl: OA_BASE,
    entryUrl: `${OA_BASE}/main/portal/bpm/initiate-approval/approval-card`,
    color: '#3b82f6',
  },
  {
    id: 'oa-mobile',
    label: '快捷流程',
    baseUrl: OA_BASE,
    entryUrl: `${OA_BASE}/main-mobile/portal/6974925013506605732/main-mobile/portal/spacemenu/-1503878751196866604`,
    color: '#14b8a6',
  },
  {
    id: 'dosm',
    label: '工单服务',
    baseUrl: DOSM_BASE,
    entryUrl: `${DOSM_BASE}/dosm/dosm/serviceDirectory`,
    color: '#8b5cf6',
  },
]

// ---------- OA 桌面分类 ----------
const oaNodes = new Map(oaTree.map(node => [node.i, node]))
const oaCategoryNodes = oaTree.filter(node => node.t === 0)

function oaCategoryPath(id) {
  const names = []
  let current = oaNodes.get(id)
  const guard = new Set()
  while (current && !guard.has(current.i)) {
    guard.add(current.i)
    names.unshift(zhName(current.n))
    current = current.pi ? oaNodes.get(current.pi) : null
  }
  return names.filter(Boolean).join(' / ')
}

const categories = oaCategoryNodes.map(node => ({
  id: node.i,
  system: 'oa-desktop',
  parentId: node.pi || null,
  name: zhName(node.n),
  path: oaCategoryPath(node.i),
  sort: node.co ?? 0,
  icon: null,
}))

// ---------- OA 桌面模板 ----------
const coverageByTemplate = new Map(coverage.map(item => [item.templateId, item]))
const items = []

for (const node of oaTree.filter(n => n.t === 2)) {
  const info = coverageByTemplate.get(node.i)
  if (!info) continue
  const url = new URL(`${OA_BASE}/main/portal${info.url}`)
  if (!url.searchParams.has('pageOpenMode')) url.searchParams.set('pageOpenMode', 'create')
  items.push({
    id: `oa-desktop:${info.templateId}`,
    system: 'oa-desktop',
    kind: 'bpm-template',
    name: zhName(node.n) || info.name,
    description: null,
    categoryId: node.pi || null,
    categoryPath: oaCategoryPath(node.pi),
    icon: null,
    open: { url: url.href },
    tags: {
      templateId: info.templateId,
      appName: info.appName,
      pageUrl: info.pageUrl,
    },
    source: 'oa-api-capture/api-inventory.json#coverage + raw-capture.json#templateCategoryList',
  })
}

// ---------- OA 移动快捷流程 ----------
const MOBILE_CATEGORY = 'oa-mobile:shortcut'
categories.push({
  id: MOBILE_CATEGORY,
  system: 'oa-mobile',
  parentId: null,
  name: '快捷流程',
  path: '快捷流程',
  sort: 0,
  icon: null,
})

for (const item of mobileQuick) {
  const url = new URL(`${OA_BASE}/main-mobile/child-frame${item.formUrl}`)
  items.push({
    id: `oa-mobile:${item.templateId}`,
    system: 'oa-mobile',
    kind: 'quick-process',
    name: item.name,
    description: null,
    categoryId: MOBILE_CATEGORY,
    categoryPath: '快捷流程',
    icon: item.icon || null,
    open: { url: url.href },
    tags: {
      templateId: item.templateId,
      guid: item.guid,
      appName: item.appName,
      pageUrl: item.pageUrl,
    },
    source: 'mobile-quick-capture/quick-processes.json',
  })
}

// ---------- 工单服务 DOSM ----------
const dosmCategoryById = new Map()

function walkDosmCategory(node, parentPath) {
  const path = parentPath ? `${parentPath} / ${node.name}` : node.name
  dosmCategoryById.set(node.id, node)
  categories.push({
    id: node.id,
    system: 'dosm',
    parentId: node.parentId && node.parentId !== '0' ? node.parentId : null,
    name: node.name,
    path,
    sort: node.sort ?? node.level ?? 0,
    icon: node.icon || null,
  })
  for (const child of node.childrenList || []) walkDosmCategory(child, path)
}

for (const node of dosmCategoryRoots) walkDosmCategory(node, '')

for (const service of dosmServices) {
  const query = new URLSearchParams({
    modelId: service.processId,
    showType: 'create',
    catalogId: service.categoryId,
    testFlag: '0',
  })
  items.push({
    id: `dosm:${service.categoryId}:${service.processId}`,
    system: 'dosm',
    kind: 'dosm-service',
    name: service.processName,
    description: service.processDesc || null,
    categoryId: service.categoryId,
    categoryPath: service.path,
    icon: null,
    open: { url: `${DOSM_BASE}/dosm/dosm/orderCreate?${query.toString()}` },
    tags: {
      processId: service.processId,
      processDefId: service.processDefId,
      catalogId: service.categoryId,
      formId: service.formId || null,
      fieldCount: service.fieldCount ?? null,
    },
    source: 'dosm-api-capture/services-merged.json + raw-catalog.json#catalogList',
  })
}

// ---------- 校验 ----------
const counts = {
  'oa-desktop': items.filter(item => item.system === 'oa-desktop').length,
  'oa-mobile': items.filter(item => item.system === 'oa-mobile').length,
  dosm: items.filter(item => item.system === 'dosm').length,
}
const expected = { 'oa-desktop': 72, 'oa-mobile': 4, dosm: 59 }

for (const [system, expectedCount] of Object.entries(expected)) {
  if (counts[system] !== expectedCount) {
    throw new Error(`目录数量不正确：${system} = ${counts[system]}，期望 ${expectedCount}`)
  }
}

const categoryIds = new Set(categories.map(category => category.id))
const itemIds = new Set()
for (const item of items) {
  if (itemIds.has(item.id)) throw new Error(`目录条目 ID 重复：${item.id}`)
  itemIds.add(item.id)
  if (!item.name) throw new Error(`目录条目缺少名称：${item.id}`)
  if (item.categoryId && !categoryIds.has(item.categoryId)) {
    throw new Error(`目录条目分类不存在：${item.id} -> ${item.categoryId}`)
  }
  if (!/^https:\/\//.test(item.open.url)) throw new Error(`目录条目 URL 非 https：${item.id}`)
  if (item.tags && JSON.stringify(item.tags).includes('undefined')) {
    throw new Error(`目录条目 tags 含 undefined：${item.id}`)
  }
}

for (const category of categories) {
  if (category.parentId && !categoryIds.has(category.parentId)) {
    throw new Error(`分类父级不存在：${category.id} -> ${category.parentId}`)
  }
}

const catalog = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  systems,
  categories,
  items,
}

const json = JSON.stringify(catalog, null, 2)
await writeFile(outFile, json, 'utf8')
await mkdir(join(root, 'extension'), { recursive: true })
await writeFile(extensionCatalogFile, json, 'utf8')
const size = (await stat(outFile)).size
if (size > 400 * 1024) throw new Error(`catalog.json 过大：${size} 字节`)

const categoryCounts = Object.fromEntries(
  systems.map(system => [system.id, categories.filter(category => category.system === system.id).length]),
)

console.log('catalog 生成完成：', {
  items: counts,
  categories: categoryCounts,
  bytes: size,
})
console.log('样例：')
for (const item of items.filter(item => ['oa-desktop:离职申请流程', 'oa-desktop:云汉数科发文流程'].includes(item.id)).slice(0, 1)) {
  console.log(item.name, item.open.url)
}
const mobileSample = items.find(item => item.system === 'oa-mobile')
console.log(mobileSample.name, mobileSample.open.url)
const dosmSample = items.find(item => item.system === 'dosm')
console.log(dosmSample.name, dosmSample.open.url)