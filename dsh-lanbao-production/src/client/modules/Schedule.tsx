import { useMemo, useRef, useState } from 'react'
import { allTaskMetrics, daysBetween, projectSummary } from '../../analytics.ts'
import { FIELD_LABELS, REQUIRED_FIELDS, SCHEDULE_FIELDS } from '../../schedule-shared.ts'
import type { ScheduleField, SchedulePreview } from '../../schedule-shared.ts'
import { TASK_STATUS_LABELS } from '../../types.ts'
import type { Task } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Empty, Field, Modal, ProgressInput, SectionHeader, Tag, formatDate, todayText } from '../components.tsx'
import { deleteTask, downloadTemplate, importScheduleFile, previewScheduleFile, saveTask } from '../api.ts'

interface TaskDraft {
  id?: string
  wbsCode: string
  name: string
  area: string
  discipline: string
  planStart: string
  planEnd: string
  actualStart: string
  actualEnd: string
  progress: number
  predecessors: string
  owner: string
  subcontractorId: string
  milestone: boolean
  weight: number
  notes: string
}

function emptyDraft(): TaskDraft {
  const today = todayText()
  return {
    wbsCode: '',
    name: '',
    area: '',
    discipline: '',
    planStart: today,
    planEnd: today,
    actualStart: '',
    actualEnd: '',
    progress: 0,
    predecessors: '',
    owner: '',
    subcontractorId: '',
    milestone: false,
    weight: 1,
    notes: '',
  }
}

