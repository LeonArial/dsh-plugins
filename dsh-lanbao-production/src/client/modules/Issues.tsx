import { useMemo, useState } from 'react'
import { issueMetric } from '../../analytics.ts'
import { ISSUE_STATUS_LABELS, ISSUE_TYPE_LABELS, SEVERITY_LABELS } from '../../types.ts'
import type { Issue, IssueStatus, IssueType, Severity } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Empty, Field, Modal, SectionHeader, Tabs, Tag, formatDate, todayText } from '../components.tsx'
import { deleteIssue, saveIssue } from '../api.ts'

interface Draft {
  id?: string
  type: IssueType
  title: string
  description: string
  location: string
  severity: Severity
  assignee: string
  subcontractorId: string
  taskId: string
  foundDate: string
  deadline: string
  status: IssueStatus
  rectification: string
}

function emptyDraft(): Draft {
  const today = todayText()
  return {
    type: 'safety',
    title: '',
    description: '',
    location: '',
    severity: 'medium',
    assignee: '',
    subcontractorId: '',
    taskId: '',
    foundDate: today,
    deadline: today,
    status: 'open',
    rectification: '',
  }
}

function fromIssue(issue: Issue): Draft {
  return {
    id: issue.id,
    type: issue.type,
    title: issue.title,
    description: issue.description,
    location: issue.location,
    severity: issue.severity,
    assignee: issue.assignee,
    subcontractorId: issue.subcontractorId,
    taskId: issue.taskId,
    foundDate: issue.foundDate,
    deadline: issue.deadline,
    status: issue.status,
    rectification: issue.rectification,
  }
}

type Tab = 'all' | 'safety' | 'quality'

