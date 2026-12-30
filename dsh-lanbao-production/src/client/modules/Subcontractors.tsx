import { useMemo, useState } from 'react'
import {
  averageScore,
  evaluationDue,
  gradeOf,
  latestSubcontractorAverage,
  subcontractorSuggestion,
} from '../../analytics.ts'
import { EVAL_DIMENSIONS, EVAL_LABELS, SUBCONTRACTOR_STATUS_LABELS } from '../../types.ts'
import type { EvalDimension, Subcontractor, SubcontractorStatus } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Empty, Field, Modal, ScoreBar, SectionHeader, Tag, formatDate, formatMoney, todayText } from '../components.tsx'
import { deleteEvaluation, deleteSubcontractor, evaluateSubcontractor, saveSubcontractor } from '../api.ts'

interface SubDraft {
  id?: string
  name: string
  specialty: string
  contact: string
  phone: string
  contractAmount: number
  status: SubcontractorStatus
}

interface EvalDraft {
  subcontractorId: string
  period: string
  date: string
  evaluator: string
  notes: string
  scores: Record<EvalDimension, number>
}

function emptyDraft(): SubDraft {
  return { name: '', specialty: '', contact: '', phone: '', contractAmount: 0, status: 'active' }
}

function fromSub(sub: Subcontractor): SubDraft {
  return {
    id: sub.id,
    name: sub.name,
    specialty: sub.specialty,
    contact: sub.contact,
    phone: sub.phone,
    contractAmount: sub.contractAmount,
    status: sub.status,
  }
}

function periodNow(): string {
  const now = new Date()
  return `${now.getFullYear()}-${now.getMonth() + 1}`
}

