import { useEffect, useRef, useState } from 'react'
import { STAGE_LABELS } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Empty, SectionHeader, Tag, formatDateTime, todayText } from '../components.tsx'
import { deleteCommunication, saveCommunication } from '../api.ts'
import { recommendQuestions } from '../../match.ts'
import { buildCommunicationPrompt, copyText } from '../prompt.ts'

interface RecognitionResultLike {
  readonly length: number
  readonly [index: number]: { readonly 0: { readonly transcript: string } }
}

interface RecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  onresult: ((event: { results: RecognitionResultLike }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
}

type RecognitionCtor = new () => RecognitionLike

function getRecognitionCtor(): RecognitionCtor | null {
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionCtor
    webkitSpeechRecognition?: RecognitionCtor
  }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null
}

function formatElapsed(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = seconds % 60
  const mm = minutes < 10 ? `0${minutes}` : String(minutes)
  const ss = rest < 10 ? `0${rest}` : String(rest)
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`
}

export function Communications({ state, onState, notify, onNavigate, initialCandidateId }: ModuleProps) {
  const candidates = state.candidates.filter(candidate => candidate.status !== 'archived')
  const [candidateId, setCandidateId] = useState(initialCandidateId ?? candidates[0]?.id ?? '')
  const [questions, setQuestions] = useState<string[]>([])
  const [asked, setAsked] = useState<boolean[]>([])
  const [customQuestion, setCustomQuestion] = useState('')
  const [notes, setNotes] = useState('')
  const [outcome, setOutcome] = useState('')
  const [nextAction, setNextAction] = useState('')
  const [nextFollowUpAt, setNextFollowUpAt] = useState(todayText())
  const [elapsed, setElapsed] = useState(0)
  const [running, setRunning] = useState(false)
  const [listening, setListening] = useState(false)
  const [saving, setSaving] = useState(false)
  const recognitionRef = useRef<RecognitionLike | null>(null)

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
    const recommended = recommendQuestions(position, resume?.matchDetail ?? null, 1)
    setQuestions(recommended)
    setAsked(recommended.map(() => false))
    setNotes('')
    setOutcome('')
    setNextAction('')
    setNextFollowUpAt(todayText())
    setElapsed(0)
    setRunning(false)
  }, [candidate?.id, position?.id])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setElapsed(value => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [running])

  useEffect(() => () => {
    recognitionRef.current?.stop()
    recognitionRef.current = null
  }, [])

  function toggleQuestion(index: number): void {
    setAsked(current => current.map((value, at) => (at === index ? !value : value)))
  }

  function addQuestion(): void {
    const text = customQuestion.trim()
    if (!text) return
    setQuestions(current => [...current, text])
    setAsked(current => [...current, false])
    setCustomQuestion('')
  }

  function regenerate(): void {
    const recommended = recommendQuestions(position, resume?.matchDetail ?? null, 1)
    setQuestions(recommended)
    setAsked(recommended.map(() => false))
  }

  function toggleDictation(): void {
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }
    const Ctor = getRecognitionCtor()
    if (!Ctor) {
      notify('当前浏览器不支持语音听写，请直接输入')
      return
    }
    try {
      const recognition = new Ctor()
      recognition.lang = 'zh-CN'
      recognition.continuous = true
      recognition.interimResults = false
      recognition.onresult = (event) => {
        let text = ''
        for (let index = 0; index < event.results.length; index += 1) {
          text += event.results[index][0].transcript
        }
        setNotes(current => `${current}${text}`)
      }
      recognition.onend = () => setListening(false)
      recognition.onerror = () => setListening(false)
      recognitionRef.current = recognition
      recognition.start()
      setListening(true)
    } catch {
      notify('语音听写启动失败，请直接输入')
    }
  }

  async function handleSave(): Promise<void> {
    if (!candidate) {
      notify('先选择候选人')
      return
    }
    setSaving(true)
    try {
      const result = await saveCommunication({
        candidateId: candidate.id,
        channel: 'phone',
        startedAt: new Date(Date.now() - elapsed * 1000).toISOString(),
        durationSec: elapsed,
        questions: questions.filter((_question, index) => asked[index]),
        notes,
        outcome,
        nextAction,
        nextFollowUpAt,
      })
      if (applyResult(result, { onState, notify }, '沟通记录已保存')) {
        setNotes('')
        setOutcome('')
        setNextAction('')
        setElapsed(0)
        setRunning(false)
        setAsked(questions.map(() => false))
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleCopyPrompt(): Promise<void> {
    if (!candidate) return
    const ok = await copyText(buildCommunicationPrompt(candidate, position, resume, {
      channel: 'phone',
      questions: questions.filter((_question, index) => asked[index]),
      notes,
    }))
    notify(ok ? '沟通总结提示词已复制，粘贴到左侧对话即可' : '复制失败')
  }

  const history = state.communications.filter(item => item.candidateId === candidate?.id)

  if (candidates.length === 0) {
    return (
      <section className="lbr-section">
        <SectionHeader title="电话沟通" description="外放通话时按画像缺口推荐问题，沟通完记录进台账" />
        <Empty text="还没有候选人。先从简历库创建候选人，再记录沟通。" />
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
        title="电话沟通"
        description="选候选人 → 计时 → 按推荐问题沟通 → 记录台账"
        actions={(
          <select className="lbr-select" style={{ maxWidth: 220 }} value={candidate?.id ?? ''} onChange={event => setCandidateId(event.target.value)}>
            {candidates.map(item => <option key={item.id} value={item.id}>{item.name} · {STAGE_LABELS[item.stage]}</option>)}
          </select>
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
                  {candidate.phone || '无手机号'}
                  {resume ? ` · 简历匹配 ${resume.matchScore || '—'}` : ' · 未关联简历'}
                </div>
              </div>
              <Tag tone="info">电话沟通</Tag>
            </div>
          </div>

          <div className="lbr-cols lbr-mt">
            <div className="lbr-card">
              <h3>通话计时</h3>
              <div className="lbr-timer">{formatElapsed(elapsed)}</div>
              <div className="lbr-inline lbr-mt">
                <button type="button" className="lbr-btn lbr-btn-primary" onClick={() => setRunning(value => !value)}>
                  {running ? '暂停' : elapsed > 0 ? '继续' : '开始'}
                </button>
                <button type="button" className="lbr-btn" onClick={() => { setRunning(false); setElapsed(0) }}>重置</button>
                <span className="lbr-small lbr-dim">外放通话时打开，仅计时，不录音</span>
              </div>
            </div>

            <div className="lbr-card">
              <h3>推荐问题</h3>
              <div className="lbr-chips">
                {questions.map((question, index) => (
                  <label key={`${question}-${index}`} className={`lbr-chip${asked[index] ? ' is-asked' : ''}`}>
                    <input type="checkbox" checked={asked[index] === true} onChange={() => toggleQuestion(index)} />
                    <span>{question}</span>
                  </label>
                ))}
              </div>
              <div className="lbr-inline lbr-mt">
                <input className="lbr-input" value={customQuestion} onChange={event => setCustomQuestion(event.target.value)} placeholder="补充一个问题" onKeyDown={(event) => { if (event.key === 'Enter') addQuestion() }} />
                <button type="button" className="lbr-btn lbr-btn-small" onClick={addQuestion}>添加</button>
                <button type="button" className="lbr-btn lbr-btn-small" onClick={regenerate}>重新推荐</button>
              </div>
            </div>
          </div>

          <div className="lbr-card lbr-mt">
            <h3>沟通记录</h3>
            <div className="lbr-grid-2">
              <label className="lbr-field">
                <span className="lbr-field-label">沟通要点</span>
                <textarea className="lbr-textarea" value={notes} onChange={event => setNotes(event.target.value)} placeholder="候选人意向、到岗时间、薪资期望、风险点…" />
              </label>
              <div>
                <label className="lbr-field">
                  <span className="lbr-field-label">结论</span>
                  <input className="lbr-input" value={outcome} onChange={event => setOutcome(event.target.value)} placeholder="例如：可安排一面" />
                </label>
                <label className="lbr-field">
                  <span className="lbr-field-label">下一步</span>
                  <input className="lbr-input" value={nextAction} onChange={event => setNextAction(event.target.value)} placeholder="例如：发面试邀请" />
                </label>
                <label className="lbr-field">
                  <span className="lbr-field-label">下次跟进</span>
                  <input className="lbr-input" type="date" value={nextFollowUpAt} onChange={event => setNextFollowUpAt(event.target.value)} />
                </label>
              </div>
            </div>
            <div className="lbr-inline">
              <button type="button" className="lbr-btn lbr-btn-primary" disabled={saving} onClick={() => { void handleSave() }}>{saving ? '保存中…' : '保存沟通记录'}</button>
              <button type="button" className="lbr-btn" onClick={() => { void handleCopyPrompt() }}>复制 AI 总结提示词</button>
              <button type="button" className="lbr-btn" onClick={toggleDictation}>{listening ? '停止听写' : '语音输入'}</button>
            </div>
          </div>

          <div className="lbr-card lbr-mt">
            <h3>历史沟通（{history.length}）</h3>
            {history.length === 0 ? <div className="lbr-dim">暂无记录</div> : (
              <ul className="lbr-list">
                {history.map(item => (
                  <li key={item.id} className="lbr-list-item">
                    <div className="lbr-list-item-main">
                      <div>
                        <div>{item.notes || item.outcome || '沟通记录'}</div>
                        <div className="lbr-small lbr-dim">
                          {formatDateTime(item.startedAt)} · {Math.round(item.durationSec / 60)} 分钟
                          {item.nextAction ? ` · 下一步：${item.nextAction}` : ''}
                        </div>
                      </div>
                      <button type="button" className="lbr-btn lbr-btn-small lbr-btn-danger" onClick={() => {
                        void deleteCommunication(item.id).then(result => applyResult(result, { onState, notify }, '已删除沟通记录'))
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