export function Issues({ state, onState, notify }: ModuleProps) {
  const today = todayText()
  const [tab, setTab] = useState<Tab>('all')
  const [statusFilter, setStatusFilter] = useState('open')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  const metrics = useMemo(() => new Map(state.issues.map(issue => [issue.id, issueMetric(issue, today, state.settings.lookaheadDays)])), [state.issues, state.settings.lookaheadDays, today])
  const openCount = state.issues.filter(issue => issue.status !== 'closed').length
  const overdueCount = state.issues.filter(issue => metrics.get(issue.id)?.overdue).length

  const filtered = state.issues.filter((issue) => {
    if (tab !== 'all' && issue.type !== tab) return false
    if (statusFilter === 'open' && issue.status === 'closed') return false
    if (statusFilter === 'overdue' && !metrics.get(issue.id)?.overdue) return false
    if (statusFilter === 'closed' && issue.status !== 'closed') return false
    const keyword = query.trim().toLowerCase()
    if (!keyword) return true
    return [issue.title, issue.location, issue.assignee, issue.description]
      .some(value => value.toLowerCase().includes(keyword))
  })

  async function handleSave(): Promise<void> {
    if (!draft) return
    if (!draft.title.trim()) {
      notify('问题标题不能为空')
      return
    }
    setSaving(true)
    try {
      const result = await saveIssue({
        id: draft.id,
        type: draft.type,
        title: draft.title.trim(),
        description: draft.description,
        location: draft.location.trim(),
        severity: draft.severity,
        assignee: draft.assignee.trim(),
        subcontractorId: draft.subcontractorId,
        taskId: draft.taskId,
        foundDate: draft.foundDate,
        deadline: draft.deadline,
        status: draft.status,
        rectification: draft.rectification,
      })
      if (applyResult(result, { onState, notify }, '整改记录已保存')) setDraft(null)
    } finally {
      setSaving(false)
    }
  }

  async function handleClose(issue: Issue): Promise<void> {
    if (!window.confirm(`确认「${issue.title}」已完成整改并闭环？`)) return
    const result = await saveIssue({ ...issue, status: 'closed', rectification: issue.rectification || '已完成整改' })
    applyResult(result, { onState, notify }, '已闭环')
  }

  async function handleDelete(issue: Issue): Promise<void> {
    if (!window.confirm(`删除整改记录「${issue.title}」？`)) return
    const result = await deleteIssue(issue.id)
    applyResult(result, { onState, notify }, '已删除')
  }

  function subName(id: string): string {
    return state.subcontractors.find(sub => sub.id === id)?.name ?? '未指定'
  }

  function taskName(id: string): string {
    return state.tasks.find(task => task.id === id)?.name ?? '未关联'
  }

  return (
    <section className="lbp-section">
      <SectionHeader
        title="安全质量整改"
        description={`未闭环 ${openCount} · 逾期 ${overdueCount}`}
        actions={<button type="button" className="lbp-btn lbp-btn-primary" onClick={() => setDraft(emptyDraft())}>新增整改</button>}
      />

      <div className="lbp-toolbar">
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: '全部', count: state.issues.length },
            { value: 'safety', label: '安全', count: state.issues.filter(issue => issue.type === 'safety').length },
            { value: 'quality', label: '质量', count: state.issues.filter(issue => issue.type === 'quality').length },
          ]}
        />
        <select className="lbp-select" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="open">未闭环</option>
          <option value="overdue">已逾期</option>
          <option value="closed">已闭环</option>
          <option value="all">全部状态</option>
        </select>
        <input className="lbp-input" style={{ maxWidth: 200 }} value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索问题 / 部位 / 责任人" />
        <span className="lbp-small lbp-dim">共 {filtered.length} 条</span>
      </div>

      {filtered.length === 0 ? (
        <div className="lbp-empty">{state.issues.length === 0 ? '暂无整改记录。日常巡检发现的安全、质量问题可以在这里登记。' : '没有符合条件的整改记录'}</div>
      ) : (
        <table className="lbp-table">
          <thead>
            <tr>
              <th>问题</th>
              <th>类型 / 级别</th>
              <th>部位</th>
              <th>分包 / 责任人</th>
              <th>整改期限</th>
              <th>状态</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((issue) => {
              const metric = metrics.get(issue.id)
              const isOverdue = metric?.overdue === true
              return (
                <tr key={issue.id}>
                  <td>
                    <div className="lbp-cell-main">{issue.title}</div>
                    {issue.description ? <div className="lbp-small lbp-dim">{issue.description}</div> : null}
                    {issue.taskId ? <div className="lbp-small lbp-dim">关联工序：{taskName(issue.taskId)}</div> : null}
                  </td>
                  <td>
                    <Tag tone={issue.type === 'safety' ? 'warn' : 'info'}>{ISSUE_TYPE_LABELS[issue.type]}</Tag>{' '}
                    <Tag tone={issue.severity === 'critical' || issue.severity === 'high' ? 'bad' : issue.severity === 'medium' ? 'warn' : 'muted'}>{SEVERITY_LABELS[issue.severity]}</Tag>
                  </td>
                  <td>{issue.location || '—'}</td>
                  <td>
                    <div>{subName(issue.subcontractorId)}</div>
                    <div className="lbp-small lbp-dim">{issue.assignee || '未指定责任人'}</div>
                  </td>
                  <td className="lbp-nowrap">
                    {formatDate(issue.deadline)}
                    {isOverdue ? <div><Tag tone="bad">逾期 {metric?.overdueDays} 天</Tag></div> : null}
                    {metric?.dueSoon ? <div><Tag tone="warn">即将到期</Tag></div> : null}
                  </td>
                  <td>
                    <Tag tone={issue.status === 'closed' ? 'ok' : isOverdue ? 'bad' : 'warn'}>{ISSUE_STATUS_LABELS[issue.status]}</Tag>
                    {issue.status === 'closed' && issue.closedAt ? <div className="lbp-small lbp-dim">{formatDate(issue.closedAt)}</div> : null}
                  </td>
                  <td>
                    <div className="lbp-row-actions">
                      {issue.status !== 'closed' ? (
                        <button type="button" className="lbp-btn lbp-btn-small" onClick={() => { void handleClose(issue) }}>闭环</button>
                      ) : null}
                      <button type="button" className="lbp-btn lbp-btn-small" onClick={() => setDraft(fromIssue(issue))}>编辑</button>
                      <button type="button" className="lbp-btn lbp-btn-small lbp-btn-danger" onClick={() => { void handleDelete(issue) }}>删除</button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      <Modal
        open={draft !== null}
        title={draft?.id ? '编辑整改' : '新增整改'}
        width={600}
        onClose={() => setDraft(null)}
        footer={(
          <>
            <button type="button" className="lbp-btn" onClick={() => setDraft(null)}>取消</button>
            <button type="button" className="lbp-btn lbp-btn-primary" disabled={saving} onClick={() => { void handleSave() }}>{saving ? '保存中…' : '保存'}</button>
          </>
        )}
      >
        {draft ? (
          <div>
            <div className="lbp-grid-2">
              <Field label="类型">
                <select className="lbp-select" value={draft.type} onChange={event => setDraft({ ...draft, type: event.target.value as IssueType })}>
                  <option value="safety">安全</option>
                  <option value="quality">质量</option>
                </select>
              </Field>
              <Field label="级别">
                <select className="lbp-select" value={draft.severity} onChange={event => setDraft({ ...draft, severity: event.target.value as Severity })}>
                  {(Object.keys(SEVERITY_LABELS) as Severity[]).map(key => <option key={key} value={key}>{SEVERITY_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="标题 *">
                <input className="lbp-input" value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} placeholder="例如：临边防护缺失" />
              </Field>
              <Field label="部位">
                <input className="lbp-input" value={draft.location} onChange={event => setDraft({ ...draft, location: event.target.value })} placeholder="例如：3#楼 5 层" />
              </Field>
              <Field label="分包单位">
                <select className="lbp-select" value={draft.subcontractorId} onChange={event => setDraft({ ...draft, subcontractorId: event.target.value })}>
                  <option value="">未指定</option>
                  {state.subcontractors.map(sub => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
                </select>
              </Field>
              <Field label="责任人">
                <input className="lbp-input" value={draft.assignee} onChange={event => setDraft({ ...draft, assignee: event.target.value })} />
              </Field>
              <Field label="发现日期">
                <input className="lbp-input" type="date" value={draft.foundDate} onChange={event => setDraft({ ...draft, foundDate: event.target.value })} />
              </Field>
              <Field label="整改期限">
                <input className="lbp-input" type="date" value={draft.deadline} onChange={event => setDraft({ ...draft, deadline: event.target.value })} />
              </Field>
              <Field label="状态">
                <select className="lbp-select" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as IssueStatus })}>
                  {(Object.keys(ISSUE_STATUS_LABELS) as IssueStatus[]).map(key => <option key={key} value={key}>{ISSUE_STATUS_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="关联工序">
                <select className="lbp-select" value={draft.taskId} onChange={event => setDraft({ ...draft, taskId: event.target.value })}>
                  <option value="">不关联</option>
                  {state.tasks.map(task => <option key={task.id} value={task.id}>{task.name}</option>)}
                </select>
              </Field>
            </div>
            <Field label="问题描述">
              <textarea className="lbp-textarea" value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} />
            </Field>
            <Field label="整改情况">
              <textarea className="lbp-textarea" value={draft.rectification} onChange={event => setDraft({ ...draft, rectification: event.target.value })} placeholder="整改措施、复查结果" />
            </Field>
          </div>
        ) : null}
      </Modal>
    </section>
  )
}