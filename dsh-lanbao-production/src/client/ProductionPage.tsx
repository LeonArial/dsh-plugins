import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { buildTodos, projectSummary } from '../analytics.ts'
import type { ClientState } from '../types.ts'
import type { ViewKey } from './views.ts'
import { NavIcon } from './icons.tsx'
import type { NavIconName } from './icons.tsx'
import { Toast, todayText } from './components.tsx'
import { fetchState } from './api.ts'
import { Dashboard } from './modules/Dashboard.tsx'
import { Schedule } from './modules/Schedule.tsx'
import { Interleaving } from './modules/Interleaving.tsx'
import { Issues } from './modules/Issues.tsx'
import { Resources } from './modules/Resources.tsx'
import { Subcontractors } from './modules/Subcontractors.tsx'
import { Changes } from './modules/Changes.tsx'
import { Todos } from './modules/Todos.tsx'
import { Settings } from './modules/Settings.tsx'

const NAV: { key: ViewKey; label: string; icon: NavIconName }[] = [
  { key: 'dashboard', label: '概览', icon: 'dashboard' },
  { key: 'schedule', label: '总进度计划', icon: 'schedule' },
  { key: 'interleaving', label: '工序穿插', icon: 'interleave' },
  { key: 'issues', label: '安全质量', icon: 'issues' },
  { key: 'resources', label: '人材机', icon: 'resources' },
  { key: 'subcontractors', label: '分包考核', icon: 'subcontractors' },
  { key: 'changes', label: '签证变更', icon: 'changes' },
  { key: 'todos', label: '待办预警', icon: 'todos' },
  { key: 'settings', label: '设置', icon: 'settings' },
]

export function ProductionPage(_props: PropsRuntime<'main'>) {
  const [state, setState] = useState<ClientState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [view, setView] = useState<ViewKey>('dashboard')
  const [toast, setToast] = useState<string | null>(null)
  const [focusId, setFocusId] = useState<string | undefined>()
  const toastTimer = useRef<number | null>(null)
  const alive = useRef(true)

  const notify = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => {
      if (alive.current) setToast(null)
      toastTimer.current = null
    }, 4200)
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    const result = await fetchState()
    if (!alive.current) return
    if (result.ok && result.state) {
      setState(result.state)
      setError('')
    } else {
      setError(result.error ?? '无法读取生产数据')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    alive.current = true
    void load()
    return () => {
      alive.current = false
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    }
  }, [load])

  function navigate(next: ViewKey, entityId?: string): void {
    setView(next)
    if (entityId) setFocusId(entityId)
  }

  const today = todayText()
  const summary = useMemo(() => (state ? projectSummary(state, today) : null), [state, today])
  const todoCount = useMemo(() => (state ? buildTodos(state, today).length : 0), [state, today])

  if (loading && !state) {
    return (
      <div className="lbp-root">
        <div className="lbp-content"><div className="lbp-empty">正在读取生产数据…</div></div>
      </div>
    )
  }

  if (!state) {
    return (
      <div className="lbp-root">
        <div className="lbp-content">
          <div className="lbp-empty">
            生产数据加载失败：{error || '未知错误'}
            <div className="lbp-inline" style={{ justifyContent: 'center', marginTop: 12 }}>
              <button type="button" className="lbp-btn lbp-btn-primary" onClick={() => { void load() }}>重试</button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  function countOf(key: ViewKey): number | undefined {
    if (!summary) return undefined
    if (key === 'schedule') return state?.tasks.length
    if (key === 'interleaving') return state ? buildTodos(state, today).filter(todo => todo.type === 'interleave').length : undefined
    if (key === 'issues') return summary.openIssues
    if (key === 'resources') return summary.dueResources + summary.overdueResources
    if (key === 'subcontractors') return state?.subcontractors.length
    if (key === 'changes') return summary.openChanges
    if (key === 'todos' && todoCount > 0) return todoCount
    return undefined
  }

  const props = {
    state,
    onState: setState,
    notify,
    onNavigate: navigate,
    focusId,
  }

  return (
    <div className="lbp-root">
      <header className="lbp-top">
        <div>
          <h1>生产经理工作台</h1>
          <p>
            {state.project.name || '未命名项目'}
            {summary ? ` · 总体进度 ${summary.overallProgress}% / 计划 ${summary.plannedProgress}% · 偏差 ${summary.variance >= 0 ? '+' : ''}${summary.variance}%` : ''}
          </p>
        </div>
        <div className="lbp-top-actions">
          {summary && summary.highRisks > 0 ? <span className="lbp-tag is-bad">高风险 {summary.highRisks}</span> : null}
          {todoCount > 0 ? <span className="lbp-tag is-warn">待办 {todoCount}</span> : null}
          <button type="button" className="lbp-btn" onClick={() => { void load() }} disabled={loading}>{loading ? '刷新中…' : '刷新'}</button>
        </div>
      </header>

      <div className="lbp-body">
        <nav className="lbp-nav" aria-label="生产管理功能">
          {NAV.map((item) => {
            const count = countOf(item.key)
            return (
              <button
                key={item.key}
                type="button"
                className={`lbp-nav-item${view === item.key ? ' is-active' : ''}`}
                onClick={() => setView(item.key)}
              >
                <NavIcon name={item.icon} />
                <span>{item.label}</span>
                {count !== undefined && count > 0 ? <span className="lbp-nav-count">{count}</span> : null}
              </button>
            )
          })}
        </nav>

        <div className="lbp-content">
          {view === 'dashboard' ? <Dashboard {...props} /> : null}
          {view === 'schedule' ? <Schedule {...props} /> : null}
          {view === 'interleaving' ? <Interleaving {...props} /> : null}
          {view === 'issues' ? <Issues {...props} /> : null}
          {view === 'resources' ? <Resources {...props} /> : null}
          {view === 'subcontractors' ? <Subcontractors {...props} /> : null}
          {view === 'changes' ? <Changes {...props} /> : null}
          {view === 'todos' ? <Todos {...props} /> : null}
          {view === 'settings' ? <Settings {...props} /> : null}
        </div>
      </div>

      <Toast message={toast} />
    </div>
  )
}