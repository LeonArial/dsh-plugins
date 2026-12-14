import { useRef, useState } from 'react'
import { DEFAULT_PROFILE, DIMENSION_KEYS, DIMENSION_LABELS } from '../../types.ts'
import type { DimensionKey, Position, PositionStatus } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Modal, SectionHeader, Tag, formatDate } from '../components.tsx'
import { deletePosition, parseFile, savePosition } from '../api.ts'
import { buildJdPrompt, copyText } from '../prompt.ts'

interface Draft {
  id?: string
  title: string
  department: string
  location: string
  headcount: number
  status: PositionStatus
  jdText: string
  keywordsText: string
  profile: Record<DimensionKey, number>
  firstQuestions: string
  secondQuestions: string
}

function emptyDraft(): Draft {
  return {
    title: '',
    department: '',
    location: '',
    headcount: 1,
    status: 'open',
    jdText: '',
    keywordsText: '',
    profile: { ...DEFAULT_PROFILE },
    firstQuestions: '',
    secondQuestions: '',
  }
}

function fromPosition(position: Position): Draft {
  return {
    id: position.id,
    title: position.title,
    department: position.department,
    location: position.location,
    headcount: position.headcount,
    status: position.status,
    jdText: position.jdText,
    keywordsText: position.keywords.join('，'),
    profile: { ...position.profile },
    firstQuestions: position.questionBank.first.join('\n'),
    secondQuestions: position.questionBank.second.join('\n'),
  }
}

function lines(text: string): string[] {
  return text.split('\n').map(item => item.trim()).filter(Boolean)
}

function splitKeywords(text: string): string[] {
  return text.split(/[，,、\n]/).map(item => item.trim()).filter(Boolean)
}

const STATUS_LABELS: Record<PositionStatus, string> = {
  open: '招聘中',
  paused: '暂停',
  closed: '已关闭',
}

const STATUS_TONES: Record<PositionStatus, 'ok' | 'warn' | 'muted'> = {
  open: 'ok',
  paused: 'warn',
  closed: 'muted',
}