function fromTask(task: Task): TaskDraft {
  return {
    id: task.id,
    wbsCode: task.wbsCode,
    name: task.name,
    area: task.area,
    discipline: task.discipline,
    planStart: task.planStart,
    planEnd: task.planEnd,
    actualStart: task.actualStart,
    actualEnd: task.actualEnd,
    progress: task.progress,
    predecessors: task.predecessors,
    owner: task.owner,
    subcontractorId: task.subcontractorId,
    milestone: task.milestone,
    weight: task.weight,
    notes: task.notes,
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function Schedule({ state, onState, notify }: ModuleProps) {
  const today = todayText()
  const fileRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [areaFilter, setAreaFilter] = useState('all')
  const [subFilter, setSubFilter] = useState('all')
  const [showGantt, setShowGantt] = useState(true)
  const [previewFile, setPreviewFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<SchedulePreview | null>(null)
  const [mapping, setMapping] = useState<Record<ScheduleField, number | null> | null>(null)
  const [mode, setMode] = useState<'replace' | 'append'>('replace')
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState<TaskDraft | null>(null)
  const [saving, setSaving] = useState(false)

  const summary = useMemo(() => projectSummary(state, today), [state, today])
  const metrics = useMemo(() => new Map(allTaskMetrics(state, today).map(item => [item.task.id, item])), [state, today])
  const areas = useMemo(() => [...new Set(state.tasks.map(task => task.area).filter(Boolean))], [state.tasks])

  const range = useMemo(() => {
    const starts = state.tasks.map(task => task.planStart).filter(Boolean)
    const ends = state.tasks.map(task => task.planEnd).filter(Boolean)
    const start = state.project.startDate || (starts.length > 0 ? starts.reduce((a, b) => (a < b ? a : b)) : today)
    const end = state.project.endDate || (ends.length > 0 ? ends.reduce((a, b) => (a > b ? a : b)) : today)
    return { start, end, totalDays: Math.max(1, daysBetween(start, end)) }
  }, [state.project.startDate, state.project.endDate, state.tasks, today])

  function ganttStyle(task: Task): { left: number; width: number } | null {
    if (!task.planStart || !task.planEnd) return null
    const left = clamp((daysBetween(range.start, task.planStart) / range.totalDays) * 100, 0, 100)
    const width = clamp((daysBetween(task.planStart, task.planEnd) / range.totalDays) * 100, 2, 100 - left)
    return { left, width }
  }

  async function handleFile(file: File | undefined): Promise<void> {
    if (!file) return
    setBusy(true)
    try {
      const result = await previewScheduleFile(file)
      if (!result.ok || !result.preview) {
        notify(result.error ?? '计划文件解析失败')
        return
      }
      setPreviewFile(file)
      setPreview(result.preview)
      setMapping({ ...result.preview.mapping })
      setMode('replace')
    } finally {
      setBusy(false)
    }
  }

  async function handleImport(): Promise<void> {
    if (!previewFile || !preview || !mapping) return
    const missing = REQUIRED_FIELDS.filter(field => mapping[field] === null)
    if (missing.length > 0) {
      notify(`请先映射必填字段：${missing.map(field => FIELD_LABELS[field]).join('、')}`)
      return
    }
    setBusy(true)
    try {
      const result = await importScheduleFile(previewFile, mapping, mode, preview.sheetName, preview.headerRow)
      if (applyResult(result, { onState, notify })) {
        notify(`已导入 ${result.imported ?? 0} 条工序${result.warnings && result.warnings.length > 0 ? `，${result.warnings.length} 条提示` : ''}`)
        if (result.warnings && result.warnings.length > 0) notify(result.warnings.slice(0, 3).join('；'))
        setPreview(null)
        setPreviewFile(null)
        setMapping(null)
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleSaveTask(): Promise<void> {
    if (!draft) return
    if (!draft.name.trim()) {
      notify('任务名称不能为空')
      return
    }
    setSaving(true)
    try {
      const task: Partial<Task> = {
        id: draft.id,
        wbsCode: draft.wbsCode.trim(),
        name: draft.name.trim(),
        area: draft.area.trim(),
        discipline: draft.discipline.trim(),
        planStart: draft.planStart,
        planEnd: draft.planEnd,
        actualStart: draft.actualStart,
        actualEnd: draft.actualEnd,
        progress: draft.progress,
        predecessors: draft.predecessors.trim(),
        owner: draft.owner.trim(),
        subcontractorId: draft.subcontractorId,
        milestone: draft.milestone,
        weight: draft.weight,
        notes: draft.notes,
      }
      const result = await saveTask(task)
      if (applyResult(result, { onState, notify }, '工序已保存')) setDraft(null)
    } finally {
      setSaving(false)
    }
  }

  async function handleProgress(task: Task, progress: number): Promise<void> {
    const result = await saveTask({ ...task, progress })
    applyResult(result, { onState, notify }, `「${task.name}」进度已更新为 ${progress}%`)
  }

  async function handleDelete(task: Task): Promise<void> {
    if (!window.confirm(`删除工序「${task.name}」？\n\n引用它的整改、人材机、签证变更会保留，但关联会置空。`)) return
    const result = await deleteTask(task.id)
    applyResult(result, { onState, notify }, '工序已删除')
  }

  const filtered = state.tasks.filter((task) => {
    const metric = metrics.get(task.id)
    if (statusFilter === 'delayed' && !(metric && metric.delayDays > 0)) return false
    if (statusFilter === 'start_overdue' && !(metric && metric.overdueStartDays > 0)) return false
    if (statusFilter === 'deviation' && !(metric && metric.deviation)) return false
    if (statusFilter === 'in_progress' && metric?.status !== 'in_progress') return false
    if (statusFilter === 'not_started' && metric?.status !== 'not_started') return false
    if (statusFilter === 'done' && metric?.status !== 'done') return false
    if (areaFilter !== 'all' && task.area !== areaFilter) return false
    if (subFilter !== 'all' && task.subcontractorId !== subFilter) return false
    const keyword = query.trim().toLowerCase()
    if (!keyword) return true
    return [task.name, task.wbsCode, task.area, task.discipline, task.owner, task.subcontractorName]
      .some(value => value.toLowerCase().includes(keyword))
  })

  return (
    <section className="lbp-section">
      <SectionHeader
        title="总进度计划"
        description={`${state.tasks.length} 条工序 · 总体进度 ${summary.overallProgress}% / 计划 ${summary.plannedProgress}% · 偏差 ${summary.variance >= 0 ? '+' : ''}${summary.variance}%`}
        actions={(
          <>
            <button type="button" className="lbp-btn" onClick={() => { void downloadTemplate() }}>下载模板</button>
            <button type="button" className="lbp-btn" onClick={() => setDraft(emptyDraft())}>新增工序</button>
            <button type="button" className="lbp-btn lbp-btn-primary" disabled={busy} onClick={() => fileRef.current?.click()}>
              {busy ? '解析中…' : '上传总进度计划'}
            </button>
          </>
        )}
      />
      <input
        ref={fileRef}
        className="lbp-file-input"
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={(event) => {
          void handleFile(event.target.files?.[0])
          event.target.value = ''
        }}
      />

      {state.scheduleMeta.importedAt ? (
        <div className="lbp-small lbp-dim" style={{ marginBottom: 10 }}>
          最近导入：{state.scheduleMeta.fileName} · {state.scheduleMeta.sheetName || 'Sheet1'} · {state.scheduleMeta.rowCount} 行 · {state.scheduleMeta.mode === 'replace' ? '覆盖' : '追加'}
          <button type="button" className="lbp-btn-link" style={{ marginLeft: 8 }} onClick={() => { void downloadTemplate() }}>下载标准模板</button>
        </div>
      ) : null}

      <div className="lbp-toolbar">
        <input className="lbp-input" style={{ maxWidth: 200 }} value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索工序 / WBS / 分包" />
        <select className="lbp-select" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="all">全部状态</option>
          <option value="delayed">已逾期</option>
          <option value="start_overdue">应开未开</option>
          <option value="deviation">进度偏差</option>
          <option value="in_progress">进行中</option>
          <option value="not_started">未开始</option>
          <option value="done">已完成</option>
        </select>
        <select className="lbp-select" value={areaFilter} onChange={event => setAreaFilter(event.target.value)}>
          <option value="all">全部区域</option>
          {areas.map(area => <option key={area} value={area}>{area}</option>)}
        </select>
        <select className="lbp-select" value={subFilter} onChange={event => setSubFilter(event.target.value)}>
          <option value="all">全部分包</option>
          {state.subcontractors.map(sub => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
        </select>
        <button type="button" className="lbp-btn lbp-btn-small" onClick={() => setShowGantt(value => !value)}>
          {showGantt ? '隐藏时间轴' : '显示时间轴'}
        </button>
        <span className="lbp-small lbp-dim">显示 {filtered.length} / {state.tasks.length} 条</span>
      </div>

      {filtered.length === 0 ? (
        <div className="lbp-empty">
          {state.tasks.length === 0 ? '还没有总进度计划。点击右上角「上传总进度计划」，支持 Excel(.xlsx/.xls) 和 CSV。' : '没有符合条件的工序'}
        </div>
      ) : (
        <>
          {showGantt ? (
            <div className="lbp-gantt-legend">
              <span><span className="lbp-legend-dot is-plan" />计划工期</span>
              <span><span className="lbp-legend-dot is-actual" />实际完成</span>
              <span>{range.start} ~ {range.end}</span>
            </div>
          ) : null}
          <table className="lbp-table">
            <thead>
              <tr>
                <th>工序</th>
                <th>分包 / 责任人</th>
                <th>计划</th>
                <th>实际</th>
                <th>进度</th>
                <th>偏差 / 状态</th>
                {showGantt ? <th>时间轴</th> : null}
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((task) => {
                const metric = metrics.get(task.id)
                const style = ganttStyle(task)
                const tone = metric?.delayDays
                  ? 'bad'
                  : metric?.overdueStartDays
                    ? 'bad'
                    : metric?.deviation
                      ? 'warn'
                      : metric?.status === 'done'
                        ? 'ok'
                        : metric?.status === 'in_progress'
                          ? 'info'
                          : 'muted'
                const label = metric?.overdueStartDays ? '应开未开' : metric ? TASK_STATUS_LABELS[metric.status] : '未开始'
                return (
                  <tr key={task.id}>
                    <td>
                      <div className="lbp-cell-main">
                        {task.wbsCode ? <span className="lbp-mono lbp-dim">{task.wbsCode} </span> : null}
                        {task.name}
                        {task.milestone ? <Tag tone="info">里程碑</Tag> : null}
                      </div>
                      <div className="lbp-small lbp-dim">{[task.area, task.discipline].filter(Boolean).join(' · ') || '未填区域/专业'}</div>
                    </td>
                    <td>
                      <div>{task.subcontractorName || '—'}</div>
                      <div className="lbp-small lbp-dim">{task.owner || '未指定责任人'}</div>
                    </td>
                    <td className="lbp-small lbp-nowrap">{formatDate(task.planStart)}<br />{formatDate(task.planEnd)}</td>
                    <td className="lbp-small lbp-nowrap">{formatDate(task.actualStart)}<br />{formatDate(task.actualEnd)}</td>
                    <td>
                      <ProgressInput value={task.progress} onCommit={value => { void handleProgress(task, value) }} />
                    </td>
                    <td>
                      <Tag tone={tone}>{label}</Tag>
                      {metric && metric.variance !== 0 ? (
                        <div className="lbp-small lbp-dim">偏差 {metric.variance >= 0 ? '+' : ''}{metric.variance}%</div>
                      ) : null}
                      {metric && metric.delayDays > 0 ? <div className="lbp-small lbp-dim">逾期 {metric.delayDays} 天</div> : null}
                      {metric && metric.overdueStartDays > 0 ? <div className="lbp-small lbp-dim">晚开 {metric.overdueStartDays} 天</div> : null}
                    </td>
                    {showGantt ? (
                      <td className="lbp-gantt-cell">
                        {style ? (
                          <>
                            <div className="lbp-gantt-track">
                              <span className="lbp-gantt-plan" style={{ left: `${style.left}%`, width: `${style.width}%` }} />
                              <span className="lbp-gantt-actual" style={{ left: `${style.left}%`, width: `${(style.width * task.progress) / 100}%` }} />
                            </div>
                            <div className="lbp-gantt-label"><span>{task.planStart.slice(5)}</span><span>{task.planEnd.slice(5)}</span></div>
                          </>
                        ) : <span className="lbp-dim">未填日期</span>}
                      </td>
                    ) : null}
                    <td>
                      <div className="lbp-row-actions">
                        <button type="button" className="lbp-btn lbp-btn-small" onClick={() => setDraft(fromTask(task))}>编辑</button>
                        <button type="button" className="lbp-btn lbp-btn-small lbp-btn-danger" onClick={() => { void handleDelete(task) }}>删除</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </>
      )}

      <Modal
        open={preview !== null}
        title={preview ? `导入总进度计划 · ${preview.fileName}` : '导入总进度计划'}
        width={780}
        onClose={() => { if (!busy) { setPreview(null); setPreviewFile(null); setMapping(null) } }}
        footer={(
          <>
            <button type="button" className="lbp-btn" disabled={busy} onClick={() => { setPreview(null); setPreviewFile(null); setMapping(null) }}>取消</button>
            <button type="button" className="lbp-btn lbp-btn-primary" disabled={busy} onClick={() => { void handleImport() }}>
              {busy ? '导入中…' : '确认导入'}
            </button>
          </>
        )}
      >
        {preview && mapping ? (
          <div>
            <div className="lbp-small lbp-dim" style={{ marginBottom: 8 }}>
              工作表：{preview.sheetName} · 表头第 {preview.headerRow + 1} 行 · 有效数据 {preview.totalRows} 行
            </div>
            {preview.warnings.map((warning, index) => <div key={index} className="lbp-warning">{warning}</div>)}

            <div className="lbp-field">
              <span className="lbp-field-label">导入方式</span>
              <div className="lbp-inline">
                <label className="lbp-inline"><input type="radio" checked={mode === 'replace'} onChange={() => setMode('replace')} /> 覆盖当前计划</label>
                <label className="lbp-inline"><input type="radio" checked={mode === 'append'} onChange={() => setMode('append')} /> 追加到当前计划</label>
              </div>
              {mode === 'replace' && state.tasks.length > 0 ? <span className="lbp-field-hint">会清空现有 {state.tasks.length} 条工序，相关整改/人材机/签证的工序关联会置空。</span> : null}
            </div>

            <div className="lbp-mapping-grid">
              {SCHEDULE_FIELDS.map(field => (
                <label key={field} className="lbp-field">
                  <span className="lbp-field-label">
                    {FIELD_LABELS[field]}{REQUIRED_FIELDS.includes(field) ? ' *' : ''}
                  </span>
                  <select
                    className="lbp-select"
                    value={mapping[field] === null ? -1 : mapping[field] ?? -1}
                    onChange={(event) => {
                      const value = Number(event.target.value)
                      setMapping({ ...mapping, [field]: value < 0 ? null : value })
                    }}
                  >
                    <option value={-1}>不导入</option>
                    {preview.headers.map((header, index) => (
                      <option key={`${field}-${index}`} value={index}>{index + 1}. {header}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>

            <div className="lbp-preview-table">
              <table className="lbp-table">
                <thead>
                  <tr>{preview.headers.map(header => <th key={header}>{header}</th>)}</tr>
                </thead>
                <tbody>
                  {preview.sampleRows.map((row, index) => (
                    <tr key={index}>
                      {preview.headers.map(header => (
                        <td key={`${index}-${header}`} className="lbp-small">{row[header] || '—'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="lbp-small lbp-dim" style={{ marginTop: 6 }}>仅预览前 5 行；确认后按映射导入全部数据。</div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={draft !== null}
        title={draft?.id ? '编辑工序' : '新增工序'}
        width={620}
        onClose={() => setDraft(null)}
        footer={(
          <>
            <button type="button" className="lbp-btn" onClick={() => setDraft(null)}>取消</button>
            <button type="button" className="lbp-btn lbp-btn-primary" disabled={saving} onClick={() => { void handleSaveTask() }}>{saving ? '保存中…' : '保存'}</button>
          </>
        )}
      >
        {draft ? (
          <div>
            <div className="lbp-grid-2">
              <Field label="任务名称 *">
                <input className="lbp-input" value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} />
              </Field>
              <Field label="序号 / WBS">
                <input className="lbp-input" value={draft.wbsCode} onChange={event => setDraft({ ...draft, wbsCode: event.target.value })} />
              </Field>
              <Field label="楼栋 / 区域">
                <input className="lbp-input" value={draft.area} onChange={event => setDraft({ ...draft, area: event.target.value })} />
              </Field>
              <Field label="专业">
                <input className="lbp-input" value={draft.discipline} onChange={event => setDraft({ ...draft, discipline: event.target.value })} />
              </Field>
              <Field label="计划开始">
                <input className="lbp-input" type="date" value={draft.planStart} onChange={event => setDraft({ ...draft, planStart: event.target.value })} />
              </Field>
              <Field label="计划完成">
                <input className="lbp-input" type="date" value={draft.planEnd} onChange={event => setDraft({ ...draft, planEnd: event.target.value })} />
              </Field>
              <Field label="实际开始">
                <input className="lbp-input" type="date" value={draft.actualStart} onChange={event => setDraft({ ...draft, actualStart: event.target.value })} />
              </Field>
              <Field label="实际完成">
                <input className="lbp-input" type="date" value={draft.actualEnd} onChange={event => setDraft({ ...draft, actualEnd: event.target.value })} />
              </Field>
              <Field label="进度 %">
                <input className="lbp-input" type="number" min={0} max={100} value={draft.progress} onChange={event => setDraft({ ...draft, progress: Math.min(100, Math.max(0, Number(event.target.value) || 0)) })} />
              </Field>
              <Field label="权重">
                <input className="lbp-input" type="number" min={0} value={draft.weight} onChange={event => setDraft({ ...draft, weight: Math.max(0, Number(event.target.value) || 0) })} />
              </Field>
              <Field label="分包单位">
                <select className="lbp-select" value={draft.subcontractorId} onChange={event => setDraft({ ...draft, subcontractorId: event.target.value })}>
                  <option value="">未指定</option>
                  {state.subcontractors.map(sub => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
                </select>
              </Field>
              <Field label="责任人">
                <input className="lbp-input" value={draft.owner} onChange={event => setDraft({ ...draft, owner: event.target.value })} />
              </Field>
            </div>
            <Field label="前置任务" hint="填 WBS/序号或工序名称，逗号分隔；用于工序穿插提醒">
              <input className="lbp-input" value={draft.predecessors} onChange={event => setDraft({ ...draft, predecessors: event.target.value })} />
            </Field>
            <label className="lbp-inline lbp-small" style={{ marginBottom: 10 }}>
              <input type="checkbox" checked={draft.milestone} onChange={event => setDraft({ ...draft, milestone: event.target.checked })} />
              <span>里程碑节点</span>
            </label>
            <Field label="备注">
              <textarea className="lbp-textarea" value={draft.notes} onChange={event => setDraft({ ...draft, notes: event.target.value })} />
            </Field>
          </div>
        ) : null}
      </Modal>
    </section>
  )
}