import { useState } from 'react'
import { FLOW_STATUS_LABELS, FLOW_TYPE_LABELS } from '../../types.ts'
import type { Flow, FlowStatus, FlowType } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Empty, Field, Modal, SectionHeader, Tag, formatDate, todayText } from '../components.tsx'
import { deleteFlow, saveFlow } from '../api.ts'

interface Draft {
  id?: string
  projectId: string
  type: FlowType
  title: string
  applicant: string
  description: string
  date: string
  status: FlowStatus
  deadline: string
  approver: string
  result: string
}

function emptyDraft(currentUser: string): Draft {
  return {
    projectId: '',
    type: 'hazard',
    title: '',
    applicant: currentUser,
    description: '',
    date: todayText(),
    status: 'pending',
    deadline: todayText(),
    approver: '',
    result: '',
  }
}

function fromFlow(flow: Flow): Draft {
  return {
    id: flow.id,
    projectId: flow.projectId,
    type: flow.type,
    title: flow.title,
    applicant: flow.applicant,
    description: flow.description,
    date: flow.date,
    status: flow.status,
    deadline: flow.deadline,
    approver: flow.approver,
    result: flow.result,
  }
}

const STATUS_TONES: Record<FlowStatus, 'ok' | 'info' | 'warn' | 'bad' | 'muted'> = {
  pending: 'warn',
  processing: 'info',
  approved: 'ok',
  rejected: 'bad',
  closed: 'muted',
}

