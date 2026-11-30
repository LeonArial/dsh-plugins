/**
 * 全局模糊搜索：子串优先，其次按字符顺序做子序列匹配。
 * 与工作台的 searchAllItems 保持同一套规则。
 */
function normalize(value) {
  return String(value || '').toLowerCase().replace(/\s+/g, '')
}

function fuzzyScore(text, term) {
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

export function searchCatalogItems(items, query, systems) {
  const terms = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (terms.length === 0) return []

  const systemById = new Map((systems || []).map(system => [system.id, system]))
  const scored = []

  for (const item of items) {
    const system = systemById.get(item.system)
    const fields = [
      { text: item.name, weight: 4 },
      { text: item.categoryPath, weight: 2 },
      { text: item.description || '', weight: 1.5 },
      { text: Object.values(item.tags || {}).filter(value => value !== null).join(' '), weight: 1 },
      { text: system ? system.label : '', weight: 1 },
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