import { useMemo, useState } from 'react'
import { resourceMetric } from '../../analytics.ts'
import { RESOURCE_STATUS_LABELS, RESOURCE_TYPE_LABELS } from '../../types.ts'
import type { ResourceEntry, ResourceStatus, ResourceType } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Empty, Field, Modal, SectionHeader, Tabs, Tag, formatDate, todayText } from '../components.tsx'
import { deleteResource, saveResource } from '../api.ts'

interface Draft {
  id?: string
  type: ResourceType
  name: string
  spec: string
  unit: string
  plannedQty: number
  actualQty: number
  plannedDate: string
  actualDate: string
  status: ResourceStatus
  supplier: string
  subcontractorId: string
  taskId: string
  owner: string
  notes: string
}

function emptyDraft(): Draft {
  return {
    type: 'material',
    name: '',
    spec: '',
    unit: '',
    plannedQty: 0,
    actualQty: 0,
    plannedDate: todayText(),
    actualDate: '',
    status: 'planned',
    supplier: '',
    subcontractorId: '',
    taskId: '',
    owner: '',
    notes: '',
  }
}

function fromResource(resource: ResourceEntry): Draft {
  return {
    id: resource.id,
    type: resource.type,
    name: resource.name,
    spec: resource.spec,
    unit: resource.unit,
    plannedQty: resource.plannedQty,
    actualQty: resource.actualQty,
    plannedDate: resource.plannedDate,
    actualDate: resource.actualDate,
    status: resource.status,
    supplier: resource.supplier,
    subcontractorId: resource.subcontractorId,
    taskId: resource.taskId,
    owner: resource.owner,
    notes: resource.notes,
  }
}

type Tab = 'all' | ResourceType

const STATUS_TONES: Record<ResourceStatus, 'ok' | 'info' | 'warn' | 'bad' | 'muted'> = {
  planned: 'muted',
  ordered: 'info',
  partial: 'warn',
  arrived: 'ok',
  delayed: 'bad',
}