export function Flows({ state, onState, notify }: ModuleProps) {
  const today = todayText()
  const [projectFilter, setProjectFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('open')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  const pendingCount = state.flows.filter(flow => flow.status === 'pending' || flow.status === 'processing').length

  const filtered = state.flows.filter((flow) => {
    if (projectFilter !== 'all' && flow.projectId !== projectFilter) return false
    if (statusFilter === 'open' && flow.status !== 'pending' && flow.status !== 'processing') return false
    if (statusFilter === 'overdue' && !(flow.deadline && flow.deadline < today && (flow.status === 'pending' || flow.status === 'processing'))) return false
    if (statusFilter !== 'all' && statusFilter !== 'open' && statusFilter !== 'overdue' && flow.status !== statusFilter) return false
    const keyword = query.trim().toLowerCase()
    if (!keyword) return true
    return [flow.title, flow.applicant, flow.description, flow.approver]
      .some(value => value.toLowerCase().includes(keyword))
  })

  function projectLabel(id: string): string {
    return state.projects.find(project => project.id === id)?.name ?? '未指定项目'
  }

  async function handleSave(): Promise<void> {
    if (!draft) return
    if (!draft.title.trim()) {
      notify('流程标题不能为空')
      return
    }
    setSaving(true)
    try {
      const result = await saveFlow({
        id: draft.id,
        projectId: draft.projectId,
        type: draft.type,
        title: draft.title.trim(),
        applicant: draft.applicant.trim(),
        description: draft.description,
        date: draft.date,
        status: draft.status,
        deadline: draft.deadline,
        approver: draft.approver.trim(),
        result: draft.result,
      })
      if (applyResult(result, { onState, notify }, '流程已保存')) setDraft(null)
    } finally {
      setSaving(false)
    }
  }

  async function handleDecision(flow: Flow, status: FlowStatus): Promise<void> {
    const label = FLOW_STATUS_LABELS[status]
    if (!window.confirm(`确认将「${flow.title}」标记为「${label}」？`)) return
    const result = await saveFlow({
      ...flow,
      status,
      approver: flow.approver || state.settings.currentUser,
      result: flow.result || (status === 'approved' ? '同意' : status === 'rejected' ? '驳回' : ''),
    })
    applyResult(result, { onState, notify }, `已标记为${label}`)
  }

  async function handleDelete(flow: Flow): Promise<void> {
    if (!window.confirm(`删除流程「${flow.title}」？`)) return
    const result = await deleteFlow(flow.id)
    applyResult(result, { onState, notify }, '已删除')
  }

  return (
    <section className="lbs-section">
      <SectionHeader
        title="流程中心"
        description={`待审批/审批中 ${pendingCount} 项`}
        actions={<button type="button" className="lbs-btn lbs-btn-primary" onClick={() => setDraft(emptyDraft(state.settings.currentUser))}>发起流程</button>}
      />

      <div className="lbs-toolbar">
        <select className="lbs-select" value={projectFilter} onChange={event => setProjectFilter(event.target.value)}>
          <option value="all">全部项目</option>
          {state.projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
        </select>
        <select className="lbs-select" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="open">待办流程</option>
          <option value="overdue">已逾期</option>
          <option value="pending">待审批</option>
          <option value="processing">审批中</option>
          <option value="approved">已通过</option>
          <option value="rejected">已驳回</option>
          <option value="closed">已关闭</option>
          <option value="all">全部状态</option>
        </select>
        <input className="lbs-input" style={{ maxWidth: 180 }} value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索标题 / 申请人" />
        <span className="lbs-small lbs-dim">共 {filtered.length} 条</span>
      </div>

      {filtered.length === 0 ? (
        <div className="lbs-empty">{state.flows.length === 0 ? '暂无流程。动火作业、高处作业、隐患整改等可以在这里发起和审批。' : '没有符合条件的流程'}</div>
      ) : (
        <table className="lbs-table">
          <thead>
            <tr>
              <th>流程</th>
              <th>项目</th>
              <th>申请人 / 日期</th>
              <th>状态</th>
              <th>期限</th>
              <th>审批人 / 结果</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((flow) => {
              const overdue = (flow.status === 'pending' || flow.status === 'processing') && flow.deadline && flow.deadline < today
              return (
                <tr key={flow.id}>
                  <td>
                    <div className="lbs-cell-main">{flow.title}</div>
                    <div className="lbs-small lbs-dim">{FLOW_TYPE_LABELS[flow.type]}{flow.description ? ` · ${flow.description}` : ''}</div>
                  </td>
                  <td>{projectLabel(flow.projectId)}</td>
                  <td>
                    <div>{flow.applicant || '—'}</div>
                    <div className="lbs-small lbs-dim">{formatDate(flow.date)}</div>
                  </td>
                  <td>
                    <Tag tone={overdue ? 'bad' : STATUS_TONES[flow.status]}>{FLOW_STATUS_LABELS[flow.status]}</Tag>
                    {overdue ? <div className="lbs-small lbs-dim">已逾期</div> : null}
                  </td>
                  <td className="lbs-small">{formatDate(flow.deadline)}</td>
                  <td>
                    <div>{flow.approver || '—'}</div>
                    {flow.result ? <div className="lbs-small lbs-dim">{flow.result}</div> : null}
                  </td>
                  <td>
                    <div className="lbs-row-actions">
                      {flow.status === 'pending' || flow.status === 'processing' ? (
                        <>
                          <button type="button" className="lbs-btn lbs-btn-small" onClick={() => { void handleDecision(flow, 'approved') }}>通过</button>
                          <button type="button" className="lbs-btn lbs-btn-small" onClick={() => { void handleDecision(flow, 'rejected') }}>驳回</button>
                        </>
                      ) : null}
                      <button type="button" className="lbs-btn lbs-btn-small" onClick={() => setDraft(fromFlow(flow))}>编辑</button>
                      <button type="button" className="lbs-btn lbs-btn-small lbs-btn-danger" onClick={() => { void handleDelete(flow) }}>删除</button>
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
        title={draft?.id ? '编辑流程' : '发起流程'}
        width={600}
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
              <Field label="流程类型">
                <select className="lbs-select" value={draft.type} onChange={event => setDraft({ ...draft, type: event.target.value as FlowType })}>
                  {(Object.keys(FLOW_TYPE_LABELS) as FlowType[]).map(key => <option key={key} value={key}>{FLOW_TYPE_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="标题 *">
                <input className="lbs-input" value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} />
              </Field>
              <Field label="申请人">
                <input className="lbs-input" value={draft.applicant} onChange={event => setDraft({ ...draft, applicant: event.target.value })} />
              </Field>
              <Field label="申请日期">
                <input className="lbs-input" type="date" value={draft.date} onChange={event => setDraft({ ...draft, date: event.target.value })} />
              </Field>
              <Field label="办理期限">
                <input className="lbs-input" type="date" value={draft.deadline} onChange={event => setDraft({ ...draft, deadline: event.target.value })} />
              </Field>
              <Field label="状态">
                <select className="lbs-select" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as FlowStatus })}>
                  {(Object.keys(FLOW_STATUS_LABELS) as FlowStatus[]).map(key => <option key={key} value={key}>{FLOW_STATUS_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="审批人">
                <input className="lbs-input" value={draft.approver} onChange={event => setDraft({ ...draft, approver: event.target.value })} />
              </Field>
            </div>
            <Field label="流程说明">
              <textarea className="lbs-textarea" value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} />
            </Field>
            <Field label="审批结果">
              <textarea className="lbs-textarea" value={draft.result} onChange={event => setDraft({ ...draft, result: event.target.value })} />
            </Field>
          </div>
        ) : null}
      </Modal>
    </section>
  )
}