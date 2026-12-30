import { useState } from 'react'
import { COMPLAINT_STATUS_LABELS, COMPLAINT_TYPE_LABELS } from '../../types.ts'
import type { Complaint, ComplaintStatus, ComplaintType } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Empty, Field, Modal, SectionHeader, Tag, formatDate, todayText } from '../components.tsx'
import { deleteComplaint, saveComplaint } from '../api.ts'

interface Draft {
  id?: string
  projectId: string
  type: ComplaintType
  title: string
  description: string
  complainant: string
  phone: string
  date: string
  status: ComplaintStatus
  handler: string
  deadline: string
  resolution: string
}

function emptyDraft(): Draft {
  return {
    projectId: '',
    type: 'wage',
    title: '',
    description: '',
    complainant: '',
    phone: '',
    date: todayText(),
    status: 'pending',
    handler: '',
    deadline: todayText(),
    resolution: '',
  }
}

function fromComplaint(complaint: Complaint): Draft {
  return {
    id: complaint.id,
    projectId: complaint.projectId,
    type: complaint.type,
    title: complaint.title,
    description: complaint.description,
    complainant: complaint.complainant,
    phone: complaint.phone,
    date: complaint.date,
    status: complaint.status,
    handler: complaint.handler,
    deadline: complaint.deadline,
    resolution: complaint.resolution,
  }
}