export function Resources({ state, onState, notify }: ModuleProps) {
  const today = todayText()
  const [tab, setTab] = useState<Tab>('all')
  const [statusFilter, setStatusFilter] = useState('open')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  const metrics = useMemo(() => new Map(state.resources.map(resource => [resource.id, resourceMetric(resource, today, state.settings.lookaheadDays)])), [state.resources, state.settings.lookaheadDays, today])
  const dueCount = state.resources.filter(resource => {
    const metric = metrics.get(resource.id)
    return metric?.overdue || metric?.dueSoon
  }).length

  const filtered = state.resources.filter((resource) => {
    const metric = metrics.get(resource.id)
    if (tab !== 'all' && resource.type !== tab) return false
    if (statusFilter === 'open' && metric?.arrived) return false
    if (statusFilter === 'overdue' && !metric?.overdue) return false
    if (statusFilter === 'due' && !(metric?.dueSoon || metric?.overdue)) return false
    if (statusFilter === 'arrived' && !metric?.arrived) return false
    const keyword = query.trim().toLowerCase()
    if (!keyword) return true
    return [resource.name, resource.spec, resource.supplier, resource.owner]
      .some(value => value.toLowerCase().includes(keyword))
  })

  async function handleSave(): Promise<void> {
    if (!draft) return
    if (!draft.name.trim()) {
      notify('资源名称不能为空')
      return
    }
    setSaving(true)
    try {
      const result = await saveResource({
        id: draft.id,
        type: draft.type,
        name: draft.name.trim(),
        spec: draft.spec.trim(),
        unit: draft.unit.trim(),
        plannedQty: draft.plannedQty,
        actualQty: draft.actualQty,
        plannedDate: draft.plannedDate,
        actualDate: draft.actualDate,
        status: draft.status,
        supplier: draft.supplier.trim(),
        subcontractorId: draft.subcontractorId,
        taskId: draft.taskId,
        owner: draft.owner.trim(),
        notes: draft.notes,
      })
      if (applyResult(result, { onState, notify }, '进场记录已保存')) setDraft(null)
    } finally {
      setSaving(false)
    }
  }

  async function handleArrive(resource: ResourceEntry): Promise<void> {
    const result = await saveResource({
      ...resource,
      status: 'arrived',
      actualQty: resource.plannedQty || resource.actualQty,
      actualDate: today,
    })
    applyResult(result, { onState, notify }, `「${resource.name}」已登记进场`)
  }

  async function handleDelete(resource: ResourceEntry): Promise<void> {
    if (!window.confirm(`删除进场记录「${resource.name}」？`)) return
    const result = await deleteResource(resource.id)
    applyResult(result, { onState, notify }, '已删除')
  }

  return (
    <section className="lbp-section">
      <SectionHeader
        title="人材机进场"
        description={`临期/逾期 ${dueCount} 项 · 劳动力、材料、机械统一跟踪`}
        actions={<button type="button" className="lbp-btn lbp-btn-primary" onClick={() => setDraft(emptyDraft())}>新增进场计划</button>}
      />

      <div className="lbp-toolbar">
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: '全部', count: state.resources.length },
            { value: 'labor', label: '劳动力', count: state.resources.filter(item => item.type === 'labor').length },
            { value: 'material', label: '材料', count: state.resources.filter(item => item.type === 'material').length },
            { value: 'machinery', label: '机械', count: state.resources.filter(item => item.type === 'machinery').length },
          ]}
        />
        <select className="lbp-select" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="open">未到场</option>
          <option value="due">临期/逾期</option>
          <option value="overdue">已逾期</option>
          <option value="arrived">已进场</option>
          <option value="all">全部状态</option>
        </select>
        <input className="lbp-input" style={{ maxWidth: 200 }} value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索名称 / 规格 / 供应商" />
        <span className="lbp-small lbp-dim">共 {filtered.length} 条</span>
      </div>

      {filtered.length === 0 ? (
        <div className="lbp-empty">{state.resources.length === 0 ? '暂无人材机进场计划。登记劳动力、材料、机械的到场时间和数量，到期会自动提醒。' : '没有符合条件的记录'}</div>
      ) : (
        <table className="lbp-table">
          <thead>
            <tr>
              <th>名称</th>
              <th>类型</th>
              <th>计划 / 实际</th>
              <th>数量</th>
              <th>供应商 / 分包</th>
              <th>状态</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((resource) => {
              const metric = metrics.get(resource.id)
              const status = metric?.displayStatus ?? resource.status
              return (
                <tr key={resource.id}>
                  <td>
                    <div className="lbp-cell-main">{resource.name}</div>
                    <div className="lbp-small lbp-dim">{[resource.spec, resource.unit].filter(Boolean).join(' · ') || '—'}</div>
                    {resource.taskId ? <div className="lbp-small lbp-dim">关联：{state.tasks.find(task => task.id === resource.taskId)?.name ?? '工序'}</div> : null}
                  </td>
                  <td><Tag tone="info">{RESOURCE_TYPE_LABELS[resource.type]}</Tag></td>
                  <td className="lbp-small lbp-nowrap">
                    计划 {formatDate(resource.plannedDate)}<br />
                    实际 {formatDate(resource.actualDate)}
                  </td>
                  <td>
                    <div className="lbp-percent">{resource.actualQty} / {resource.plannedQty}</div>
                    <div className="lbp-small lbp-dim">{resource.unit || '单位'}</div>
                  </td>
                  <td>
                    <div>{resource.supplier || '—'}</div>
                    <div className="lbp-small lbp-dim">{state.subcontractors.find(sub => sub.id === resource.subcontractorId)?.name || resource.owner || '—'}</div>
                  </td>
                  <td>
                    <Tag tone={metric?.overdue ? 'bad' : STATUS_TONES[status]}>{RESOURCE_STATUS_LABELS[status]}</Tag>
                    {metric?.overdue ? <div className="lbp-small lbp-dim">逾期 {metric.overdueDays} 天</div> : null}
                    {metric?.dueSoon ? <div className="lbp-small lbp-dim">即将到场</div> : null}
                  </td>
                  <td>
                    <div className="lbp-row-actions">
                      {!metric?.arrived ? <button type="button" className="lbp-btn lbp-btn-small" onClick={() => { void handleArrive(resource) }}>登记到场</button> : null}
                      <button type="button" className="lbp-btn lbp-btn-small" onClick={() => setDraft(fromResource(resource))}>编辑</button>
                      <button type="button" className="lbp-btn lbp-btn-small lbp-btn-danger" onClick={() => { void handleDelete(resource) }}>删除</button>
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
        title={draft?.id ? '编辑进场记录' : '新增进场计划'}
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
                <select className="lbp-select" value={draft.type} onChange={event => setDraft({ ...draft, type: event.target.value as ResourceType })}>
                  {(Object.keys(RESOURCE_TYPE_LABELS) as ResourceType[]).map(key => <option key={key} value={key}>{RESOURCE_TYPE_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="名称 *">
                <input className="lbp-input" value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} placeholder="例如：钢筋 / 塔吊 / 木工班组" />
              </Field>
              <Field label="规格">
                <input className="lbp-input" value={draft.spec} onChange={event => setDraft({ ...draft, spec: event.target.value })} />
              </Field>
              <Field label="单位">
                <input className="lbp-input" value={draft.unit} onChange={event => setDraft({ ...draft, unit: event.target.value })} placeholder="吨 / 台 / 人" />
              </Field>
              <Field label="计划数量">
                <input className="lbp-input" type="number" min={0} value={draft.plannedQty} onChange={event => setDraft({ ...draft, plannedQty: Math.max(0, Number(event.target.value) || 0) })} />
              </Field>
              <Field label="实际数量">
                <input className="lbp-input" type="number" min={0} value={draft.actualQty} onChange={event => setDraft({ ...draft, actualQty: Math.max(0, Number(event.target.value) || 0) })} />
              </Field>
              <Field label="计划进场日期">
                <input className="lbp-input" type="date" value={draft.plannedDate} onChange={event => setDraft({ ...draft, plannedDate: event.target.value })} />
              </Field>
              <Field label="实际进场日期">
                <input className="lbp-input" type="date" value={draft.actualDate} onChange={event => setDraft({ ...draft, actualDate: event.target.value })} />
              </Field>
              <Field label="状态">
                <select className="lbp-select" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as ResourceStatus })}>
                  {(Object.keys(RESOURCE_STATUS_LABELS) as ResourceStatus[]).map(key => <option key={key} value={key}>{RESOURCE_STATUS_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="供应商">
                <input className="lbp-input" value={draft.supplier} onChange={event => setDraft({ ...draft, supplier: event.target.value })} />
              </Field>
              <Field label="分包单位">
                <select className="lbp-select" value={draft.subcontractorId} onChange={event => setDraft({ ...draft, subcontractorId: event.target.value })}>
                  <option value="">未指定</option>
                  {state.subcontractors.map(sub => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
                </select>
              </Field>
              <Field label="关联工序">
                <select className="lbp-select" value={draft.taskId} onChange={event => setDraft({ ...draft, taskId: event.target.value })}>
                  <option value="">不关联</option>
                  {state.tasks.map(task => <option key={task.id} value={task.id}>{task.name}</option>)}
                </select>
              </Field>
              <Field label="负责人">
                <input className="lbp-input" value={draft.owner} onChange={event => setDraft({ ...draft, owner: event.target.value })} />
              </Field>
            </div>
            <Field label="备注">
              <textarea className="lbp-textarea" value={draft.notes} onChange={event => setDraft({ ...draft, notes: event.target.value })} />
            </Field>
          </div>
        ) : null}
      </Modal>
    </section>
  )
}