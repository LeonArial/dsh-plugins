import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { BridgeStatus, PendingItem } from './api.ts'
import { fetchDetailUrl, fetchPending, processAffair } from './api.ts'
import {
  catalogSystems,
  categoriesOf,
  countItemsInCategory,
  filterItems,
  getSystem,
  itemsOf,
  searchAllItems,
} from './catalog.ts'
import type { CatalogItem } from './catalog.ts'
import { OA_LOGIN_URL, OA_PENDING_URL } from './constants.ts'
import { PendingPanel } from './PendingPanel.tsx'
import { ProcessCard } from './ProcessCard.tsx'
import { ProcessWizard } from './ProcessWizard.tsx'
import { clearRecent, loadRecent, rememberRecent } from './recent.ts'
import type { RecentEntry } from './recent.ts'
import { copyText, openExternal } from './open.ts'

const ALL_CATEGORIES = 'all'
const PENDING_POLL_MS = 60_000

export function WorkbenchPage(_props: PropsRuntime<'main'>) {
  const [systemId, setSystemId] = useState('oa-desktop')
  const [query, setQuery] = useState('')
  const [categoryId, setCategoryId] = useState(ALL_CATEGORIES)
  const [recent, setRecent] = useState<RecentEntry[]>(() => loadRecent())
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)
  const alive = useRef(true)

  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatus | null>(null)
  const [pending, setPending] = useState<PendingItem[]>([])
  const [pendingLoading, setPendingLoading] = useState(true)
  const [pendingError, setPendingError] = useState<string | null>(null)
  const [pendingErrorCode, setPendingErrorCode] = useState<string | null>(null)
  const [openingId, setOpeningId] = useState<string | null>(null)
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [pendingHasMore, setPendingHasMore] = useState(false)
  const [wizardOpen, setWizardOpen] = useState(false)

  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => {
      if (alive.current) setToast(null)
      toastTimer.current = null
    }, 4500)
  }, [])

  const refreshPending = useCallback(async (force: boolean) => {
    setPendingLoading(true)
    const result = await fetchPending(20, force)
    if (!alive.current) return
    setBridgeStatus(result.status)
    setPending(result.items)
    setPendingHasMore(result.hasMore === true)
    if (result.ok) {
      setPendingError(null)
      setPendingErrorCode(null)
    } else {
      setPendingError(result.error ?? '待办获取失败')
      setPendingErrorCode(result.code ?? null)
    }
    setPendingLoading(false)
  }, [])

  useEffect(() => {
    alive.current = true
    void refreshPending(false)

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshPending(false)
    }, PENDING_POLL_MS)

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refreshPending(false)
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      alive.current = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    }
  }, [refreshPending])

  const systems = catalogSystems()
  const system = getSystem(systemId) ?? systems[0]
  const systemItems = useMemo(() => itemsOf(systemId), [systemId])
  const categories = useMemo(() => categoriesOf(systemId), [systemId])
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const category of categories) {
      counts.set(category.id, countItemsInCategory(systemId, category.id))
    }
    return counts
  }, [categories, systemId])
  const searching = query.trim().length > 0
  const visibleItems = useMemo(
    () => (searching ? searchAllItems(query) : filterItems(systemId, categoryId, query)),
    [searching, query, systemId, categoryId],
  )

  function selectSystem(id: string) {
    setSystemId(id)
    setCategoryId(ALL_CATEGORIES)
    setQuery('')
  }

  function openCatalogItem(item: CatalogItem) {
    openExternal(item.open.url)
    setRecent(rememberRecent({
      id: item.id,
      name: item.name,
      system: item.system,
      url: item.open.url,
    }))
    showToast('已在系统浏览器打开，登录后即可填写')
  }

  async function copyCatalogItem(item: CatalogItem) {
    const ok = await copyText(item.open.url)
    showToast(ok ? '链接已复制' : '复制失败，请打开浏览器手动复制')
  }

  async function openPending(item: PendingItem) {
    if (openingId) return
    setOpeningId(item.affairId)
    try {
      const result = await fetchDetailUrl(item.affairId)
      if (result.ok && result.url) {
        openExternal(result.url)
        showToast('已打开待办单据')
      } else {
        openExternal(OA_PENDING_URL)
        showToast(result.error ? `未取得单据地址：${result.error}，已打开 OA 待办页` : '未取得单据地址，已打开 OA 待办页')
      }
    } finally {
      if (alive.current) setOpeningId(null)
    }
  }

  async function processPending(item: PendingItem) {
    if (processingId) return
    const confirmed = window.confirm(`确认将「${item.title}」标记为已阅？\n\n此操作会提交到 OA，可能将单据从待办中移除。`)
    if (!confirmed) return

    setProcessingId(item.affairId)
    try {
      const result = await processAffair(item.affairId, 'read')
      if (result.ok) {
        showToast('已提交“已阅”，正在刷新待办')
        await refreshPending(true)
      } else {
        showToast(result.error ? `处理失败：${result.error}` : '处理失败')
      }
    } finally {
      if (alive.current) setProcessingId(null)
    }
  }

  function clearRecentEntries() {
    setRecent(clearRecent())
    showToast('最近打开已清空')
  }

  const hasPending = bridgeStatus?.bridgeUp === true && bridgeStatus.pluginConnected === true

  return (
    <div className="lbw-root">
      <header className="lbw-header">
        <div>
          <h1>流程工作台</h1>
          <p>OA 待办、流程申请与工单服务统一入口</p>
        </div>
        <div className="lbw-header-actions">
          <span className={`lbw-connection ${hasPending ? 'is-on' : 'is-off'}`}>
            <span className="lbw-dot" aria-hidden="true" />
            {hasPending ? '待办已连接' : '待办未连接'}
          </span>
          <button type="button" className="lbw-btn lbw-btn-primary" onClick={() => setWizardOpen(true)}>
            发起流程
          </button>
          <button type="button" className="lbw-btn lbw-btn-ghost" onClick={() => openExternal(OA_LOGIN_URL)}>
            打开 OA
          </button>
        </div>
      </header>

      <PendingPanel
        status={bridgeStatus}
        items={pending}
        loading={pendingLoading}
        error={pendingError}
        errorCode={pendingErrorCode}
        openingId={openingId}
        processingId={processingId}
        hasMore={pendingHasMore}
        onRefresh={(force) => { void refreshPending(force) }}
        onOpen={(item) => { void openPending(item) }}
        onProcess={(item) => { void processPending(item) }}
      />

      <section className="lbw-catalog">
        <div className="lbw-catalog-head">
          <div className="lbw-tabs" role="tablist" aria-label="流程系统">
            {systems.map(item => {
              const count = itemsOf(item.id).length
              const selected = item.id === systemId
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`lbw-tab${selected ? ' is-active' : ''}`}
                  onClick={() => selectSystem(item.id)}
                >
                  {item.label}
                  <span className="lbw-tab-count">{count}</span>
                </button>
              )
            })}
          </div>
          <div className="lbw-catalog-tools">
            <input
              className="lbw-search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="全局搜索流程名称、描述、分类或 ID"
              aria-label="全局搜索流程"
            />
            {searching && (
              <button type="button" className="lbw-btn lbw-btn-ghost" onClick={() => setQuery('')}>
                清除
              </button>
            )}
            <button type="button" className="lbw-btn lbw-btn-ghost" onClick={() => openExternal(system.entryUrl)}>
              打开门户
            </button>
          </div>
        </div>

        <div className="lbw-catalog-body">
          <aside className="lbw-categories" aria-label="流程分类">
            <button
              type="button"
              className={`lbw-category${categoryId === ALL_CATEGORIES ? ' is-active' : ''}`}
              onClick={() => {
                setCategoryId(ALL_CATEGORIES)
                setQuery('')
              }}
            >
              <span className="lbw-category-name">全部</span>
              <span className="lbw-category-count">{systemItems.length}</span>
            </button>
            {categories.map(category => {
              const depth = category.path.split(' / ').length - 1
              const count = categoryCounts.get(category.id) ?? 0
              return (
                <button
                  key={category.id}
                  type="button"
                  title={category.path}
                  className={`lbw-category${categoryId === category.id ? ' is-active' : ''}`}
                  style={{ paddingLeft: `${12 + depth * 14}px` }}
                  onClick={() => {
                    setCategoryId(category.id)
                    setQuery('')
                  }}
                >
                  <span className="lbw-category-name">{category.name}</span>
                  <span className="lbw-category-count">{count}</span>
                </button>
              )
            })}
          </aside>

          <div className="lbw-results">
            {recent.length > 0 && (
              <div className="lbw-recent">
                <div className="lbw-recent-head">
                  <span>最近打开</span>
                  <button type="button" className="lbw-link" onClick={clearRecentEntries}>清空</button>
                </div>
                <div className="lbw-recent-list">
                  {recent.map(entry => (
                    <button
                      key={entry.id}
                      type="button"
                      className="lbw-recent-chip"
                      title={entry.name}
                      onClick={() => openExternal(entry.url)}
                    >
                      {entry.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="lbw-result-count">
              {searching
                ? `全局搜索「${query.trim()}」 · ${visibleItems.length} 个结果`
                : `${visibleItems.length} 个流程`}
            </div>

            {visibleItems.length === 0 ? (
              <div className="lbw-empty">
                <div className="lbw-empty-title">没有匹配的流程</div>
                <div>换个关键词，或切换到其他分类试试。</div>
              </div>
            ) : (
              <div className="lbw-grid">
                {visibleItems.map(item => (
                  <ProcessCard
                    key={item.id}
                    item={item}
                    system={getSystem(item.system) ?? system}
                    onOpen={openCatalogItem}
                    onCopy={item => { void copyCatalogItem(item) }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <footer className="lbw-footer">
        表单将在系统默认浏览器中打开，需要已登录 OA / 工单服务；工作台不保存登录凭据。
      </footer>

      <ProcessWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onOpenItem={openCatalogItem}
      />

      {toast && <div className="lbw-toast" role="status">{toast}</div>}
    </div>
  )
}