export function Complaints({ state, onState, notify }: ModuleProps) {
  const today = todayText()
  const [projectFilter, setProjectFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('unclosed')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  const openCount = state.complaints.filter(complaint => complaint.status !== 'closed').length
  const overdueCount = state.complaints.filter(complaint =>
    complaint.status !== 'closed' && complaint.deadline && complaint.deadline < today).length

  const filtered = state.complaints.filter((complaint) => {
    if (projectFilter !== 'all' && complaint.projectId !== projectFilter) return false
    if (statusFilter === 'unclosed' && complaint.status === 'closed') return false
    if (statusFilter === 'overdue' && !(complaint.status !== 'closed' && complaint.deadline && complaint.deadline < today)) return false
    if (statusFilter !== 'all' && statusFilter !== 'unclosed' && statusFilter !== 'overdue' && complaint.status !== statusFilter) return false
    if (fromDate && complaint.date < fromDate) return false
    if (toDate && complaint.date > toDate) return false
    const keyword = query.trim().toLowerCase()
    if (!keyword) return true
    return [complaint.title, complaint.description, complaint.complainant, complaint.handler]
      .some(value => value.toLowerCase().includes(keyword))
  })

  function projectLabel(id: string): string {
    return state.projects.find(project => project.id === id)?.name ?? '未指定项目'
  }

  async function handleSave(): Promise<void> {
    if (!draft) return
    if (!draft.title.trim()) {
      notify('投诉标题不能为空')
      return
    }
    setSaving(true)
    try {
      const result = await saveComplaint({
        id: draft.id,
        projectId: draft.projectId,
        type: draft.type,
        title: draft.title.trim(),
        description: draft.description,
        complainant: draft.complainant.trim(),
        phone: draft.phone.trim(),
        date: draft.date,
        status: draft.status,
        handler: draft.handler.trim(),
        deadline: draft.deadline,
        resolution: draft.resolution,
      })
      if (applyResult(result, { onState, notify }, '投诉记录已保存')) setDraft(null)
    } finally {
      setSaving(false)
    }
  }

  async function handleClose(complaint: Complaint): Promise<void> {
    if (!window.confirm(`确认投诉「${complaint.title}」已办结？`)) return
    const result = await saveComplaint({ ...complaint, status: 'closed', resolution: complaint.resolution || '已处理并回复投诉人' })
    applyResult(result, { onState, notify }, '已办结')
  }

  async function handleDelete(complaint: Complaint): Promise<void> {
    if (!window.confirm(`删除投诉「${complaint.title}」？`)) return
    const result = await deleteComplaint(complaint.id)
    applyResult(result, { onState, notify }, '已删除')
  }

  return (
    <section className="lbs-section">
      <SectionHeader
        title="投诉台账"
        description={`未办结 ${openCount} · 逾期 ${overdueCount}`}
        actions={<button type="button" className="lbs-btn lbs-btn-primary" onClick={() => setDraft(emptyDraft())}>新增投诉</button>}
      />

      <div className="lbs-toolbar">
        <select className="lbs-select" value={projectFilter} onChange={event => setProjectFilter(event.target.value)}>
          <option value="all">全部项目</option>
          {state.projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
        </select>
        <select className="lbs-select" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="unclosed">未办结</option>
          <option value="overdue">已逾期</option>
          <option value="pending">待处理</option>
          <option value="processing">处理中</option>
          <option value="closed">已办结</option>
          <option value="all">全部状态</option>
        </select>
        <input className="lbs-input" type="date" style={{ maxWidth: 140 }} value={fromDate} onChange={event => setFromDate(event.target.value)} />
        <span className="lbs-small lbs-dim">至</span>
        <input className="lbs-input" type="date" style={{ maxWidth: 140 }} value={toDate} onChange={event => setToDate(event.target.value)} />
        <input className="lbs-input" style={{ maxWidth: 160 }} value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索标题 / 投诉人" />
        <span className="lbs-small lbs-dim">共 {filtered.length} 条</span>
      </div>

      {filtered.length === 0 ? (
        <div className="lbs-empty">{state.complaints.length === 0 ? '暂无投诉记录。' : '没有符合条件的投诉记录'}</div>
      ) : (
        <table className="lbs-table">
          <thead>
            <tr>
              <th>投诉事项</th>
              <th>项目</th>
              <th>类型</th>
              <th>投诉人</th>
              <th>投诉日期 / 期限</th>
              <th>状态</th>
              <th>处理人</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((complaint) => {
              const overdue = complaint.status !== 'closed' && complaint.deadline && complaint.deadline < today
              return (
                <tr key={complaint.id}>
                  <td>
                    <div className="lbs-cell-main">{complaint.title}</div>
                    {complaint.description ? <div className="lbs-small lbs-dim">{complaint.description}</div> : null}
                    {complaint.resolution ? <div className="lbs-small lbs-dim">处理结果：{complaint.resolution}</div> : null}
                  </td>
                  <td>{projectLabel(complaint.projectId)}</td>
                  <td><Tag tone={complaint.type === 'wage' ? 'bad' : complaint.type === 'safety' ? 'warn' : 'info'}>{COMPLAINT_TYPE_LABELS[complaint.type]}</Tag></td>
                  <td>
                    <div>{complaint.complainant || '匿名'}</div>
                    <div className="lbs-small lbs-dim">{complaint.phone || '—'}</div>
                  </td>
                  <td className="lbs-nowrap">
                    <div className="lbs-small">{formatDate(complaint.date)}</div>
                    <div className="lbs-small lbs-dim">期限 {formatDate(complaint.deadline)}</div>
                    {overdue ? <Tag tone="bad">逾期</Tag> : null}
                  </td>
                  <td>
                    <Tag tone={complaint.status === 'closed' ? 'ok' : overdue ? 'bad' : 'warn'}>
                      {COMPLAINT_STATUS_LABELS[complaint.status]}
                    </Tag>
                  </td>
                  <td className="lbs-small">{complaint.handler || '—'}</td>
                  <td>
                    <div className="lbs-row-actions">
                      {complaint.status !== 'closed' ? (
                        <button type="button" className="lbs-btn lbs-btn-small" onClick={() => { void handleClose(complaint) }}>办结</button>
                      ) : null}
                      <button type="button" className="lbs-btn lbs-btn-small" onClick={() => setDraft(fromComplaint(complaint))}>编辑</button>
                      <button type="button" className="lbs-btn lbs-btn-small lbs-btn-danger" onClick={() => { void handleDelete(complaint) }}>删除</button>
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
        title={draft?.id ? '编辑投诉' : '新增投诉'}
        width={620}
        onClose={() => setDraft(null)}
        footer={(
          <>
            <button type="button" className="lbs-btn" onClick={() => setDraft(null)}>取消</button>
            <button type="button" className="lbs-btn lbs-btn-primary" disabled={saving} onClick={() => { void handleSave() }}>{saving ? '保存中…' : '保存'}</button>
          </>
        )}
      >
        {draft ? (
          <div>
            <div className="lbs-grid-2">
              <Field label="项目">
                <select className="lbs-select" value={draft.projectId} onChange={event => setDraft({ ...draft, projectId: event.target.value })}>
                  <option value="">未指定项目</option>
                  {state.projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
                </select>
              </Field>
              <Field label="类型">
                <select className="lbs-select" value={draft.type} onChange={event => setDraft({ ...draft, type: event.target.value as ComplaintType })}>
                  {(Object.keys(COMPLAINT_TYPE_LABELS) as ComplaintType[]).map(key => <option key={key} value={key}>{COMPLAINT_TYPE_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="标题 *">
                <input className="lbs-input" value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} />
              </Field>
              <Field label="投诉人">
                <input className="lbs-input" value={draft.complainant} onChange={event => setDraft({ ...draft, complainant: event.target.value })} />
              </Field>
              <Field label="联系电话">
                <input className="lbs-input" value={draft.phone} onChange={event => setDraft({ ...draft, phone: event.target.value })} />
              </Field>
              <Field label="投诉日期">
                <input className="lbs-input" type="date" value={draft.date} onChange={event => setDraft({ ...draft, date: event.target.value })} />
              </Field>
              <Field label="状态">
                <select className="lbs-select" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as ComplaintStatus })}>
                  {(Object.keys(COMPLAINT_STATUS_LABELS) as ComplaintStatus[]).map(key => <option key={key} value={key}>{COMPLAINT_STATUS_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="处理人">
                <input className="lbs-input" value={draft.handler} onChange={event => setDraft({ ...draft, handler: event.target.value })} />
              </Field>
              <Field label="办理期限">
                <input className="lbs-input" type="date" value={draft.deadline} onChange={event => setDraft({ ...draft, deadline: event.target.value })} />
              </Field>
            </div>
            <Field label="投诉内容">
              <textarea className="lbs-textarea" value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} />
            </Field>
            <Field label="处理结果">
              <textarea className="lbs-textarea" value={draft.resolution} onChange={event => setDraft({ ...draft, resolution: event.target.value })} />
            </Field>
          </div>
        ) : null}
      </Modal>
    </section>
  )
}