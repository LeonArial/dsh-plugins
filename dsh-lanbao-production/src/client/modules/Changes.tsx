import { useMemo, useState } from 'react'
import { changeMetric } from '../../analytics.ts'
import { CHANGE_STATUS_LABELS, CHANGE_TYPE_LABELS } from '../../types.ts'
import type { ChangeOrder, ChangeStatus, ChangeType } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Empty, Field, Modal, SectionHeader, Tabs, Tag, formatDate, formatMoney, todayText } from '../components.tsx'
import { deleteChange, saveChange } from '../api.ts'

interface Draft {
  id?: string
  type: ChangeType
  code: string
  title: string
  reason: string
  amount: number
  status: ChangeStatus
  submittedDate: string
  deadline: string
  approvedDate: string
  impactDays: number
  taskId: string
  subcontractorId: string
  notes: string
}

function emptyDraft(): Draft {
  return {
    type: 'visa',
    code: '',
    title: '',
    reason: '',
    amount: 0,
    status: 'draft',
    submittedDate: '',
    deadline: todayText(),
    approvedDate: '',
    impactDays: 0,
    taskId: '',
    subcontractorId: '',
    notes: '',
  }
}

function fromChange(change: ChangeOrder): Draft {
  return {
    id: change.id,
    type: change.type,
    code: change.code,
    title: change.title,
    reason: change.reason,
    amount: change.amount,
    status: change.status,
    submittedDate: change.submittedDate,
    deadline: change.deadline,
    approvedDate: change.approvedDate,
    impactDays: change.impactDays,
    taskId: change.taskId,
    subcontractorId: change.subcontractorId,
    notes: change.notes,
  }
}

type Tab = 'all' | ChangeType

const STATUS_TONES: Record<ChangeStatus, 'ok' | 'info' | 'warn' | 'bad' | 'muted'> = {
  draft: 'muted',
  submitted: 'info',
  approved: 'ok',
  rejected: 'bad',
  settled: 'ok',
}

