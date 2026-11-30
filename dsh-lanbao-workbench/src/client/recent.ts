const STORAGE_KEY = 'lanbao-workbench:recent:v1'
const MAX_RECENT = 8

export type RecentEntry = {
  id: string
  name: string
  system: string
  url: string
  at: number
}

function readStorage(): RecentEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((entry): entry is RecentEntry => {
        if (!entry || typeof entry !== 'object') return false
        const record = entry as Record<string, unknown>
        return typeof record.id === 'string'
          && typeof record.name === 'string'
          && typeof record.system === 'string'
          && typeof record.url === 'string'
      })
      .slice(0, MAX_RECENT)
  } catch {
    return []
  }
}

function writeStorage(entries: RecentEntry[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  } catch {
    // localStorage 不可用时静默降级为本次会话内存
  }
}

export function loadRecent(): RecentEntry[] {
  return readStorage()
}

export function rememberRecent(entry: Omit<RecentEntry, 'at'>): RecentEntry[] {
  const next = [
    { ...entry, at: Date.now() },
    ...readStorage().filter(item => item.id !== entry.id),
  ].slice(0, MAX_RECENT)
  writeStorage(next)
  return next
}

export function clearRecent(): RecentEntry[] {
  writeStorage([])
  return []
}