export function Positions({ state, onState, notify }: ModuleProps) {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [jdBusy, setJdBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  function openNew(): void {
    setDraft(emptyDraft())
  }

  function openEdit(position: Position): void {
    setDraft(fromPosition(position))
  }

  async function handleSave(): Promise<void> {
    if (!draft) return
    if (!draft.title.trim()) {
      notify('岗位名称不能为空')
      return
    }
    setSaving(true)
    try {
      const position: Partial<Position> = {
        id: draft.id,
        title: draft.title.trim(),
        department: draft.department.trim(),
        location: draft.location.trim(),
        headcount: Math.max(1, Math.round(draft.headcount || 1)),
        status: draft.status,
        jdText: draft.jdText.trim(),
        keywords: splitKeywords(draft.keywordsText),
        profile: draft.profile,
        questionBank: {
          first: lines(draft.firstQuestions),
          second: lines(draft.secondQuestions),
        },
      }
      const result = await savePosition(position)
      if (applyResult(result, { onState, notify }, '岗位已保存')) setDraft(null)
    } finally {
      setSaving(false)
    }
  }

  async function handleJdFile(file: File | undefined): Promise<void> {
    if (!file || !draft) return
    setJdBusy(true)
    try {
      const result = await parseFile(file)
      if (!result.ok) {
        notify(result.error ?? 'JD 解析失败')
        return
      }
      setDraft({ ...draft, jdText: result.text ?? '' })
      if (result.warning) notify(result.warning)
      else notify(`已导入 ${file.name}`)
    } finally {
      setJdBusy(false)
    }
  }

  async function handleCopyJdPrompt(): Promise<void> {
    if (!draft?.jdText.trim()) {
      notify('先填写或导入 JD')
      return
    }
    const ok = await copyText(buildJdPrompt(draft.jdText))
    notify(ok ? 'JD 提示词已复制，去左侧对话让助手提取关键词和权重' : '复制失败')
  }

  async function handleDelete(position: Position): Promise<void> {
    if (!window.confirm(`删除岗位「${position.title}」？\n\n关联的简历和候选人会保留，但岗位字段会置空。`)) return
    const result = await deletePosition(position.id)
    applyResult(result, { onState, notify }, '岗位已删除')
  }

  return (
    <section className="lbr-section">
      <SectionHeader
        title="岗位与画像"
        description="维护招聘岗位、JD、六维画像权重和面试题库"
        actions={<button type="button" className="lbr-btn lbr-btn-primary" onClick={openNew}>新建岗位</button>}
      />

      {state.positions.length === 0 ? (
        <div className="lbr-empty">还没有岗位。先建一个岗位，填入 JD 和画像，再导入简历自动匹配。</div>
      ) : (
        <table className="lbr-table">
          <thead>
            <tr>
              <th>岗位</th>
              <th>部门</th>
              <th>招聘人数</th>
              <th>状态</th>
              <th>候选人</th>
              <th>简历</th>
              <th>更新时间</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {state.positions.map(position => {
              const candidates = state.candidates.filter(item => item.positionId === position.id).length
              const resumes = state.resumes.filter(item => item.positionId === position.id).length
              return (
                <tr key={position.id}>
                  <td>
                    <div className="lbr-cell-main">{position.title}</div>
                    {position.keywords.length > 0 ? (
                      <div className="lbr-inline lbr-small lbr-dim">
                        {position.keywords.slice(0, 6).map(keyword => <span key={keyword}>{keyword}</span>)}
                      </div>
                    ) : null}
                  </td>
                  <td>{position.department || '—'}</td>
                  <td>{position.headcount}</td>
                  <td><Tag tone={STATUS_TONES[position.status]}>{STATUS_LABELS[position.status]}</Tag></td>
                  <td>{candidates}</td>
                  <td>{resumes}</td>
                  <td className="lbr-dim lbr-small">{formatDate(position.updatedAt)}</td>
                  <td>
                    <div className="lbr-row-actions">
                      <button type="button" className="lbr-btn lbr-btn-small" onClick={() => openEdit(position)}>编辑</button>
                      <button type="button" className="lbr-btn lbr-btn-small lbr-btn-danger" onClick={() => { void handleDelete(position) }}>删除</button>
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
        title={draft?.id ? '编辑岗位' : '新建岗位'}
        width={640}
        onClose={() => setDraft(null)}
        footer={(
          <>
            <button type="button" className="lbr-btn" onClick={() => setDraft(null)}>取消</button>
            <button type="button" className="lbr-btn lbr-btn-primary" disabled={saving} onClick={() => { void handleSave() }}>
              {saving ? '保存中…' : '保存'}
            </button>
          </>
        )}
      >
        {draft ? (
          <div>
            <div className="lbr-grid-2">
              <label className="lbr-field">
                <span className="lbr-field-label">岗位名称 *</span>
                <input className="lbr-input" value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} placeholder="例如：Java 开发工程师" />
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">部门</span>
                <input className="lbr-input" value={draft.department} onChange={event => setDraft({ ...draft, department: event.target.value })} />
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">工作地点</span>
                <input className="lbr-input" value={draft.location} onChange={event => setDraft({ ...draft, location: event.target.value })} />
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">招聘人数</span>
                <input className="lbr-input" type="number" min={1} value={draft.headcount} onChange={event => setDraft({ ...draft, headcount: Number(event.target.value) })} />
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">状态</span>
                <select className="lbr-select" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as PositionStatus })}>
                  <option value="open">招聘中</option>
                  <option value="paused">暂停</option>
                  <option value="closed">已关闭</option>
                </select>
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">关键词</span>
                <input className="lbr-input" value={draft.keywordsText} onChange={event => setDraft({ ...draft, keywordsText: event.target.value })} placeholder="逗号分隔，如 Java，Spring，MySQL" />
              </label>
            </div>

            <div className="lbr-field">
              <span className="lbr-field-label">JD 正文</span>
              <textarea className="lbr-textarea" value={draft.jdText} onChange={event => setDraft({ ...draft, jdText: event.target.value })} placeholder="粘贴 JD，或从文件导入" />
              <div className="lbr-inline lbr-mt">
                <button type="button" className="lbr-btn lbr-btn-small" disabled={jdBusy} onClick={() => fileRef.current?.click()}>
                  {jdBusy ? '解析中…' : '导入 JD 文件'}
                </button>
                <button type="button" className="lbr-btn lbr-btn-small" onClick={() => { void handleCopyJdPrompt() }}>复制 JD 提取提示词</button>
                <span className="lbr-small lbr-dim">支持 txt / md / docx / pdf</span>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,.docx,.pdf"
                style={{ display: 'none' }}
                onChange={event => {
                  void handleJdFile(event.target.files?.[0])
                  event.target.value = ''
                }}
              />
            </div>

            <div className="lbr-field">
              <span className="lbr-field-label">人员画像权重（合计建议 100）</span>
              <div className="lbr-inline">
                {DIMENSION_KEYS.map(key => (
                  <label key={key} className="lbr-inline lbr-small">
                    <span>{DIMENSION_LABELS[key]}</span>
                    <input
                      className="lbr-input"
                      type="number"
                      min={0}
                      max={100}
                      value={draft.profile[key]}
                      onChange={event => setDraft({
                        ...draft,
                        profile: { ...draft.profile, [key]: Math.max(0, Math.min(100, Number(event.target.value) || 0)) },
                      })}
                    />
                  </label>
                ))}
              </div>
              <span className="lbr-field-hint">软性维度权重越高，简历匹配里的软性评分占比越大；软性评分只作参考，需面试确认。</span>
            </div>

            <div className="lbr-grid-2">
              <label className="lbr-field">
                <span className="lbr-field-label">一面题库（每行一题）</span>
                <textarea className="lbr-textarea" value={draft.firstQuestions} onChange={event => setDraft({ ...draft, firstQuestions: event.target.value })} />
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">二面题库（每行一题）</span>
                <textarea className="lbr-textarea" value={draft.secondQuestions} onChange={event => setDraft({ ...draft, secondQuestions: event.target.value })} />
              </label>
            </div>
          </div>
        ) : null}
      </Modal>
    </section>
  )
}