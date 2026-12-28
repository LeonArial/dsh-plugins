import { useCallback, useEffect, useRef, useState } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { actions, milestones, projects, reportHistory, risks } from './demoData.ts'
import { NavIcon } from './icons.tsx'
import type { NavIconName } from './icons.tsx'
import { Toast } from './components.tsx'
import {
  ContractsView,
  CostsView,
  GuideView,
  MeetingsView,
  MilestonesView,
  OverviewView,
  ProjectsView,
  ReportsView,
  RisksView,
} from './views.tsx'

type ViewKey = 'overview' | 'projects' | 'milestones' | 'contracts' | 'costs' | 'risks' | 'meetings' | 'reports' | 'guide'

const NAV: { key: ViewKey; label: string; icon: NavIconName }[] = [
  { key: 'overview', label: '总览', icon: 'overview' },
  { key: 'projects', label: '项目档案', icon: 'projects' },
  { key: 'milestones', label: '进度里程碑', icon: 'milestones' },
  { key: 'contracts', label: '合同回款', icon: 'contracts' },
  { key: 'costs', label: '成本', icon: 'costs' },
  { key: 'risks', label: '风险问题', icon: 'risks' },
  { key: 'meetings', label: '会议行动', icon: 'meetings' },
  { key: 'reports', label: '周报月报', icon: 'reports' },
  { key: 'guide', label: '演示说明', icon: 'guide' },
]

export function PmPage(_props: PropsRuntime<'main'>) {
  const [view, setView] = useState<ViewKey>('overview')
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const timer = useRef<number | null>(null)
  const alive = useRef(true)

  const notify = useCallback((message: string) => {
    setToast(message)
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      if (alive.current) setToast(null)
      timer.current = null
    }, 3800)
  }, [])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [])

  const selectedProject = projects.find(project => project.id === selectedProjectId) ?? null

  function countOf(key: ViewKey): number | undefined {
    if (key === 'projects') return projects.length
    if (key === 'milestones') return selectedProjectId ? milestones.filter(item => item.projectId === selectedProjectId).length : milestones.length
    if (key === 'risks') return risks.filter(risk => (!selectedProjectId || risk.projectId === selectedProjectId) && risk.level === 'high' && risk.status !== 'closed').length
    if (key === 'meetings') {
      const late = actions.filter(action => (!selectedProjectId || action.projectId === selectedProjectId) && action.status === 'overdue').length
      return late > 0 ? late : undefined
    }
    if (key === 'reports') return reportHistory.length
    return undefined
  }

  return (
    <div className="lbm-root">
      <header className="lbm-top">
        <div>
          <h1>项目经理工作台</h1>
          <p>{selectedProject ? `${selectedProject.name} · ${selectedProject.manager} · ${selectedProject.stage}` : '多项目组合视图 · 3 个演示项目 · 数据均为虚构'}</p>
        </div>
        <div className="lbm-top-actions">
          <span className="lbm-tag is-warn">演示模式</span>
          <select
            className="lbm-select"
            style={{ maxWidth: 220 }}
            value={selectedProjectId ?? ''}
            onChange={(event) => {
              const next = event.target.value || null
              setSelectedProjectId(next)
              if (view === 'projects' || view === 'guide') setView('overview')
            }}
          >
            <option value="">全部项目（组合）</option>
            {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
          <button type="button" className="lbm-btn lbm-btn-primary" onClick={() => setView('reports')}>生成周报</button>
        </div>
      </header>

      <div className="lbm-body">
        <nav className="lbm-nav" aria-label="项目经理功能">
          {NAV.map((item) => {
            const count = countOf(item.key)
            return (
              <button
                key={item.key}
                type="button"
                className={`lbm-nav-item${view === item.key ? ' is-active' : ''}`}
                onClick={() => setView(item.key)}
              >
                <NavIcon name={item.icon} />
                <span>{item.label}</span>
                {count !== undefined && count > 0 ? <span className="lbm-nav-count">{count}</span> : null}
              </button>
            )
          })}
        </nav>

        <div className="lbm-content">
          {view === 'overview' ? <OverviewView selectedProjectId={selectedProjectId} onSelectProject={setSelectedProjectId} onNavigate={next => setView(next as ViewKey)} notify={notify} /> : null}
          {view === 'projects' ? <ProjectsView selectedProjectId={selectedProjectId} onSelectProject={(id) => { setSelectedProjectId(id); setView('overview') }} onNavigate={next => setView(next as ViewKey)} notify={notify} /> : null}
          {view === 'milestones' ? <MilestonesView selectedProjectId={selectedProjectId} onSelectProject={setSelectedProjectId} onNavigate={next => setView(next as ViewKey)} notify={notify} /> : null}
          {view === 'contracts' ? <ContractsView selectedProjectId={selectedProjectId} onSelectProject={setSelectedProjectId} onNavigate={next => setView(next as ViewKey)} notify={notify} /> : null}
          {view === 'costs' ? <CostsView selectedProjectId={selectedProjectId} onSelectProject={setSelectedProjectId} onNavigate={next => setView(next as ViewKey)} notify={notify} /> : null}
          {view === 'risks' ? <RisksView selectedProjectId={selectedProjectId} onSelectProject={setSelectedProjectId} onNavigate={next => setView(next as ViewKey)} notify={notify} /> : null}
          {view === 'meetings' ? <MeetingsView selectedProjectId={selectedProjectId} onSelectProject={setSelectedProjectId} onNavigate={next => setView(next as ViewKey)} notify={notify} /> : null}
          {view === 'reports' ? <ReportsView selectedProjectId={selectedProjectId} onSelectProject={setSelectedProjectId} onNavigate={next => setView(next as ViewKey)} notify={notify} /> : null}
          {view === 'guide' ? <GuideView selectedProjectId={selectedProjectId} onSelectProject={setSelectedProjectId} onNavigate={next => setView(next as ViewKey)} notify={notify} /> : null}
        </div>
      </div>

      <Toast message={toast} />
    </div>
  )
}