export function Changes({ state, onState, notify }: ModuleProps) {
  const today = todayText()
  const [tab, setTab] = useState<Tab>('all')
  const [statusFilter, setStatusFilter] = useState('open')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  const metrics = useMemo(() => new Map(state.changes.map(change => [change.id, changeMetric(change, today, state.settings.lookaheadDays)])), [state.changes, state.settings.lookaheadDays, today])
  const openCount = state.changes.filter(change => metrics.get(change.id)?.open).length
  const overdueCount = state.changes.filter(change => metrics.get(change.id)?.overdue).length

  const filtered = state.changes.filter((change) => {
    const metric = metrics.get(change.id)
    if (tab !== 'all' && change.type !== tab) return false
    if (statusFilter === 'open' && !metric?.open) return false
    if (statusFilter === 'overdue' && !metric?.overdue) return false
    if (statusFilter === 'approved' && change.status !== 'approved' && change.status !== 'settled') return false
    const keyword = query.trim().toLowerCase()
    if (!keyword) return true
    return [change.title, change.code, change.reason, change.notes]
      .some(value => value.toLowerCase().includes(keyword))
  })

  async function handleSave(): Promise<void> {
    if (!draft) return
    if (!draft.title.trim()) {
      notify('标题不能为空')
      return
    }
    setSaving(true)
    try {
      const result = await saveChange({
        id: draft.id,
        type: draft.type,
        code: draft.code.trim(),
        title: draft.title.trim(),
        reason: draft.reason,
        amount: draft.amount,
        status: draft.status,
        submittedDate: draft.submittedDate,
        deadline: draft.deadline,
        approvedDate: draft.approvedDate,
        impactDays: draft.impactDays,
        taskId: draft.taskId,
        subcontractorId: draft.subcontractorId,
        notes: draft.notes,
      })
      if (applyResult(result, { onState, notify }, '签证变更已保存')) setDraft(null)
    } finally {
      setSaving(false)
    }
  }

  async function handleApprove(change: ChangeOrder): Promise<void> {
    if (!window.confirm(`确认「${change.title}」已审批通过？`)) return
    const result = await saveChange({ ...change, status: 'approved', approvedDate: today })
    applyResult(result, { onState, notify }, '已标记审批通过')
  }

  async function handleDelete(change: ChangeOrder): Promise<void> {
    if (!window.confirm(`删除签证变更「${change.title}」？`)) return
    const result = await deleteChange(change.id)
    applyResult(result, { onState, notify }, '已删除')
  }

  return (
    <section className="lbp-section">
      <SectionHeader
        title="签证变更"
        description={`在办 ${openCount} · 逾期 ${overdueCount}`}
        actions={<button type="button" className="lbp-btn lbp-btn-primary" onClick={() => setDraft(emptyDraft())}>新增签证变更</button>}
      />

      <div className="lbp-toolbar">
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: '全部', count: state.changes.length },
            { value: 'visa', label: '现场签证', count: state.changes.filter(change => change.type === 'visa').length },
            { value: 'change', label: '设计变更', count: state.changes.filter(change => change.type === 'change').length },
          ]}
        />
        <select className="lbp-select" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="open">在办</option>
          <option value="overdue">已逾期</option>
          <option value="approved">已审批</option>
          <option value="all">全部状态</option>
        </select>
        <input className="lbp-input" style={{ maxWidth: 200 }} value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索标题 / 编号 / 原因" />
        <span className="lbp-small lbp-dim">共 {filtered.length} 条</span>
      </div>

      {filtered.length === 0 ? (
        <div className="lbp-empty">{state.changes.length === 0 ? '暂无签证变更。现场签证和设计变更可以在这里统一跟踪期限、金额和工期影响。' : '没有符合条件的记录'}</div>
      ) : (
        <table className="lbp-table">
          <thead>
            <tr>
              <th>标题 / 编号</th>
              <th>类型</th>
              <th>金额</th>
              <th>状态</th>
              <th>上报 / 期限</th>
              <th>工期影响</th>
              <th>关联</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((change) => {
              const metric = metrics.get(change.id)
              return (
                <tr key={change.id}>
                  <td>
                    <div className="lbp-cell-main">{change.title}</div>
                    <div className="lbp-small lbp-dim">{change.code || '无编号'}</div>
                    {change.reason ? <div className="lbp-small lbp-dim">{change.reason}</div> : null}
                  </td>
                  <td><Tag tone={change.type === 'change' ? 'info' : 'warn'}>{CHANGE_TYPE_LABELS[change.type]}</Tag></td>
                  <td>{formatMoney(change.amount)}</td>
                  <td>
                    <Tag tone={metric?.overdue ? 'bad' : STATUS_TONES[change.status]}>{CHANGE_STATUS_LABELS[change.status]}</Tag>
                    {metric?.overdue ? <div className="lbp-small lbp-dim">逾期 {metric.overdueDays} 天</div> : null}
                    {metric?.dueSoon ? <div className="lbp-small lbp-dim">即将到期</div> : null}
                  </td>
                  <td className="lbp-small lbp-nowrap">
                    上报 {formatDate(change.submittedDate)}<br />
                    期限 {formatDate(change.deadline)}
                  </td>
                  <td>{change.impactDays ? `${change.impactDays} 天` : '—'}</td>
                  <td className="lbp-small">
                    <div>{state.tasks.find(task => task.id === change.taskId)?.name || '未关联工序'}</div>
                    <div className="lbp-dim">{state.subcontractors.find(sub => sub.id === change.subcontractorId)?.name || '未关联分包'}</div>
                  </td>
                  <td>
                    <div className="lbp-row-actions">
                      {change.status === 'submitted' ? (
                        <button type="button" className="lbp-btn lbp-btn-small" onClick={() => { void handleApprove(change) }}>审批通过</button>
                      ) : null}
                      <button type="button" className="lbp-btn lbp-btn-small" onClick={() => setDraft(fromChange(change))}>编辑</button>
                      <button type="button" className="lbp-btn lbp-btn-small lbp-btn-danger" onClick={() => { void handleDelete(change) }}>删除</button>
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
        title={draft?.id ? '编辑签证变更' : '新增签证变更'}
        width={620}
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
                <select className="lbp-select" value={draft.type} onChange={event => setDraft({ ...draft, type: event.target.value as ChangeType })}>
                  {(Object.keys(CHANGE_TYPE_LABELS) as ChangeType[]).map(key => <option key={key} value={key}>{CHANGE_TYPE_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="编号">
                <input className="lbp-input" value={draft.code} onChange={event => setDraft({ ...draft, code: event.target.value })} placeholder="例如：QZ-2026-001" />
              </Field>
              <Field label="标题 *">
                <input className="lbp-input" value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} />
              </Field>
              <Field label="金额（元）">
                <input className="lbp-input" type="number" value={draft.amount} onChange={event => setDraft({ ...draft, amount: Number(event.target.value) || 0 })} />
              </Field>
              <Field label="状态">
                <select className="lbp-select" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as ChangeStatus })}>
                  {(Object.keys(CHANGE_STATUS_LABELS) as ChangeStatus[]).map(key => <option key={key} value={key}>{CHANGE_STATUS_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="上报日期">
                <input className="lbp-input" type="date" value={draft.submittedDate} onChange={event => setDraft({ ...draft, submittedDate: event.target.value })} />
              </Field>
              <Field label="办理期限">
                <input className="lbp-input" type="date" value={draft.deadline} onChange={event => setDraft({ ...draft, deadline: event.target.value })} />
              </Field>
              <Field label="审批日期">
                <input className="lbp-input" type="date" value={draft.approvedDate} onChange={event => setDraft({ ...draft, approvedDate: event.target.value })} />
              </Field>
              <Field label="工期影响（天）">
                <input className="lbp-input" type="number" value={draft.impactDays} onChange={event => setDraft({ ...draft, impactDays: Math.round(Number(event.target.value) || 0) })} />
              </Field>
              <Field label="关联工序">
                <select className="lbp-select" value={draft.taskId} onChange={event => setDraft({ ...draft, taskId: event.target.value })}>
                  <option value="">不关联</option>
                  {state.tasks.map(task => <option key={task.id} value={task.id}>{task.name}</option>)}
                </select>
              </Field>
              <Field label="关联分包">
                <select className="lbp-select" value={draft.subcontractorId} onChange={event => setDraft({ ...draft, subcontractorId: event.target.value })}>
                  <option value="">不关联</option>
                  {state.subcontractors.map(sub => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
                </select>
              </Field>
            </div>
            <Field label="原因 / 内容">
              <textarea className="lbp-textarea" value={draft.reason} onChange={event => setDraft({ ...draft, reason: event.target.value })} />
            </Field>
            <Field label="备注">
              <textarea className="lbp-textarea" value={draft.notes} onChange={event => setDraft({ ...draft, notes: event.target.value })} />
            </Field>
          </div>
        ) : null}
      </Modal>
    </section>
  )
}