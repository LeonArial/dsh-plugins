import { useCallback, useEffect, useRef, useState } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { ACTIVE_STAGES } from '../types.ts'
import type { ClientState } from '../types.ts'
import type { ViewKey } from './views.ts'
import { NavIcon } from './icons.tsx'
import type { NavIconName } from './icons.tsx'
import { Toast, todayText } from './components.tsx'
import { fetchState } from './api.ts'
import { Dashboard } from './modules/Dashboard.tsx'
import { Positions } from './modules/Positions.tsx'
import { Resumes } from './modules/Resumes.tsx'
import { Candidates } from './modules/Candidates.tsx'
import { Communications } from './modules/Communications.tsx'
import { Interviews } from './modules/Interviews.tsx'
import { Stats } from './modules/Stats.tsx'
import { Settings } from './modules/Settings.tsx'

const NAV: { key: ViewKey; label: string; icon: NavIconName }[] = [
  { key: 'dashboard', label: '概览', icon: 'dashboard' },
  { key: 'positions', label: '岗位与画像', icon: 'position' },
  { key: 'resumes', label: '简历库', icon: 'resume' },
  { key: 'candidates', label: '候选人', icon: 'candidate' },
  { key: 'communications', label: '电话沟通', icon: 'phone' },
  { key: 'interviews', label: '面试', icon: 'interview' },
  { key: 'stats', label: '统计分析', icon: 'stats' },
  { key: 'settings', label: '设置', icon: 'settings' },
]

export function RecruitmentPage(_props: PropsRuntime<'main'>) {
  const [state, setState] = useState<ClientState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [view, setView] = useState<ViewKey>('dashboard')
  const [toast, setToast] = useState<string | null>(null)
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | undefined>()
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
      setError(result.error ?? '无法读取招聘数据')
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

  function navigate(next: ViewKey, candidateId?: string): void {
    setView(next)
    if (candidateId) setSelectedCandidateId(candidateId)
  }

  if (loading && !state) {
    return (
      <div className="lbr-root">
        <div className="lbr-content">
          <div className="lbr-empty">正在读取招聘数据…</div>
        </div>
      </div>
    )
  }

  if (!state) {
    return (
      <div className="lbr-root">
        <div className="lbr-content">
          <div className="lbr-empty">
            招聘数据加载失败：{error || '未知错误'}
            <div className="lbr-inline" style={{ justifyContent: 'center', marginTop: 12 }}>
              <button type="button" className="lbr-btn lbr-btn-primary" onClick={() => { void load() }}>重试</button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const activeCount = state.candidates.filter(
    candidate => candidate.status === 'active' && ACTIVE_STAGES.includes(candidate.stage),
  ).length
  const today = todayText()
  const dueCount = state.candidates.filter(
    candidate => candidate.status === 'active' && ACTIVE_STAGES.includes(candidate.stage)
      && candidate.nextFollowUpAt && candidate.nextFollowUpAt <= today,
  ).length

  function countOf(key: ViewKey): number | undefined {
    if (key === 'resumes') return state?.resumes.length
    if (key === 'positions') return state?.positions.length
    if (key === 'candidates') return activeCount
    if (key === 'dashboard' && dueCount > 0) return dueCount
    return undefined
  }

  const props = {
    state,
    onState: setState,
    notify,
    onNavigate: navigate,
    initialCandidateId: selectedCandidateId,
  }

  return (
    <div className="lbr-root">
      <header className="lbr-top">
        <div>
          <h1>招聘工作台</h1>
          <p>岗位画像 · 简历匹配 · 电话沟通 · 面试跟进 · 飞书提醒</p>
        </div>
        <div className="lbr-top-actions">
          {dueCount > 0 ? <span className="lbr-tag is-warn">今日待跟进 {dueCount}</span> : null}
          <button type="button" className="lbr-btn" onClick={() => { void load() }} disabled={loading}>{loading ? '刷新中…' : '刷新'}</button>
        </div>
      </header>

      <div className="lbr-body">
        <nav className="lbr-nav" aria-label="招聘功能">
          {NAV.map(item => {
            const count = countOf(item.key)
            return (
              <button
                key={item.key}
                type="button"
                className={`lbr-nav-item${view === item.key ? ' is-active' : ''}`}
                onClick={() => setView(item.key)}
              >
                <NavIcon name={item.icon} />
                <span>{item.label}</span>
                {count !== undefined ? <span className="lbr-nav-count">{count}</span> : null}
              </button>
            )
          })}
        </nav>

        <div className="lbr-content">
          {view === 'dashboard' ? <Dashboard {...props} /> : null}
          {view === 'positions' ? <Positions {...props} /> : null}
          {view === 'resumes' ? <Resumes {...props} /> : null}
          {view === 'candidates' ? <Candidates {...props} /> : null}
          {view === 'communications' ? <Communications {...props} /> : null}
          {view === 'interviews' ? <Interviews {...props} /> : null}
          {view === 'stats' ? <Stats {...props} /> : null}
          {view === 'settings' ? <Settings {...props} /> : null}
        </div>
      </div>

      <Toast message={toast} />
    </div>
  )
}