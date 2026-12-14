import { useEffect, useState } from 'react'
import { DIMENSION_KEYS, DIMENSION_LABELS, STAGE_LABELS } from '../../types.ts'
import type { DimensionKey, Interview } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Empty, SectionHeader, Tag, formatDateTime } from '../components.tsx'
import { deleteInterview, saveInterview } from '../api.ts'
import { recommendQuestions } from '../../match.ts'
import { buildInterviewPrompt, copyText } from '../prompt.ts'

function defaultSchedule(): string {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  date.setHours(10, 0, 0, 0)
  const month = date.getMonth() + 1
  const day = date.getDate()
  return `${date.getFullYear()}-${month < 10 ? `0${month}` : month}-${day < 10 ? `0${day}` : day}T10:00`
}

function lines(text: string): string[] {
  return text.split('\n').map(item => item.trim()).filter(Boolean)
}

function emptyScores(): Record<DimensionKey, number> {
  const result = {} as Record<DimensionKey, number>
  for (const key of DIMENSION_KEYS) result[key] = 0
  return result
}

export function Interviews({ state, onState, notify, onNavigate, initialCandidateId }: ModuleProps) {
  const candidates = state.candidates.filter(candidate => candidate.status !== 'archived')
  const [candidateId, setCandidateId] = useState(initialCandidateId ?? candidates[0]?.id ?? '')
  const [round, setRound] = useState<1 | 2>(1)
  const [scheduledAt, setScheduledAt] = useState(defaultSchedule())
  const [interviewer, setInterviewer] = useState('')
  const [questionsText, setQuestionsText] = useState('')
  const [notes, setNotes] = useState('')
  const [summary, setSummary] = useState('')
  const [scores, setScores] = useState<Record<DimensionKey, number>>(emptyScores)
  const [recommendation, setRecommendation] = useState<Interview['recommendation']>('')
  const [saving, setSaving] = useState(false)

  const candidate = state.candidates.find(item => item.id === candidateId) ?? candidates[0] ?? null
  const position = candidate?.positionId
    ? state.positions.find(item => item.id === candidate.positionId) ?? null
    : null
  const resume = candidate?.resumeId
    ? state.resumes.find(item => item.id === candidate.resumeId) ?? null
    : null

  useEffect(() => {
    if (initialCandidateId) setCandidateId(initialCandidateId)
  }, [initialCandidateId])

  useEffect(() => {
    if (!candidate) return
    const recommended = recommendQuestions(position, resume?.matchDetail ?? null, round)
    setQuestionsText(recommended.join('\n'))
    setScheduledAt(defaultSchedule())
    setInterviewer('')
    setNotes('')
    setSummary('')
    setScores(emptyScores())
    setRecommendation('')
  }, [candidate?.id, position?.id, round])

  function regenerateQuestions(): void {
    const recommended = recommendQuestions(position, resume?.matchDetail ?? null, round)
    setQuestionsText(recommended.join('\n'))
  }

  function insertTimestamp(): void {
    const now = new Date()
    const stamp = `${now.getHours() < 10 ? `0${now.getHours()}` : now.getHours()}:${now.getMinutes() < 10 ? `0${now.getMinutes()}` : now.getMinutes()}`
    setNotes(current => `${current}${current.endsWith('\n') || current.length === 0 ? '' : '\n'}[${stamp}] `)
  }

  async function handleSave(): Promise<void> {
    if (!candidate) {
      notify('先选择候选人')
      return
    }
    setSaving(true)
    try {
      const result = await saveInterview({
        candidateId: candidate.id,
        round,
        scheduledAt,
        interviewer,
        questions: lines(questionsText),
        notes,
        summary,
        scores,
        recommendation,
      })
      if (applyResult(result, { onState, notify }, '面试记录已保存')) {
        setNotes('')
        setSummary('')
        setScores(emptyScores())
        setRecommendation('')
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleCopyPrompt(): Promise<void> {
    if (!candidate) return
    const ok = await copyText(buildInterviewPrompt(candidate, position, resume, {
      round,
      interviewer,
      questions: lines(questionsText),
      notes,
      scores,
    }))
    notify(ok ? '面试评价提示词已复制，粘贴到左侧对话即可' : '复制失败')
  }

  const history = state.interviews.filter(item => item.candidateId === candidate?.id)

  if (candidates.length === 0) {
    return (
      <section className="lbr-section">
        <SectionHeader title="面试" description="一面/二面问题、实时记录和六维评价" />
        <Empty text="还没有候选人。先从简历库创建候选人，再安排面试。" />
        <div className="lbr-inline lbr-mt">
          <button type="button" className="lbr-btn lbr-btn-primary" onClick={() => onNavigate('resumes')}>去简历库</button>
          <button type="button" className="lbr-btn" onClick={() => onNavigate('candidates')}>去候选人</button>
        </div>
      </section>
    )
  }

  return (
    <section className="lbr-section">
      <SectionHeader
        title="面试"
        description="面试前列问题，面试中记录，面试后按画像打分并给出结论"
        actions={(
          <>
            <select className="lbr-select" style={{ maxWidth: 200 }} value={candidate?.id ?? ''} onChange={event => setCandidateId(event.target.value)}>
              {candidates.map(item => <option key={item.id} value={item.id}>{item.name} · {STAGE_LABELS[item.stage]}</option>)}
            </select>
            <select className="lbr-select" style={{ maxWidth: 100 }} value={String(round)} onChange={event => setRound(event.target.value === '2' ? 2 : 1)}>
              <option value="1">一面</option>
              <option value="2">二面</option>
            </select>
          </>
        )}
      />

      {candidate ? (
        <>
          <div className="lbr-card is-filled">
            <div className="lbr-inline" style={{ justifyContent: 'space-between' }}>
              <div>
                <strong>{candidate.name}</strong>
                <span className="lbr-dim"> · {position?.title ?? '未指定岗位'} · {STAGE_LABELS[candidate.stage]}</span>
                <div className="lbr-small lbr-dim">
                  {resume ? `简历匹配 ${resume.matchScore || '—'} · ${resume.displayName}` : '未关联简历'}
                </div>
              </div>
              <Tag tone="info">{round === 1 ? '一面' : '二面'}</Tag>
            </div>
          </div>

          <div className="lbr-grid-2 lbr-mt">
            <label className="lbr-field">
              <span className="lbr-field-label">面试时间</span>
              <input className="lbr-input" type="datetime-local" value={scheduledAt} onChange={event => setScheduledAt(event.target.value)} />
            </label>
            <label className="lbr-field">
              <span className="lbr-field-label">面试官</span>
              <input className="lbr-input" value={interviewer} onChange={event => setInterviewer(event.target.value)} placeholder="姓名 / 部门" />
            </label>
          </div>

          <div className="lbr-card lbr-mt">
            <h3>面试问题</h3>
            <textarea className="lbr-textarea" value={questionsText} onChange={event => setQuestionsText(event.target.value)} placeholder="每行一个问题" />
            <div className="lbr-inline lbr-mt">
              <button type="button" className="lbr-btn lbr-btn-small" onClick={regenerateQuestions}>按画像缺口重新生成</button>
              <span className="lbr-small lbr-dim">可直接编辑；面试时逐条问</span>
            </div>
          </div>

          <div className="lbr-card lbr-mt">
            <h3>面试记录</h3>
            <textarea className="lbr-textarea" style={{ minHeight: 140 }} value={notes} onChange={event => setNotes(event.target.value)} placeholder="候选人回答、关键案例、风险点…" />
            <div className="lbr-inline lbr-mt">
              <button type="button" className="lbr-btn lbr-btn-small" onClick={insertTimestamp}>插入时间戳</button>
              <span className="lbr-small lbr-dim">实时记录建议按时间戳分段，方便回看</span>
            </div>
          </div>

          <div className="lbr-card lbr-mt">
            <h3>六维评价</h3>
            <div className="lbr-inline">
              {DIMENSION_KEYS.map(key => (
                <label key={key} className="lbr-inline lbr-small">
                  <span>{DIMENSION_LABELS[key]}</span>
                  <input
                    className="lbr-input"
                    type="number"
                    min={0}
                    max={5}
                    value={scores[key]}
                    onChange={event => setScores(current => ({ ...current, [key]: Math.max(0, Math.min(5, Number(event.target.value) || 0)) }))}
                  />
                </label>
              ))}
            </div>
            <label className="lbr-field lbr-mt">
              <span className="lbr-field-label">面试总结</span>
              <textarea className="lbr-textarea" value={summary} onChange={event => setSummary(event.target.value)} placeholder="亮点、风险、结论依据…" />
            </label>
            <label className="lbr-field">
              <span className="lbr-field-label">结论</span>
              <select className="lbr-select" style={{ maxWidth: 180 }} value={recommendation} onChange={event => setRecommendation(event.target.value as Interview['recommendation'])}>
                <option value="">未结论</option>
                <option value="pass">通过</option>
                <option value="hold">待定</option>
                <option value="reject">不通过</option>
              </select>
            </label>
            <div className="lbr-inline">
              <button type="button" className="lbr-btn lbr-btn-primary" disabled={saving} onClick={() => { void handleSave() }}>{saving ? '保存中…' : '保存面试记录'}</button>
              <button type="button" className="lbr-btn" onClick={() => { void handleCopyPrompt() }}>复制 AI 评价提示词</button>
            </div>
          </div>

          <div className="lbr-card lbr-mt">
            <h3>历史面试（{history.length}）</h3>
            {history.length === 0 ? <div className="lbr-dim">暂无记录</div> : (
              <ul className="lbr-list">
                {history.map(item => (
                  <li key={item.id} className="lbr-list-item">
                    <div className="lbr-list-item-main">
                      <div>
                        <div>
                          {item.round === 1 ? '一面' : '二面'} · {item.recommendation === 'pass' ? '通过' : item.recommendation === 'reject' ? '不通过' : item.recommendation === 'hold' ? '待定' : '未结论'}
                        </div>
                        <div className="lbr-small lbr-dim">{formatDateTime(item.scheduledAt)} · {item.interviewer || '未填面试官'}</div>
                        {item.summary ? <div className="lbr-small">{item.summary}</div> : null}
                      </div>
                      <button type="button" className="lbr-btn lbr-btn-small lbr-btn-danger" onClick={() => {
                        void deleteInterview(item.id).then(result => applyResult(result, { onState, notify }, '已删除面试记录'))
                      }}>删除</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : null}
    </section>
  )
}