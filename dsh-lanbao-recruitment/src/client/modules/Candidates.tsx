import { useState } from 'react'
import { ACTIVE_STAGES, STAGE_LABELS } from '../../types.ts'
import type { Candidate, Stage } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Drawer, Empty, SectionHeader, Tag, formatDate, formatDateTime, todayText } from '../components.tsx'
import { deleteCandidate, deleteCommunication, deleteInterview, saveCandidate } from '../api.ts'

type Status = 'active' | 'paused' | 'archived'

interface Draft {
  id?: string
  name: string
  phone: string
  email: string
  positionId: string
  resumeId: string
  source: string
  stage: Stage
  status: Status
  owner: string
  nextFollowUpAt: string
  notes: string
}

const STATUS_LABELS: Record<Status, string> = { active: '推进中', paused: '暂停', archived: '归档' }
const ALL_STAGES = Object.keys(STAGE_LABELS) as Stage[]

function emptyDraft(): Draft {
  return {
    name: '',
    phone: '',
    email: '',
    positionId: '',
    resumeId: '',
    source: '',
    stage: 'screening',
    status: 'active',
    owner: '',
    nextFollowUpAt: todayText(),
    notes: '',
  }
}

function fromCandidate(candidate: Candidate): Draft {
  return {
    id: candidate.id,
    name: candidate.name,
    phone: candidate.phone,
    email: candidate.email,
    positionId: candidate.positionId ?? '',
    resumeId: candidate.resumeId ?? '',
    source: candidate.source,
    stage: candidate.stage,
    status: candidate.status,
    owner: candidate.owner,
    nextFollowUpAt: candidate.nextFollowUpAt,
    notes: candidate.notes,
  }
}

