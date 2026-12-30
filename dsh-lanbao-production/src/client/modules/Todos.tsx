import { useMemo, useState } from 'react'
import { buildTodos } from '../../analytics.ts'
import type { TodoItem } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { Empty, SectionHeader, Tabs, Tag, formatDate, todayText } from '../components.tsx'

const MODULE_LABELS: Record<TodoItem['module'], string> = {
  schedule: '进度计划',
  interleaving: '工序穿插',
  issues: '安全质量',
  resources: '人材机',
  subcontractors: '分包考核',
  changes: '签证变更',
}

const TYPE_LABELS: Record<TodoItem['type'], string> = {
  task_overdue: '工序逾期',
  task_due_start: '即将开始',
  task_deviation: '进度偏差',
  task_not_started: '应开未开',
  task_milestone: '里程碑',
  interleave: '穿插提醒',
  issue_overdue: '整改逾期',
  issue_due: '整改临期',
  resource_overdue: '进场逾期',
  resource_due: '进场临期',
  change_overdue: '签证逾期',
  change_due: '签证临期',
  subcontractor_eval: '分包考核',
}

type SeverityFilter = 'all' | 'high' | 'medium' | 'low'

export function Todos({ state, onNavigate }: ModuleProps) {
  const today = todayText()
  const todos = useMemo(() => buildTodos(state, today), [state, today])
  const [severity, setSeverity] = useState<SeverityFilter>('all')
  const [moduleFilter, setModuleFilter] = useState('all')

  const filtered = todos.filter((todo) => {
    if (severity !== 'all' && todo.severity !== severity) return false
    if (moduleFilter !== 'all' && todo.module !== moduleFilter) return false
    return true
  })
  const counts = {
    high: todos.filter(todo => todo.severity === 'high').length,
    medium: todos.filter(todo => todo.severity === 'medium').length,
    low: todos.filter(todo => todo.severity === 'low').length,
  }

  return (
    <section className="lbp-section">
      <SectionHeader
        title="待办预警"
        description="自动汇总进度、穿插、安全质量、人材机、分包考核和签证变更的逾期/临期事项"
        actions={(
          <Tabs
            value={severity}
            onChange={setSeverity}
            options={[
              { value: 'all', label: '全部', count: todos.length },
              { value: 'high', label: '高', count: counts.high },
              { value: 'medium', label: '中', count: counts.medium },
              { value: 'low', label: '低', count: counts.low },
            ]}
          />
        )}
      />

      <div className="lbp-toolbar">
        <select className="lbp-select" value={moduleFilter} onChange={event => setModuleFilter(event.target.value)}>
          <option value="all">全部模块</option>
          {(Object.keys(MODULE_LABELS) as TodoItem['module'][]).map(key => (
            <option key={key} value={key}>{MODULE_LABELS[key]}</option>
          ))}
        </select>
        <span className="lbp-small lbp-dim">共 {filtered.length} 条待办</span>
      </div>

      {todos.length === 0 ? (
        <div className="lbp-empty">当前没有逾期或临期事项。导入总进度计划并录入整改、人材机、签证变更后，这里会自动汇总。</div>
      ) : filtered.length === 0 ? (
        <div className="lbp-empty">没有符合条件的待办</div>
      ) : (
        filtered.map(todo => (
          <div key={todo.id} className={`lbp-alert is-${todo.severity}`}>
            <div style={{ flex: 1 }}>
              <div className="lbp-alert-title">
                {todo.title}
                <Tag tone={todo.severity === 'high' ? 'bad' : todo.severity === 'medium' ? 'warn' : 'muted'}>
                  {todo.severity === 'high' ? '高' : todo.severity === 'medium' ? '中' : '低'}
                </Tag>
                <Tag tone="info">{MODULE_LABELS[todo.module]}</Tag>
                <span className="lbp-small lbp-dim">{TYPE_LABELS[todo.type]}</span>
              </div>
              <div className="lbp-alert-detail">{todo.detail}</div>
            </div>
            <div className="lbp-row-actions" style={{ flexDirection: 'column' }}>
              <span className="lbp-alert-date">{todo.dueDate ? formatDate(todo.dueDate) : '—'}</span>
              <button type="button" className="lbp-btn lbp-btn-small" onClick={() => onNavigate(todo.module, todo.entityId)}>去处理</button>
            </div>
          </div>
        ))
      )}

      <div className="lbp-card lbp-mt">
        <h3>汇总规则</h3>
        <ul className="lbp-list">
          <li className="lbp-list-item lbp-small">工序：计划完成已过且未完成 → 逾期；计划开始已过仍未开始 → 应开未开；实际进度落后计划超过 {state.settings.deviationThreshold}% → 偏差预警。</li>
          <li className="lbp-list-item lbp-small">安全质量：未闭环且整改期限小于今天 → 逾期；未来 {state.settings.lookaheadDays} 天内到期 → 临期。</li>
          <li className="lbp-list-item lbp-small">人材机：计划进场日期已过且未登记到场 → 逾期；分包考核超过 30 天未更新 → 提醒。</li>
          <li className="lbp-list-item lbp-small">签证变更：已上报且办理期限已过 → 逾期；草稿状态只计入在办，不参与逾期。</li>
        </ul>
      </div>
    </section>
  )
}