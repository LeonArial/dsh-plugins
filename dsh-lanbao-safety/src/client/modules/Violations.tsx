import { useEffect, useMemo, useState } from 'react'
import {
  PENALTY_LABELS,
  SEVERITY_LABELS,
  VIOLATION_STATUS_LABELS,
  VIOLATION_TYPE_LABELS,
} from '../../types.ts'
import type { PenaltyType, Violation, ViolationSeverity, ViolationStatus } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Empty, Field, Modal, SectionHeader, Tabs, Tag, formatDate, todayText } from '../components.tsx'
import { deleteViolation, saveViolation } from '../api.ts'

interface Draft {
  id?: string
  projectId: string
  laborId: string
  laborName: string
  workType: string
  type: string
  description: string
  location: string
  foundDate: string
  severity: ViolationSeverity
  penalty: PenaltyType
  penaltyAmount: number
  status: ViolationStatus
  reporter: string
  handler: string
  deadline: string
  rectification: string
}

function emptyDraft(currentUser: string): Draft {
  const today = todayText()
  return {
    projectId: '',
    laborId: '',
    laborName: '',
    workType: '',
    type: 'helmet',
    description: '',
    location: '',
    foundDate: today,
    severity: 'general',
    penalty: 'warning',
    penaltyAmount: 0,
    status: 'open',
    reporter: currentUser,
    handler: '',
    deadline: today,
    rectification: '',
  }
}

function fromViolation(violation: Violation): Draft {
  return {
    id: violation.id,
    projectId: violation.projectId,
    laborId: violation.laborId,
    laborName: violation.laborName,
    workType: violation.workType,
    type: violation.type,
    description: violation.description,
    location: violation.location,
    foundDate: violation.foundDate,
    severity: violation.severity,
    penalty: violation.penalty,
    penaltyAmount: violation.penaltyAmount,
    status: violation.status,
    reporter: violation.reporter,
    handler: violation.handler,
    deadline: violation.deadline,
    rectification: violation.rectification,
  }
}

type Tab = 'all' | 'mine'

