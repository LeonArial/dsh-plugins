import { useEffect, useRef, useState } from 'react'
import { DIMENSION_KEYS, DIMENSION_LABELS } from '../../types.ts'
import type { ClientState, Resume } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import {
  ConfidenceTag,
  Drawer,
  Empty,
  ScoreBar,
  SectionHeader,
  Tag,
  formatDate,
  todayText,
} from '../components.tsx'
import {
  deleteResume,
  fetchResumeText,
  importResume,
  reanalyzeResumes,
  saveCandidate,
  updateResume,
} from '../api.ts'
import { buildResumeMatchPrompt, copyText } from '../prompt.ts'

function splitTags(text: string): string[] {
  return text.split(/[，,、\s]+/).map(item => item.trim()).filter(Boolean)
}

export function Resumes({ state, onState, notify, onNavigate }: ModuleProps) {
  const [query, setQuery] = useState('')
  const [positionFilter, setPositionFilter] = useState('all')
  const [importing, setImporting] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [detailText, setDetailText] = useState('')
  const [detailLoading, setDetailLoading] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [draftPosition, setDraftPosition] = useState('')
  const [draftTags, setDraftTags] = useState('')
  const [saving, setSaving] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const detail = detailId ? state.resumes.find(resume => resume.id === detailId) ?? null : null

  useEffect(() => {
    if (!detail) return
    setDraftName(detail.displayName)
    setDraftPosition(detail.positionId ?? '')
    setDraftTags(detail.tags.join('，'))
    setDetailText('')
    setDetailLoading(true)
    let alive = true
    void fetchResumeText(detail.id).then((result) => {
      if (!alive) return
      setDetailLoading(false)
      setDetailText(result.text ?? result.error ?? '')
    })
    return () => { alive = false }
  }, [detailId])

  async function handleFiles(files: FileList | File[]): Promise<void> {
    const list = Array.from(files)
    if (list.length === 0) return
    setImporting(true)
    let latest: ClientState | undefined
    try {
      for (const file of list) {
        const result = await importResume(file)
        if (result.state) latest = result.state
        if (result.ok) {
          const warning = result.resume?.warning
          notify(warning
            ? `已导入 ${result.resume?.displayName ?? file.name}：${warning}`
            : `已导入 ${result.resume?.displayName ?? file.name}`)
        } else {
          notify(`${file.name}：${result.error ?? '导入失败'}`)
        }
      }
    } finally {
      setImporting(false)
      if (latest) onState(latest)
    }
  }

  async function handleSaveDetail(): Promise<void> {
    if (!detail) return
    setSaving(true)
    try {
      const result = await updateResume({
        id: detail.id,
        displayName: draftName.trim() || detail.displayName,
        positionId: draftPosition,
        tags: splitTags(draftTags),
      })
      applyResult(result, { onState, notify }, '简历信息已保存')
    } finally {
      setSaving(false)
    }
  }

  async function handleCreateCandidate(): Promise<void> {
    if (!detail) return
    const result = await saveCandidate({
      name: detail.candidateName || detail.displayName,
      phone: detail.phone,
      email: detail.email,
      positionId: detail.positionId ?? '',
      resumeId: detail.id,
      source: '简历导入',
      stage: 'screening',
      nextFollowUpAt: todayText(),
      notes: `来自简历：${detail.displayName}`,
    })
    if (applyResult(result, { onState, notify }, '候选人已创建')) {
      setDetailId(null)
      onNavigate('candidates')
    }
  }

  async function handleCopyPrompt(): Promise<void> {
    if (!detail) return
    const position = state.positions.find(item => item.id === detail.positionId) ?? null
    let text = detailText
    if (!text) {
      const result = await fetchResumeText(detail.id)
      text = result.text ?? ''
    }
    if (!text) {
      notify('简历文本为空，无法生成提示词')
      return
    }
    const ok = await copyText(buildResumeMatchPrompt(position, detail, text))
    notify(ok ? 'AI 匹配提示词已复制，粘贴到左侧对话即可' : '复制失败')
  }

  async function handleReanalyze(): Promise<void> {
    if (!detail) return
    const result = await reanalyzeResumes(detail.id)
    applyResult(result, { onState, notify }, '已重新匹配')
  }

  async function handleDelete(resume: Resume): Promise<void> {
    if (!window.confirm(`删除简历「${resume.displayName}」？\n\n关联候选人会保留，但简历引用会置空。`)) return
    const result = await deleteResume(resume.id)
    if (applyResult(result, { onState, notify }, '简历已删除')) setDetailId(null)
  }

  const filtered = state.resumes.filter((resume) => {
    if (positionFilter !== 'all') {
      if (positionFilter === 'none') {
        if (resume.positionId) return false
      } else if (resume.positionId !== positionFilter) {
        return false
      }
    }
    const keyword = query.trim().toLowerCase()
    if (!keyword) return true
    return [resume.displayName, resume.candidateName, resume.fileName, resume.autoCategory, resume.tags.join(' ')]
      .some(value => value.toLowerCase().includes(keyword))
  })

  return (
    <section className="lbr-section">
      <SectionHeader
        title="简历库"
        description="拖拽导入，自动归类、自动命名，并给出岗位匹配度"
        actions={(
          <>
            <button type="button" className="lbr-btn" onClick={() => { void reanalyzeResumes(null).then(result => applyResult(result, { onState, notify }, '已全部重新匹配')) }}>全部重新匹配</button>
            <button type="button" className="lbr-btn lbr-btn-primary" disabled={importing} onClick={() => fileRef.current?.click()}>
              {importing ? '导入中…' : '导入简历'}
            </button>
          </>
        )}
      />

      <div
        className={`lbr-dropzone${dragActive ? ' is-active' : ''}`}
        onClick={() => fileRef.current?.click()}
        onDragOver={(event) => { event.preventDefault(); setDragActive(true) }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragActive(false)
          void handleFiles(event.dataTransfer.files)
        }}
      >
        <strong>{importing ? '正在解析简历…' : '把简历拖到这里，或点击选择文件'}</strong>
        <span className="lbr-small">支持 PDF / Word(.docx) / txt / md；扫描件 PDF 需要粘贴文本</span>
      </div>
      <input
        ref={fileRef}
        type="file"
        multiple
        accept=".pdf,.docx,.txt,.md,.text"
        style={{ display: 'none' }}
        onChange={(event) => {
          if (event.target.files) void handleFiles(event.target.files)
          event.target.value = ''
        }}
      />

      <div className="lbr-inline lbr-mt">
        <input className="lbr-input" style={{ maxWidth: 260 }} value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索姓名 / 文件名 / 标签" />
        <select className="lbr-select" style={{ maxWidth: 200 }} value={positionFilter} onChange={event => setPositionFilter(event.target.value)}>
          <option value="all">全部岗位</option>
          <option value="none">未分类</option>
          {state.positions.map(position => <option key={position.id} value={position.id}>{position.title}</option>)}
        </select>
        <span className="lbr-small lbr-dim">共 {filtered.length} 份</span>
      </div>

      {filtered.length === 0 ? (
        <div className="lbr-empty lbr-mt">
          {state.resumes.length === 0 ? '还没有简历。导入后会自动匹配岗位、生成匹配度。' : '没有符合筛选条件的简历'}
        </div>
      ) : (
        <table className="lbr-table lbr-mt">
          <thead>
            <tr>
              <th>简历</th>
              <th>候选人</th>
              <th>岗位 / 归类</th>
              <th>匹配度</th>
              <th>导入时间</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map(resume => {
              const position = state.positions.find(item => item.id === resume.positionId)
              return (
                <tr key={resume.id}>
                  <td>
                    <button type="button" className="lbr-btn-link lbr-cell-main" onClick={() => setDetailId(resume.id)}>{resume.displayName}</button>
                    <div className="lbr-small lbr-dim">{resume.format.toUpperCase()} · {Math.max(1, Math.round(resume.size / 1024))} KB</div>
                  </td>
                  <td>
                    {resume.candidateName || '—'}
                    {resume.phone ? <div className="lbr-small lbr-dim">{resume.phone}</div> : null}
                  </td>
                  <td>
                    {position?.title ?? resume.autoCategory}
                    {resume.warning ? <div><Tag tone="warn">需补文本</Tag></div> : null}
                  </td>
                  <td><ScoreBar value={resume.matchScore} /></td>
                  <td className="lbr-small lbr-dim">{formatDate(resume.importedAt)}</td>
                  <td>
                    <div className="lbr-row-actions">
                      <button type="button" className="lbr-btn lbr-btn-small" onClick={() => setDetailId(resume.id)}>详情</button>
                      <button type="button" className="lbr-btn lbr-btn-small lbr-btn-danger" onClick={() => { void handleDelete(resume) }}>删除</button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      <Drawer open={detail !== null} title={detail?.displayName ?? '简历详情'} onClose={() => setDetailId(null)} width={620}>
        {detail ? (
          <div>
            {detail.warning ? <div className="lbr-warning">{detail.warning}</div> : null}

            <div className="lbr-grid-2">
              <label className="lbr-field">
                <span className="lbr-field-label">简历名称</span>
                <input className="lbr-input" value={draftName} onChange={event => setDraftName(event.target.value)} />
                <span className="lbr-field-hint">命名模板在「设置」里配置</span>
              </label>
              <label className="lbr-field">
                <span className="lbr-field-label">岗位</span>
                <select className="lbr-select" value={draftPosition} onChange={event => setDraftPosition(event.target.value)}>
                  <option value="">未分类</option>
                  {state.positions.map(position => <option key={position.id} value={position.id}>{position.title}</option>)}
                </select>
              </label>
            </div>

            <label className="lbr-field">
              <span className="lbr-field-label">标签</span>
              <input className="lbr-input" value={draftTags} onChange={event => setDraftTags(event.target.value)} placeholder="逗号或空格分隔" />
            </label>

            <div className="lbr-inline">
              <button type="button" className="lbr-btn lbr-btn-primary" disabled={saving} onClick={() => { void handleSaveDetail() }}>{saving ? '保存中…' : '保存信息'}</button>
              <button type="button" className="lbr-btn" onClick={() => { void handleReanalyze() }}>重新匹配</button>
              <button type="button" className="lbr-btn" onClick={() => { void handleCopyPrompt() }}>复制 AI 匹配提示词</button>
              <button type="button" className="lbr-btn" onClick={() => { void handleCreateCandidate() }}>创建候选人</button>
            </div>

            <div className="lbr-divider" />

            <h3>匹配度 {detail.matchScore || '—'}</h3>
            {detail.matchDetail ? (
              <div>
                {DIMENSION_KEYS.map((key) => {
                  const item = detail.matchDetail?.dimensions?.[key]
                  if (!item) return null
                  return (
                    <div key={key} className="lbr-list-item">
                      <div className="lbr-list-item-main">
                        <div>
                          <span>{DIMENSION_LABELS[key]}</span>
                          <div className="lbr-small lbr-dim">{item.reason}</div>
                        </div>
                        <div className="lbr-inline">
                          <ConfidenceTag confidence={item.confidence} />
                          <ScoreBar value={item.score} />
                        </div>
                      </div>
                    </div>
                  )
                })}
                <div className="lbr-inline lbr-mt">
                  {detail.matchDetail.matchedKeywords.slice(0, 12).map(keyword => <Tag key={keyword} tone="ok">{keyword}</Tag>)}
                  {detail.matchDetail.missingKeywords.slice(0, 12).map(keyword => <Tag key={keyword} tone="muted">缺：{keyword}</Tag>)}
                </div>
              </div>
            ) : <Empty text="未匹配到岗位，设置岗位后会自动评分" />}

            <div className="lbr-divider" />
            <h3>简历原文</h3>
            {detailLoading ? <div className="lbr-dim">加载中…</div> : <pre className="lbr-pre">{detailText || '（没有提取到文本）'}</pre>}

            <div className="lbr-inline lbr-mt">
              <button type="button" className="lbr-btn lbr-btn-danger" onClick={() => { void handleDelete(detail) }}>删除简历</button>
            </div>
          </div>
        ) : null}
      </Drawer>
    </section>
  )
}