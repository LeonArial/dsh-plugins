import { useMemo } from 'react'
import { buildTodos, projectSummary, todayString } from '../../analytics.ts'
import type { ModuleProps } from '../views.ts'
import { Empty, SectionHeader, Tag, formatDate, todayText } from '../components.tsx'

export function Dashboard({ state, onNavigate }: ModuleProps) {
  const today = todayText()
  const summary = useMemo(() => projectSummary(state, today), [state, today])
  const todos = useMemo(() => buildTodos(state, today), [state, today])
  const highTodos = todos.filter(todo => todo.severity === 'high')
  const delayedTasks = state.tasks
    .filter(task => task.progress < 100 && task.planEnd && task.planEnd < today)
    .sort((left, right) => left.planEnd.localeCompare(right.planEnd))
    .slice(0, 5)
  const interleaving = todos.filter(todo => todo.type === 'interleave').slice(0, 4)
  const varianceTone = summary.variance >= 0 ? 'ok' : summary.variance > -state.settings.deviationThreshold ? 'warn' : 'bad'
  const projectRange = `${state.project.startDate || '未设置'} ~ ${state.project.endDate || '未设置'}`

  return (
    <section className="lbp-section">
      <SectionHeader
        title="生产概览"
        description={`${state.project.name || '未命名项目'} · 项目经理 ${state.project.manager || '未设置'} · 工期 ${projectRange}`}
        actions={(
          <>
            <button type="button" className="lbp-btn" onClick={() => onNavigate('schedule')}>上传进度计划</button>
            <button type="button" className="lbp-btn" onClick={() => onNavigate('issues')}>新增整改</button>
            <button type="button" className="lbp-btn lbp-btn-primary" onClick={() => onNavigate('todos')}>查看全部待办</button>
          </>
        )}
      />

      {state.warning ? <div className="lbp-warning">{state.warning}</div> : null}
      {state.tasks.length === 0 ? (
        <div className="lbp-warning">还没有总进度计划。到「总进度计划」上传 Excel/CSV，或先下载模板填写。</div>
      ) : null}

      <div className="lbp-stat-grid">
        <div className="lbp-stat">
          <div className="lbp-stat-label">总体进度</div>
          <div className="lbp-stat-value">{summary.overallProgress}%</div>
          <div className="lbp-stat-hint">计划 {summary.plannedProgress}% · 偏差 <Tag tone={varianceTone}>{summary.variance >= 0 ? '+' : ''}{summary.variance}%</Tag></div>
        </div>
        <div className="lbp-stat">
          <div className="lbp-stat-label">工序完成</div>
          <div className="lbp-stat-value">{summary.doneTasks}/{summary.totalTasks}</div>
          <div className="lbp-stat-hint">进行中 {summary.inProgressTasks} · 逾期 {summary.delayedTasks}</div>
        </div>
        <div className="lbp-stat">
          <div className="lbp-stat-label">待办预警</div>
          <div className="lbp-stat-value">{summary.todoCount}</div>
          <div className="lbp-stat-hint">高优先级 {summary.highRisks} · 偏差 {summary.deviationTasks}</div>
        </div>
        <div className="lbp-stat">
          <div className="lbp-stat-label">安全质量</div>
          <div className="lbp-stat-value">{summary.openIssues}</div>
          <div className="lbp-stat-hint">未闭环 · 逾期 {summary.overdueIssues}</div>
        </div>
        <div className="lbp-stat">
          <div className="lbp-stat-label">人材机</div>
          <div className="lbp-stat-value">{summary.dueResources + summary.overdueResources}</div>
          <div className="lbp-stat-hint">临期 {summary.dueResources} · 逾期 {summary.overdueResources}</div>
        </div>
        <div className="lbp-stat">
          <div className="lbp-stat-label">签证变更</div>
          <div className="lbp-stat-value">{summary.openChanges}</div>
          <div className="lbp-stat-hint">在办 · 逾期 {summary.overdueChanges}</div>
        </div>
      </div>

      <div className="lbp-cols lbp-mt">
        <div className="lbp-card">
          <div className="lbp-list-item-main" style={{ marginBottom: 6 }}>
            <h3 style={{ margin: 0 }}>高风险待办（{highTodos.length}）</h3>
            <button type="button" className="lbp-btn-link" onClick={() => onNavigate('todos')}>全部待办</button>
          </div>
          {highTodos.length === 0 ? <Empty text="暂无高风险事项" /> : highTodos.slice(0, 6).map(todo => (
            <div key={todo.id} className={`lbp-alert is-${todo.severity}`}>
              <div>
                <div className="lbp-alert-title">{todo.title}</div>
                <div className="lbp-alert-detail">{todo.detail}</div>
              </div>
              <span className="lbp-alert-date">{formatDate(todo.dueDate)}</span>
            </div>
          ))}
        </div>

        <div className="lbp-card">
          <h3>进度偏差 / 逾期工序</h3>
          {delayedTasks.length === 0 ? <Empty text="没有逾期工序" /> : (
            <table className="lbp-table">
              <thead>
                <tr><th>工序</th><th>计划完成</th><th>进度</th><th>状态</th></tr>
              </thead>
              <tbody>
                {delayedTasks.map(task => (
                  <tr key={task.id}>
                    <td>
                      <div className="lbp-cell-main">{task.name}</div>
                      <div className="lbp-small lbp-dim">{task.area || task.discipline || '—'}</div>
                    </td>
                    <td>{formatDate(task.planEnd)}</td>
                    <td>{task.progress}%</td>
                    <td><Tag tone="bad">逾期</Tag></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="lbp-inline lbp-mt">
            <button type="button" className="lbp-btn lbp-btn-small" onClick={() => onNavigate('schedule')}>去进度计划</button>
            <button type="button" className="lbp-btn lbp-btn-small" onClick={() => onNavigate('todos')}>查看偏差预警</button>
          </div>
        </div>
      </div>

      <div className="lbp-cols lbp-mt">
        <div className="lbp-card">
          <h3>工序穿插提醒（{interleaving.length}）</h3>
          {interleaving.length === 0 ? <Empty text="暂无穿插风险" /> : interleaving.map(todo => (
            <div key={todo.id} className={`lbp-alert is-${todo.severity}`}>
              <div>
                <div className="lbp-alert-title">{todo.title}</div>
                <div className="lbp-alert-detail">{todo.detail}</div>
              </div>
              <span className="lbp-alert-date">{formatDate(todo.dueDate)}</span>
            </div>
          ))}
          <button type="button" className="lbp-btn lbp-btn-small" onClick={() => onNavigate('interleaving')}>去工序穿插</button>
        </div>

        <div className="lbp-card">
          <h3>项目基本信息</h3>
          <div className="lbp-grid-2">
            <div className="lbp-field"><span className="lbp-field-label">项目名称</span><span>{state.project.name || '—'}</span></div>
            <div className="lbp-field"><span className="lbp-field-label">项目编号</span><span>{state.project.code || '—'}</span></div>
            <div className="lbp-field"><span className="lbp-field-label">生产经理</span><span>{state.project.manager || '—'}</span></div>
            <div className="lbp-field"><span className="lbp-field-label">项目地址</span><span>{state.project.address || '—'}</span></div>
            <div className="lbp-field"><span className="lbp-field-label">计划工期</span><span>{projectRange}</span></div>
            <div className="lbp-field"><span className="lbp-field-label">最近导入</span><span>{state.scheduleMeta.importedAt ? `${state.scheduleMeta.fileName} / ${state.scheduleMeta.rowCount} 行` : '未导入'}</span></div>
          </div>
          <button type="button" className="lbp-btn lbp-btn-small" onClick={() => onNavigate('settings')}>编辑项目信息</button>
        </div>
      </div>
    </section>
  )
}