export function Subcontractors({ state, onState, notify }: ModuleProps) {
  const today = todayText()
  const [draft, setDraft] = useState<SubDraft | null>(null)
  const [evalDraft, setEvalDraft] = useState<EvalDraft | null>(null)
  const [saving, setSaving] = useState(false)

  const stats = useMemo(() => new Map(state.subcontractors.map((sub) => {
    const suggestion = subcontractorSuggestion(sub, state, today)
    const latest = latestSubcontractorAverage(sub)
    const average = latest > 0 ? latest : Math.round((suggestion.quality + suggestion.safety + suggestion.schedule + suggestion.cooperation + suggestion.cost) / 5)
    const latestEvaluation = [...sub.evaluations].sort((left, right) => right.date.localeCompare(left.date))[0] ?? null
    const tasks = state.tasks.filter(task => task.subcontractorId === sub.id).length
    return [sub.id, { suggestion, average, latest, latestEvaluation, due: evaluationDue(sub, today), tasks }]
  })), [state, today])

  async function handleSave(): Promise<void> {
    if (!draft) return
    if (!draft.name.trim()) {
      notify('分包单位名称不能为空')
      return
    }
    setSaving(true)
    try {
      const result = await saveSubcontractor({
        id: draft.id,
        name: draft.name.trim(),
        specialty: draft.specialty.trim(),
        contact: draft.contact.trim(),
        phone: draft.phone.trim(),
        contractAmount: draft.contractAmount,
        status: draft.status,
      })
      if (applyResult(result, { onState, notify }, '分包单位已保存')) setDraft(null)
    } finally {
      setSaving(false)
    }
  }

  function openEvaluation(sub: Subcontractor): void {
    const suggestion = subcontractorSuggestion(sub, state, today)
    setEvalDraft({
      subcontractorId: sub.id,
      period: periodNow(),
      date: today,
      evaluator: '',
      notes: '',
      scores: {
        quality: suggestion.quality,
        safety: suggestion.safety,
        schedule: suggestion.schedule,
        cooperation: suggestion.cooperation,
        cost: suggestion.cost,
      },
    })
  }

  async function handleEvaluate(): Promise<void> {
    if (!evalDraft) return
    setSaving(true)
    try {
      const result = await evaluateSubcontractor(evalDraft.subcontractorId, {
        period: evalDraft.period,
        date: evalDraft.date,
        evaluator: evalDraft.evaluator,
        notes: evalDraft.notes,
        scores: evalDraft.scores,
      })
      if (applyResult(result, { onState, notify }, '考核已保存')) setEvalDraft(null)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteSub(sub: Subcontractor): Promise<void> {
    if (!window.confirm(`删除分包单位「${sub.name}」？\n\n考核记录会一起删除，关联的工序/整改/签证会解除分包关联。`)) return
    const result = await deleteSubcontractor(sub.id)
    applyResult(result, { onState, notify }, '分包单位已删除')
  }

  async function handleDeleteEval(sub: Subcontractor, evaluationId: string): Promise<void> {
    if (!window.confirm('删除这条考核记录？')) return
    const result = await deleteEvaluation(sub.id, evaluationId)
    applyResult(result, { onState, notify }, '考核记录已删除')
  }

  const evalSub = evalDraft ? state.subcontractors.find(sub => sub.id === evalDraft.subcontractorId) ?? null : null
  const evalStats = evalSub ? stats.get(evalSub.id) : null
  const evalTotal = evalDraft ? averageScore(evalDraft.scores) : 0
  const evalGrade = evalDraft ? gradeOf(evalTotal, evalDraft.scores) : 'B'

  return (
    <section className="lbp-section">
      <SectionHeader
        title="分包考核"
        description="按质量、安全、进度、配合、成本五维考核；系统会根据逾期/整改/偏差给出建议分"
        actions={<button type="button" className="lbp-btn lbp-btn-primary" onClick={() => setDraft(emptyDraft())}>新增分包</button>}
      />

      {state.subcontractors.length === 0 ? (
        <div className="lbp-empty">还没有分包单位。导入总进度计划时会根据「分包单位」列自动创建，也可以手动新增。</div>
      ) : (
        <table className="lbp-table">
          <thead>
            <tr>
              <th>分包单位</th>
              <th>专业 / 联系人</th>
              <th>合同额</th>
              <th>关联工序</th>
              <th>最近考核</th>
              <th>系统建议</th>
              <th>状态</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {state.subcontractors.map((sub) => {
              const item = stats.get(sub.id)
              if (!item) return null
              const latest = item.latestEvaluation
              const suggestionAvg = Math.round((item.suggestion.quality + item.suggestion.safety + item.suggestion.schedule + item.suggestion.cooperation + item.suggestion.cost) / 5)
              return (
                <tr key={sub.id}>
                  <td>
                    <div className="lbp-cell-main">{sub.name}</div>
                    <div className="lbp-small lbp-dim">{sub.specialty || '未填专业'}</div>
                  </td>
                  <td>
                    <div>{sub.contact || '—'}</div>
                    <div className="lbp-small lbp-dim">{sub.phone || '—'}</div>
                  </td>
                  <td>{formatMoney(sub.contractAmount)}</td>
                  <td>{item.tasks}</td>
                  <td>
                    {latest ? (
                      <>
                        <Tag tone={latest.grade === 'A' ? 'ok' : latest.grade === 'B' ? 'info' : latest.grade === 'C' ? 'warn' : 'bad'}>
                          {latest.grade} · {latest.total} 分
                        </Tag>
                        <div className="lbp-small lbp-dim">{latest.period} · {formatDate(latest.date)}</div>
                      </>
                    ) : <span className="lbp-dim">未考核</span>}
                    {item.due ? <div><Tag tone="warn">考核到期</Tag></div> : null}
                  </td>
                  <td>
                    <ScoreBar value={suggestionAvg} />
                    <div className="lbp-small lbp-dim">延期 {item.suggestion.delayedTasks} · 问题 {item.suggestion.openIssues}（逾期 {item.suggestion.overdueIssues}）</div>
                  </td>
                  <td><Tag tone={sub.status === 'active' ? 'ok' : sub.status === 'paused' ? 'warn' : 'bad'}>{SUBCONTRACTOR_STATUS_LABELS[sub.status]}</Tag></td>
                  <td>
                    <div className="lbp-row-actions">
                      <button type="button" className="lbp-btn lbp-btn-small" onClick={() => openEvaluation(sub)}>考核</button>
                      <button type="button" className="lbp-btn lbp-btn-small" onClick={() => setDraft(fromSub(sub))}>编辑</button>
                      <button type="button" className="lbp-btn lbp-btn-small lbp-btn-danger" onClick={() => { void handleDeleteSub(sub) }}>删除</button>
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
        title={draft?.id ? '编辑分包单位' : '新增分包单位'}
        width={520}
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
              <Field label="名称 *">
                <input className="lbp-input" value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} />
              </Field>
              <Field label="专业">
                <input className="lbp-input" value={draft.specialty} onChange={event => setDraft({ ...draft, specialty: event.target.value })} placeholder="例如：主体结构 / 机电安装" />
              </Field>
              <Field label="联系人">
                <input className="lbp-input" value={draft.contact} onChange={event => setDraft({ ...draft, contact: event.target.value })} />
              </Field>
              <Field label="电话">
                <input className="lbp-input" value={draft.phone} onChange={event => setDraft({ ...draft, phone: event.target.value })} />
              </Field>
              <Field label="合同额（元）">
                <input className="lbp-input" type="number" min={0} value={draft.contractAmount} onChange={event => setDraft({ ...draft, contractAmount: Math.max(0, Number(event.target.value) || 0) })} />
              </Field>
              <Field label="状态">
                <select className="lbp-select" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as SubcontractorStatus })}>
                  {(Object.keys(SUBCONTRACTOR_STATUS_LABELS) as SubcontractorStatus[]).map(key => <option key={key} value={key}>{SUBCONTRACTOR_STATUS_LABELS[key]}</option>)}
                </select>
              </Field>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={evalDraft !== null}
        title={evalSub ? `分包考核 · ${evalSub.name}` : '分包考核'}
        width={680}
        onClose={() => setEvalDraft(null)}
        footer={(
          <>
            <button type="button" className="lbp-btn" onClick={() => setEvalDraft(null)}>取消</button>
            <button type="button" className="lbp-btn lbp-btn-primary" disabled={saving} onClick={() => { void handleEvaluate() }}>{saving ? '保存中…' : '保存考核'}</button>
          </>
        )}
      >
        {evalDraft && evalSub && evalStats ? (
          <div>
            <div className="lbp-warning">
              系统建议分：{evalStats.suggestion.reason}。已预填建议分，可手动调整。
            </div>
            <div className="lbp-grid-2">
              <Field label="考核周期">
                <input className="lbp-input" value={evalDraft.period} onChange={event => setEvalDraft({ ...evalDraft, period: event.target.value })} placeholder="例如：2026-12" />
              </Field>
              <Field label="考核日期">
                <input className="lbp-input" type="date" value={evalDraft.date} onChange={event => setEvalDraft({ ...evalDraft, date: event.target.value })} />
              </Field>
              <Field label="考核人">
                <input className="lbp-input" value={evalDraft.evaluator} onChange={event => setEvalDraft({ ...evalDraft, evaluator: event.target.value })} />
              </Field>
            </div>

            <div className="lbp-field">
              <span className="lbp-field-label">五维评分（0-100）</span>
              <div className="lbp-inline">
                {EVAL_DIMENSIONS.map(key => (
                  <label key={key} className="lbp-inline lbp-small">
                    <span>{EVAL_LABELS[key]}</span>
                    <input
                      className="lbp-input"
                      type="number"
                      min={0}
                      max={100}
                      value={evalDraft.scores[key]}
                      onChange={event => setEvalDraft({
                        ...evalDraft,
                        scores: { ...evalDraft.scores, [key]: Math.min(100, Math.max(0, Math.round(Number(event.target.value) || 0))) },
                      })}
                    />
                  </label>
                ))}
              </div>
              <span className="lbp-field-hint">当前合计：{evalTotal} 分 · 等级 {evalGrade}（A≥90 且单项≥80；B≥80 且单项≥70；C≥70 且单项≥60）</span>
            </div>

            <Field label="考核说明">
              <textarea className="lbp-textarea" value={evalDraft.notes} onChange={event => setEvalDraft({ ...evalDraft, notes: event.target.value })} />
            </Field>

            <div className="lbp-divider" />
            <h3>历史考核（{evalSub.evaluations.length}）</h3>
            {evalSub.evaluations.length === 0 ? <div className="lbp-dim">暂无记录</div> : (
              <ul className="lbp-list">
                {[...evalSub.evaluations].sort((left, right) => right.date.localeCompare(left.date)).map(entry => (
                  <li key={entry.id} className="lbp-list-item">
                    <div className="lbp-list-item-main">
                      <div>
                        <div>{entry.period} · <Tag tone={entry.grade === 'A' ? 'ok' : entry.grade === 'B' ? 'info' : entry.grade === 'C' ? 'warn' : 'bad'}>{entry.grade} · {entry.total} 分</Tag></div>
                        <div className="lbp-small lbp-dim">{formatDate(entry.date)} · {entry.evaluator || '未填考核人'}</div>
                        {entry.notes ? <div className="lbp-small">{entry.notes}</div> : null}
                      </div>
                      <button type="button" className="lbp-btn lbp-btn-small lbp-btn-danger" onClick={() => { void handleDeleteEval(evalSub, entry.id) }}>删除</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </Modal>
    </section>
  )
}