export function Violations({ state, onState, notify, focusId }: ModuleProps) {
  const today = todayText()
  const [tab, setTab] = useState<Tab>('all')
  const [projectFilter, setProjectFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('unclosed')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (focusId === 'new') setDraft(emptyDraft(state.settings.currentUser))
    if (focusId === 'mine') setTab('mine')
  }, [focusId])

  const openCount = state.violations.filter(violation => violation.status !== 'closed').length
  const overdueCount = state.violations.filter(violation =>
    violation.status !== 'closed' && violation.deadline && violation.deadline < today).length

  const filtered = state.violations.filter((violation) => {
    if (tab === 'mine' && violation.reporter !== state.settings.currentUser) return false
    if (projectFilter !== 'all' && violation.projectId !== projectFilter) return false
    if (statusFilter === 'unclosed' && violation.status === 'closed') return false
    if (statusFilter === 'overdue' && !(violation.status !== 'closed' && violation.deadline && violation.deadline < today)) return false
    if (statusFilter !== 'all' && statusFilter !== 'unclosed' && statusFilter !== 'overdue' && violation.status !== statusFilter) return false
    if (fromDate && violation.foundDate < fromDate) return false
    if (toDate && violation.foundDate > toDate) return false
    const keyword = query.trim().toLowerCase()
    if (!keyword) return true
    return [violation.laborName, violation.workType, violation.location, violation.description, violation.reporter]
      .some(value => value.toLowerCase().includes(keyword))
  })

  function projectLabel(id: string): string {
    return state.projects.find(project => project.id === id)?.name ?? '未指定项目'
  }

  function laborLabel(id: string): string {
    const labor = state.labors.find(item => item.id === id)
    return labor ? `${labor.name}（${labor.workType || '未填工种'}）` : '手工填写'
  }

  async function handleSave(): Promise<void> {
    if (!draft) return
    if (!draft.laborName.trim() && !draft.description.trim()) {
      notify('请填写违章人员或违章描述')
      return
    }
    setSaving(true)
    try {
      const result = await saveViolation({
        id: draft.id,
        projectId: draft.projectId,
        laborId: draft.laborId,
        laborName: draft.laborName.trim(),
        workType: draft.workType.trim(),
        type: draft.type,
        description: draft.description,
        location: draft.location.trim(),
        foundDate: draft.foundDate,
        severity: draft.severity,
        penalty: draft.penalty,
        penaltyAmount: draft.penaltyAmount,
        status: draft.status,
        reporter: draft.reporter.trim(),
        handler: draft.handler.trim(),
        deadline: draft.deadline,
        rectification: draft.rectification,
      })
      if (applyResult(result, { onState, notify }, '违章记录已保存')) setDraft(null)
    } finally {
      setSaving(false)
    }
  }

  async function handleClose(violation: Violation): Promise<void> {
    if (!window.confirm(`确认「${violation.laborName || '该违章'}」已完成处理并闭环？`)) return
    const result = await saveViolation({ ...violation, status: 'closed', rectification: violation.rectification || '已完成处理' })
    applyResult(result, { onState, notify }, '已闭环')
  }

  async function handleDelete(violation: Violation): Promise<void> {
    if (!window.confirm(`删除违章记录「${violation.laborName || violation.description}」？`)) return
    const result = await deleteViolation(violation.id)
    applyResult(result, { onState, notify }, '已删除')
  }

  return (
    <section className="lbs-section">
      <SectionHeader
        title="违章台账"
        description={`未闭环 ${openCount} · 逾期 ${overdueCount}`}
        actions={<button type="button" className="lbs-btn lbs-btn-primary" onClick={() => setDraft(emptyDraft(state.settings.currentUser))}>违章登记</button>}
      />

      <div className="lbs-toolbar">
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: '违章明细台账', count: state.violations.length },
            { value: 'mine', label: '我的违章记录', count: state.violations.filter(item => item.reporter === state.settings.currentUser).length },
          ]}
        />
        <select className="lbs-select" value={projectFilter} onChange={event => setProjectFilter(event.target.value)}>
          <option value="all">全部项目</option>
          {state.projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
        </select>
        <select className="lbs-select" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="unclosed">未闭环</option>
          <option value="overdue">已逾期</option>
          <option value="open">待处理</option>
          <option value="processing">处理中</option>
          <option value="closed">已闭环</option>
          <option value="all">全部状态</option>
        </select>
        <input className="lbs-input" type="date" style={{ maxWidth: 140 }} value={fromDate} onChange={event => setFromDate(event.target.value)} />
        <span className="lbs-small lbs-dim">至</span>
        <input className="lbs-input" type="date" style={{ maxWidth: 140 }} value={toDate} onChange={event => setToDate(event.target.value)} />
        <input className="lbs-input" style={{ maxWidth: 160 }} value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索姓名 / 地点" />
        <span className="lbs-small lbs-dim">共 {filtered.length} 条</span>
      </div>

      {filtered.length === 0 ? (
        <div className="lbs-empty">
          {state.violations.length === 0 ? '暂无违章记录。发现违章后点右上角「违章登记」。' : '没有符合条件的违章记录'}
        </div>
      ) : (
        <table className="lbs-table">
          <thead>
            <tr>
              <th>违章人员</th>
              <th>项目</th>
              <th>违章内容</th>
              <th>级别 / 处罚</th>
              <th>发现 / 期限</th>
              <th>状态</th>
              <th>上报人</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((violation) => {
              const overdue = violation.status !== 'closed' && violation.deadline && violation.deadline < today
              return (
                <tr key={violation.id}>
                  <td>
                    <div className="lbs-cell-main">{violation.laborName || '未关联人员'}</div>
                    <div className="lbs-small lbs-dim">{violation.workType || '未填工种'}</div>
                  </td>
                  <td>{projectLabel(violation.projectId)}</td>
                  <td>
                    <div>{VIOLATION_TYPE_LABELS[violation.type] ?? violation.type}</div>
                    {violation.description ? <div className="lbs-small lbs-dim">{violation.description}</div> : null}
                    {violation.location ? <div className="lbs-small lbs-dim">{violation.location}</div> : null}
                  </td>
                  <td>
                    <Tag tone={violation.severity === 'major' || violation.severity === 'serious' ? 'bad' : violation.severity === 'general' ? 'warn' : 'muted'}>
                      {SEVERITY_LABELS[violation.severity]}
                    </Tag>{' '}
                    <Tag tone="info">{PENALTY_LABELS[violation.penalty]}</Tag>
                    {violation.penaltyAmount > 0 ? <div className="lbs-small lbs-dim">罚款 {violation.penaltyAmount} 元</div> : null}
                  </td>
                  <td className="lbs-nowrap">
                    <div className="lbs-small">{formatDate(violation.foundDate)}</div>
                    <div className="lbs-small lbs-dim">期限 {formatDate(violation.deadline)}</div>
                    {overdue ? <Tag tone="bad">逾期</Tag> : null}
                  </td>
                  <td>
                    <Tag tone={violation.status === 'closed' ? 'ok' : overdue ? 'bad' : 'warn'}>
                      {VIOLATION_STATUS_LABELS[violation.status]}
                    </Tag>
                  </td>
                  <td className="lbs-small">{violation.reporter || '—'}</td>
                  <td>
                    <div className="lbs-row-actions">
                      {violation.status !== 'closed' ? (
                        <button type="button" className="lbs-btn lbs-btn-small" onClick={() => { void handleClose(violation) }}>闭环</button>
                      ) : null}
                      <button type="button" className="lbs-btn lbs-btn-small" onClick={() => setDraft(fromViolation(violation))}>编辑</button>
                      <button type="button" className="lbs-btn lbs-btn-small lbs-btn-danger" onClick={() => { void handleDelete(violation) }}>删除</button>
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
        title={draft?.id ? '编辑违章记录' : '违章登记'}
        width={640}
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
              <Field label="违章人员">
                <select
                  className="lbs-select"
                  value={draft.laborId}
                  onChange={(event) => {
                    const labor = state.labors.find(item => item.id === event.target.value)
                    setDraft({
                      ...draft,
                      laborId: event.target.value,
                      laborName: labor?.name ?? '',
                      workType: labor?.workType ?? '',
                      projectId: labor?.projectId || draft.projectId,
                    })
                  }}
                >
                  <option value="">手工填写</option>
                  {state.labors.map(labor => <option key={labor.id} value={labor.id}>{labor.name}（{labor.workType || '未填工种'}）</option>)}
                </select>
              </Field>
              <Field label="姓名">
                <input className="lbs-input" value={draft.laborName} onChange={event => setDraft({ ...draft, laborName: event.target.value })} />
              </Field>
              <Field label="工种">
                <input className="lbs-input" value={draft.workType} onChange={event => setDraft({ ...draft, workType: event.target.value })} />
              </Field>
              <Field label="违章类型">
                <select className="lbs-select" value={draft.type} onChange={event => setDraft({ ...draft, type: event.target.value })}>
                  {Object.entries(VIOLATION_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </Field>
              <Field label="发现日期">
                <input className="lbs-input" type="date" value={draft.foundDate} onChange={event => setDraft({ ...draft, foundDate: event.target.value })} />
              </Field>
              <Field label="违章地点">
                <input className="lbs-input" value={draft.location} onChange={event => setDraft({ ...draft, location: event.target.value })} />
              </Field>
              <Field label="严重程度">
                <select className="lbs-select" value={draft.severity} onChange={event => setDraft({ ...draft, severity: event.target.value as ViolationSeverity })}>
                  {(Object.keys(SEVERITY_LABELS) as ViolationSeverity[]).map(key => <option key={key} value={key}>{SEVERITY_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="处罚方式">
                <select className="lbs-select" value={draft.penalty} onChange={event => setDraft({ ...draft, penalty: event.target.value as PenaltyType })}>
                  {(Object.keys(PENALTY_LABELS) as PenaltyType[]).map(key => <option key={key} value={key}>{PENALTY_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="罚款金额（元）">
                <input className="lbs-input" type="number" min={0} value={draft.penaltyAmount} onChange={event => setDraft({ ...draft, penaltyAmount: Math.max(0, Number(event.target.value) || 0) })} />
              </Field>
              <Field label="处理期限">
                <input className="lbs-input" type="date" value={draft.deadline} onChange={event => setDraft({ ...draft, deadline: event.target.value })} />
              </Field>
              <Field label="状态">
                <select className="lbs-select" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as ViolationStatus })}>
                  {(Object.keys(VIOLATION_STATUS_LABELS) as ViolationStatus[]).map(key => <option key={key} value={key}>{VIOLATION_STATUS_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="上报人">
                <input className="lbs-input" value={draft.reporter} onChange={event => setDraft({ ...draft, reporter: event.target.value })} />
              </Field>
              <Field label="处理人">
                <input className="lbs-input" value={draft.handler} onChange={event => setDraft({ ...draft, handler: event.target.value })} />
              </Field>
            </div>
            <Field label="违章描述">
              <textarea className="lbs-textarea" value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} />
            </Field>
            <Field label="处理/整改情况">
              <textarea className="lbs-textarea" value={draft.rectification} onChange={event => setDraft({ ...draft, rectification: event.target.value })} />
            </Field>
          </div>
        ) : null}
      </Modal>
    </section>
  )
}