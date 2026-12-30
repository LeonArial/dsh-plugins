import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { laborAlertCount, safetySummary, todayString } from '../analytics.ts'
import type { ClientState } from '../types.ts'
import type { ViewKey } from './views.ts'
import { NavIcon } from './icons.tsx'
import type { NavIconName } from './icons.tsx'
import { Toast, todayText } from './components.tsx'
import { fetchState } from './api.ts'
import { Overview } from './modules/Overview.tsx'
import { Flows } from './modules/Flows.tsx'
import { Violations } from './modules/Violations.tsx'
import { Complaints } from './modules/Complaints.tsx'
import { LaborList } from './modules/Labor.tsx'
import { Settings } from './modules/Settings.tsx'

const NAV: { key: ViewKey; label: string; icon: NavIconName }[] = [
  { key: 'dashboard', label: '概览', icon: 'dashboard' },
  { key: 'flows', label: '流程中心', icon: 'flows' },
  { key: 'violations', label: '违章台账', icon: 'violations' },
  { key: 'complaints', label: '投诉台账', icon: 'complaints' },
  { key: 'labor', label: '劳务人员', icon: 'labor' },
  { key: 'settings', label: '项目与设置', icon: 'settings' },
]

export function SafetyPage(_props: PropsRuntime<'main'>) {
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
      setError(result.error ?? '无法读取安监数据')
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
    setFocusId(entityId)
  }

  const today = todayText()
  const summary = useMemo(() => (state ? safetySummary(state, today) : null), [state, today])
  const laborAlerts = useMemo(() => (state ? laborAlertCount(state, today) : 0), [state, today])

  if (loading && !state) {
    return (
      <div className="lbs-root">
        <div className="lbs-content"><div className="lbs-empty">正在读取安监数据…</div></div>
      </div>
    )
  }

  if (!state) {
    return (
      <div className="lbs-root">
        <div className="lbs-content">
          <div className="lbs-empty">
            安监数据加载失败：{error || '未知错误'}
            <div className="lbs-inline" style={{ justifyContent: 'center', marginTop: 12 }}>
              <button type="button" className="lbs-btn lbs-btn-primary" onClick={() => { void load() }}>重试</button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  function countOf(key: ViewKey): number | undefined {
    if (!summary) return undefined
    if (key === 'flows') return summary.pendingFlows
    if (key === 'violations') return summary.openViolations
    if (key === 'complaints') return summary.openComplaints
    if (key === 'labor') return laborAlerts
    if (key === 'settings') return state?.projects.length
    return undefined
  }

  const props = { state, onState: setState, notify, onNavigate: navigate, focusId }

  return (
    <div className="lbs-root">
      <header className="lbs-top">
        <div>
          <h1>安监工作台</h1>
          <p>
            {summary ? `在建项目 ${summary.activeProjects} · 在场劳务 ${summary.onSiteLabors} · 测评通过率 ${summary.examPassRate}% · 本月不良行为 ${summary.monthlyViolations}` : ''}
          </p>
        </div>
        <div className="lbs-top-actions">
          <span className="lbs-small lbs-dim">安监员：{state.settings.currentUser || '未设置'}</span>
          <button type="button" className="lbs-btn" onClick={() => { void load() }} disabled={loading}>{loading ? '刷新中…' : '刷新'}</button>
        </div>
      </header>

      <div className="lbs-body">
        <nav className="lbs-nav" aria-label="安监功能">
          {NAV.map((item) => {
            const count = countOf(item.key)
            return (
              <button
                key={item.key}
                type="button"
                className={`lbs-nav-item${view === item.key ? ' is-active' : ''}`}
                onClick={() => setView(item.key)}
              >
                <NavIcon name={item.icon} />
                <span>{item.label}</span>
                {count !== undefined && count > 0 ? <span className="lbs-nav-count">{count}</span> : null}
              </button>
            )
          })}
        </nav>

        <div className="lbs-content">
          {view === 'dashboard' ? <Overview {...props} /> : null}
          {view === 'flows' ? <Flows {...props} /> : null}
          {view === 'violations' ? <Violations {...props} /> : null}
          {view === 'complaints' ? <Complaints {...props} /> : null}
          {view === 'labor' ? <LaborList {...props} /> : null}
          {view === 'settings' ? <Settings {...props} /> : null}
        </div>
      </div>

      <Toast message={toast} />
    </div>
  )
}