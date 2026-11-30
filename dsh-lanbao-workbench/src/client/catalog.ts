import catalogJson from '../assets/catalog.json'

export type CatalogSystem = {
  id: string
  label: string
  baseUrl: string
  entryUrl: string
  color: string
}

export type CatalogCategory = {
  id: string
  system: string
  parentId: string | null
  name: string
  path: string
  sort: number
  icon: string | null
}

export type CatalogItem = {
  id: string
  system: string
  kind: string
  name: string
  description: string | null
  categoryId: string | null
  categoryPath: string
  icon: string | null
  open: { url: string }
  tags?: Record<string, string | number | null>
  source?: string
}

export type Catalog = {
  schemaVersion: number
  generatedAt: string
  systems: CatalogSystem[]
  categories: CatalogCategory[]
  items: CatalogItem[]
}

export const catalog = catalogJson as unknown as Catalog

const systemsById = new Map(catalog.systems.map(system => [system.id, system]))

export function getSystem(id: string): CatalogSystem | undefined {
  return systemsById.get(id)
}

export function catalogSystems(): CatalogSystem[] {
  return catalog.systems
}

export function itemsOf(system: string): CatalogItem[] {
  return catalog.items.filter(item => item.system === system)
}

export function categoriesOf(system: string): CatalogCategory[] {
  return catalog.categories
    .filter(category => category.system === system)
    .slice()
    .sort((left, right) => left.path.localeCompare(right.path, 'zh-Hans-CN'))
}

const childrenByParent = new Map<string, string[]>()
for (const category of catalog.categories) {
  if (!category.parentId) continue
  const list = childrenByParent.get(category.parentId) ?? []
  list.push(category.id)
  childrenByParent.set(category.parentId, list)
}

export function descendantCategoryIds(categoryId: string): Set<string> {
  const result = new Set<string>()
  const queue = [categoryId]
  while (queue.length > 0) {
    const current = queue.pop() as string
    if (result.has(current)) continue
    result.add(current)
    for (const child of childrenByParent.get(current) ?? []) queue.push(child)
  }
  return result
}

export function countItemsInCategory(system: string, categoryId: string): number {
  const ids = descendantCategoryIds(categoryId)
  return catalog.items.filter(item => item.system === system && item.categoryId && ids.has(item.categoryId)).length
}

export function filterItems(system: string, categoryId: string, query: string): CatalogItem[] {
  const categoryIds = categoryId === 'all' ? null : descendantCategoryIds(categoryId)
  const needle = query.trim().toLowerCase()

  const result = catalog.items.filter(item => {
    if (item.system !== system) return false
    if (categoryIds && (!item.categoryId || !categoryIds.has(item.categoryId))) return false
    if (!needle) return true

    const haystack = [
      item.name,
      item.description ?? '',
      item.categoryPath,
      ...Object.values(item.tags ?? {}).map(value => (value === null ? '' : String(value))),
    ]
      .join(' ')
      .toLowerCase()

    return haystack.includes(needle)
  })

  if (system === 'oa-desktop') {
    result.sort((left, right) =>
      left.categoryPath.localeCompare(right.categoryPath, 'zh-Hans-CN')
      || left.name.localeCompare(right.name, 'zh-Hans-CN'))
  }

  return result
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, '')
}

/**
 * 模糊匹配：先按子串命中打分，命中不了再按字符顺序做子序列匹配。
 * 返回 -1 表示不匹配。
 */
function fuzzyScore(text: string, term: string): number {
  const haystack = normalize(text)
  const needle = normalize(term)
  if (!needle) return 0

  const at = haystack.indexOf(needle)
  if (at >= 0) return 1000 - Math.min(at, 200)

  let cursor = 0
  let first = -1
  for (const char of needle) {
    const found = haystack.indexOf(char, cursor)
    if (found < 0) return -1
    if (first < 0) first = found
    cursor = found + 1
  }
  return 500 - Math.min(first, 200) - Math.min(haystack.length - needle.length, 200) * 0.1
}

export function searchAllItems(query: string): CatalogItem[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (terms.length === 0) return []

  const scored: Array<{ item: CatalogItem; score: number }> = []

  for (const item of catalog.items) {
    const system = systemsById.get(item.system)
    const fields: Array<{ text: string; weight: number }> = [
      { text: item.name, weight: 4 },
      { text: item.categoryPath, weight: 2 },
      { text: item.description ?? '', weight: 1.5 },
      { text: Object.values(item.tags ?? {}).filter(value => value !== null).join(' '), weight: 1 },
      { text: system?.label ?? '', weight: 1 },
    ]

    let total = 0
    let matched = true

    for (const term of terms) {
      let best = -1
      for (const field of fields) {
        const score = fuzzyScore(field.text, term)
        if (score >= 0) best = Math.max(best, score * field.weight)
      }
      if (best < 0) {
        matched = false
        break
      }
      total += best
    }

    if (matched) scored.push({ item, score: total })
  }

  return scored
    .sort((left, right) => right.score - left.score || left.item.name.localeCompare(right.item.name, 'zh-Hans-CN'))
    .map(entry => entry.item)
}

export function kindLabel(kind: string): string {
  if (kind === 'bpm-template') return '流程模板'
  if (kind === 'quick-process') return '快捷流程'
  if (kind === 'dosm-service') return '工单服务'
  return kind
}

export function itemTag(item: CatalogItem): string | null {
  const tags = item.tags ?? {}
  if (tags.templateId) return `模板 ${tags.templateId}`
  if (tags.processId) return `流程 ${tags.processId}`
  return null
}