export function Candidates({ state, onState, notify, onNavigate }: ModuleProps) {
  const [query, setQuery] = useState('')
  const [stageFilter, setStageFilter] = useState('active')
  const [positionFilter, setPositionFilter] = useState('all')
  const [mode, setMode] = useState<'table' | 'board'>('table')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  const filtered = state.candidates.filter((candidate) => {
    if (stageFilter === 'active' && !ACTIVE_STAGES.includes(candidate.stage)) return false
    if (stageFilter !== 'active' && stageFilter !== 'all' && candidate.stage !== stageFilter) return false
    if (positionFilter !== 'all' && (candidate.positionId ?? '') !== positionFilter) return false
    const keyword = query.trim().toLowerCase()
    if (!keyword) return true
    return [candidate.name, candidate.phone, candidate.owner]
      .some(value => value.toLowerCase().includes(keyword))
  })

  function positionTitle(positionId: string | null): string {
    if (!positionId) return '未指定岗位'
    return state.positions.find(position => position.id === positionId)?.title ?? '岗位已删除'
  }

  async function handleSave(): Promise<void> {
    if (!draft) return
    if (!draft.name.trim()) {
      notify('候选人姓名不能为空')
      return
    }
    setSaving(true)
    try {
      const result = await saveCandidate({
        id: draft.id,
        name: draft.name.trim(),
        phone: draft.phone.trim(),
        email: draft.email.trim(),
        positionId: draft.positionId,
        resumeId: draft.resumeId,
        source: draft.source.trim(),
        stage: draft.stage,
        status: draft.status,
        owner: draft.owner.trim(),
        nextFollowUpAt: draft.nextFollowUpAt,
        notes: draft.notes,
      })
      if (applyResult(result, { onState, notify }, '候选人已保存')) setDraft(null)
    } finally {
      setSaving(false)
    }
  }

  async function changeStage(candidate: Candidate, stage: Stage): Promise<void> {
    const result = await saveCandidate({ ...candidate, stage })
    applyResult(result, { onState, notify }, `已更新为「${STAGE_LABELS[stage]}」`)
  }

  async function handleDelete(candidate: Candidate): Promise<void> {
    if (!window.confirm(`删除候选人「${candidate.name}」？\n\n关联的沟通和面试记录也会删除。`)) return
    const result = await deleteCandidate(candidate.id)
    if (applyResult(result, { onState, notify }, '候选人已删除')) setDraft(null)
  }

  const activeDraftCandidate = draft?.id ? state.candidates.find(item => item.id === draft.id) ?? null : null
  const communications = activeDraftCandidate
    ? state.communications.filter(item => item.candidateId === activeDraftCandidate.id)
    : []
  const interviews = activeDraftCandidate
    ? state.interviews.filter(item => item.candidateId === activeDraftCandidate.id)
    : []

  return (
    <section className="lbr-section">
      <SectionHeader
        title="候选人"
        description="推进阶段、跟进时间和沟通/面试记录都在这里"
        actions={(
          <>
            <button type="button" className="lbr-btn" onClick={() => setMode(mode === 'table' ? 'board' : 'table')}>
              {mode === 'table' ? '看板视图' : '表格视图'}
            </button>
            <button type="button" className="lbr-btn lbr-btn-primary" onClick={() => setDraft(emptyDraft())}>新增候选人</button>
          </>
        )}
      />

      <div className="lbr-inline">
        <input className="lbr-input" style={{ maxWidth: 220 }} value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索姓名 / 手机 / 负责人" />
        <select className="lbr-select" style={{ maxWidth: 150 }} value={stageFilter} onChange={event => setStageFilter(event.target.value)}>
          <option value="active">推进中</option>
          <option value="all">全部阶段</option>
          {ALL_STAGES.map(stage => <option key={stage} value={stage}>{STAGE_LABELS[stage]}</option>)}
        </select>
        <select className="lbr-select" style={{ maxWidth: 180 }} value={positionFilter} onChange={event => setPositionFilter(event.target.value)}>
          <option value="all">全部岗位</option>
          {state.positions.map(position => <option key={position.id} value={position.id}>{position.title}</option>)}
        </select>
        <span className="lbr-small lbr-dim">共 {filtered.length} 人</span>
      </div>

      {filtered.length === 0 ? (
        <div className="lbr-empty lbr-mt">
          {state.candidates.length === 0 ? '还没有候选人。可以从简历详情一键创建，或点右上角新增。' : '没有符合条件的候选人'}
        </div>
      ) : mode === 'board' ? (
        <div className="lbr-kanban lbr-mt">
          {ACTIVE_STAGES.map((stage) => {
            const column = filtered.filter(candidate => candidate.stage === stage)
            return (
              <div key={stage} className="lbr-kanban-col">
                <h4><span>{STAGE_LABELS[stage]}</span><span className="lbr-dim">{column.length}</span></h4>
                {column.length === 0 ? <div className="lbr-small lbr-dim">暂无</div> : column.map(candidate => (
                  <div key={candidate.id} className="lbr-kanban-card" onClick={() => setDraft(fromCandidate(candidate))}>
                    <div>{candidate.name}</div>
                    <div className="lbr-small lbr-dim">{positionTitle(candidate.positionId)}</div>
                    <div className="lbr-small lbr-dim">跟进 {candidate.nextFollowUpAt || '未设置'}</div>
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      ) : (
        <table className="lbr-table lbr-mt">
          <thead>
            <tr>
              <th>姓名</th>
              <th>岗位</th>
              <th>阶段</th>
              <th>下次跟进</th>
              <th>最近联系</th>
              <th>负责人</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map(candidate => (
              <tr key={candidate.id}>
                <td>
                  <button type="button" className="lbr-btn-link lbr-cell-main" onClick={() => setDraft(fromCandidate(candidate))}>{candidate.name}</button>
                  <div className="lbr-small lbr-dim">{candidate.phone || candidate.email || '—'}</div>
                </td>
                <td>{positionTitle(candidate.positionId)}</td>
                <td>
                  <select className="lbr-select" style={{ maxWidth: 120 }} value={candidate.stage} onChange={event => { void changeStage(candidate, event.target.value as Stage) }}>
                    {ALL_STAGES.map(stage => <option key={stage} value={stage}>{STAGE_LABELS[stage]}</option>)}
                  </select>
                </td>
                <td>
                  {candidate.nextFollowUpAt
                    ? <Tag tone={candidate.nextFollowUpAt <= todayText() ? 'warn' : 'muted'}>{candidate.nextFollowUpAt}</Tag>
                    : <span className="lbr-dim">—</span>}
                </td>
                <td className="lbr-small lbr-dim">{formatDateTime(candidate.lastContactAt)}</td>
                <td>{candidate.owner || '—'}</td>
                <td>
                  <div className="lbr-row-actions">
                    <button type="button" className="lbr-btn lbr-btn-small" onClick={() => onNavigate('communications', candidate.id)}>沟通</button>
                    <button type="button" className="lbr-btn lbr-btn-small" onClick={() => onNavigate('interviews', candidate.id)}>面试</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <Drawer open={draft !== null} title={draft?.id ? '候选人详情' : '新增候选人'} onClose={() => setDraft(null)} width={620}>
        {draft ? (
          <div>
            <div className="lbr-grid-2">
              <label className="lbr-field">
                <span className="lbr-field-label">姓名 *</span>
                <input className="lbr-input" value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} />
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">手机号</span>
                <input className="lbr-input" value={draft.phone} onChange={event => setDraft({ ...draft, phone: event.target.value })} />
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">邮箱</span>
                <input className="lbr-input" value={draft.email} onChange={event => setDraft({ ...draft, email: event.target.value })} />
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">岗位</span>
                <select className="lbr-select" value={draft.positionId} onChange={event => setDraft({ ...draft, positionId: event.target.value })}>
                  <option value="">未指定</option>
                  {state.positions.map(position => <option key={position.id} value={position.id}>{position.title}</option>)}
                </select>
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">关联简历</span>
                <select className="lbr-select" value={draft.resumeId} onChange={event => setDraft({ ...draft, resumeId: event.target.value })}>
                  <option value="">不关联</option>
                  {state.resumes.map(resume => <option key={resume.id} value={resume.id}>{resume.displayName}</option>)}
                </select>
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">来源</span>
                <input className="lbr-input" value={draft.source} onChange={event => setDraft({ ...draft, source: event.target.value })} placeholder="猎头 / 内推 / 招聘网站" />
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">阶段</span>
                <select className="lbr-select" value={draft.stage} onChange={event => setDraft({ ...draft, stage: event.target.value as Stage })}>
                  {ALL_STAGES.map(stage => <option key={stage} value={stage}>{STAGE_LABELS[stage]}</option>)}
                </select>
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">状态</span>
                <select className="lbr-select" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as Status })}>
                  {(Object.keys(STATUS_LABELS) as Status[]).map(status => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
                </select>
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">负责人</span>
                <input className="lbr-input" value={draft.owner} onChange={event => setDraft({ ...draft, owner: event.target.value })} />
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">下次跟进</span>
                <input className="lbr-input" type="date" value={draft.nextFollowUpAt} onChange={event => setDraft({ ...draft, nextFollowUpAt: event.target.value })} />
              </label>
            </div>

            <label className="lbr-field">
              <span className="lbr-field-label">备注</span>
              <textarea className="lbr-textarea" value={draft.notes} onChange={event => setDraft({ ...draft, notes: event.target.value })} />
            </label>

            <div className="lbr-inline">
              <button type="button" className="lbr-btn lbr-btn-primary" disabled={saving} onClick={() => { void handleSave() }}>{saving ? '保存中…' : '保存'}</button>
              {draft.id ? (
                <>
                  <button type="button" className="lbr-btn" onClick={() => onNavigate('communications', draft.id)}>记录沟通</button>
                  <button type="button" className="lbr-btn" onClick={() => onNavigate('interviews', draft.id)}>安排面试</button>
                  <button type="button" className="lbr-btn lbr-btn-danger" onClick={() => { const candidate = state.candidates.find(item => item.id === draft.id); if (candidate) void handleDelete(candidate) }}>删除</button>
                </>
              ) : null}
            </div>

            {activeDraftCandidate ? (
              <>
                <div className="lbr-divider" />
                <h3>阶段历史</h3>
                {activeDraftCandidate.stageHistory.length === 0 ? <div className="lbr-dim">暂无</div> : (
                  <ul className="lbr-list">
                    {[...activeDraftCandidate.stageHistory].reverse().map((entry, index) => (
                      <li key={`${entry.at}-${index}`} className="lbr-list-item">
                        <div className="lbr-list-item-main">
                          <div>{STAGE_LABELS[entry.stage]}{entry.note ? <span className="lbr-dim"> · {entry.note}</span> : null}</div>
                          <span className="lbr-small lbr-dim">{formatDateTime(entry.at)}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="lbr-divider" />
                <h3>沟通记录（{communications.length}）</h3>
                {communications.length === 0 ? <div className="lbr-dim">暂无</div> : (
                  <ul className="lbr-list">
                    {communications.map(item => (
                      <li key={item.id} className="lbr-list-item">
                        <div className="lbr-list-item-main">
                          <div>
                            <div>{item.notes || item.outcome || '沟通记录'}</div>
                            <div className="lbr-small lbr-dim">{formatDateTime(item.startedAt)} · {Math.round(item.durationSec / 60)} 分钟</div>
                          </div>
                          <button type="button" className="lbr-btn lbr-btn-small lbr-btn-danger" onClick={() => {
                            void deleteCommunication(item.id).then(result => applyResult(result, { onState, notify }, '已删除沟通记录'))
                          }}>删除</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="lbr-divider" />
                <h3>面试记录（{interviews.length}）</h3>
                {interviews.length === 0 ? <div className="lbr-dim">暂无</div> : (
                  <ul className="lbr-list">
                    {interviews.map(item => (
                      <li key={item.id} className="lbr-list-item">
                        <div className="lbr-list-item-main">
                          <div>
                            <div>{item.round === 1 ? '一面' : '二面'} · {item.recommendation === 'pass' ? '通过' : item.recommendation === 'reject' ? '不通过' : item.recommendation === 'hold' ? '待定' : '未结论'}</div>
                            <div className="lbr-small lbr-dim">{formatDateTime(item.scheduledAt)} · {item.interviewer || '未填面试官'}</div>
                          </div>
                          <button type="button" className="lbr-btn lbr-btn-small lbr-btn-danger" onClick={() => {
                            void deleteInterview(item.id).then(result => applyResult(result, { onState, notify }, '已删除面试记录'))
                          }}>删除</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : null}
          </div>
        ) : null}
      </Drawer>
    </section>
  )
}