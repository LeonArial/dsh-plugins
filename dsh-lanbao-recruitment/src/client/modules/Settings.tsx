import { useEffect, useRef, useState } from 'react'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { SectionHeader, Tag, todayText } from '../components.tsx'
import { exportData, importData, reanalyzeResumes, saveSettings, sendDigest, testFeishu } from '../api.ts'
import { formatResumeName } from '../../match.ts'

export function Settings({ state, onState, notify }: ModuleProps) {
  const [enabled, setEnabled] = useState(state.settings.feishu.enabled)
  const [webhook, setWebhook] = useState('')
  const [reminderTime, setReminderTime] = useState(state.settings.feishu.reminderTime)
  const [naming, setNaming] = useState(state.settings.resumeNaming)
  const [threshold, setThreshold] = useState(state.settings.autoCategoryThreshold)
  const [saving, setSaving] = useState(false)
  const [busy, setBusy] = useState('')
  const importRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setEnabled(state.settings.feishu.enabled)
    setReminderTime(state.settings.feishu.reminderTime)
    setNaming(state.settings.resumeNaming)
    setThreshold(state.settings.autoCategoryThreshold)
  }, [
    state.settings.feishu.enabled,
    state.settings.feishu.reminderTime,
    state.settings.resumeNaming,
    state.settings.autoCategoryThreshold,
  ])

  const preview = formatResumeName(naming || '{position}-{name}-{date}', {
    position: 'Java开发',
    name: '张三',
    date: todayText(),
    source: '内推',
    index: 1,
  })

  async function handleSave(): Promise<void> {
    setSaving(true)
    try {
      const payload: Record<string, unknown> = {
        feishu: {
          enabled,
          reminderTime,
          ...(webhook.trim() ? { webhook: webhook.trim() } : {}),
        },
        resumeNaming: naming.trim() || '{position}-{name}-{date}',
        autoCategoryThreshold: Math.max(0, Math.min(95, Math.round(threshold))),
      }
      const result = await saveSettings(payload)
      if (applyResult(result, { onState, notify }, '设置已保存')) setWebhook('')
    } finally {
      setSaving(false)
    }
  }

  async function handleTest(): Promise<void> {
    setBusy('test')
    try {
      const result = await testFeishu()
      notify(result.ok ? '测试消息已发送，请查看飞书' : result.error ?? '发送失败')
    } finally {
      setBusy('')
    }
  }

  async function handleDigest(): Promise<void> {
    setBusy('digest')
    try {
      const result = await sendDigest()
      if (result.ok && result.digest) {
        notify(`今日摘要已发送：待跟进 ${result.digest.dueCount}，面试 ${result.digest.interviewCount}`)
        if (result.state) onState(result.state)
      } else {
        notify(result.error ?? '发送失败')
      }
    } finally {
      setBusy('')
    }
  }

  async function handleExport(): Promise<void> {
    try {
      const content = await exportData()
      const blob = new Blob([content], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `lanbao-recruitment-${todayText()}.json`
      link.click()
      URL.revokeObjectURL(url)
      notify('数据已导出')
    } catch {
      notify('导出失败')
    }
  }

  async function handleImport(file: File | undefined): Promise<void> {
    if (!file) return
    try {
      const parsed: unknown = JSON.parse(await file.text())
      const result = await importData(parsed)
      applyResult(result, { onState, notify }, '数据已导入')
    } catch {
      notify('导入失败：文件不是合法 JSON')
    }
  }

  async function handleReanalyze(): Promise<void> {
    const result = await reanalyzeResumes(null)
    applyResult(result, { onState, notify }, '已全部重新匹配')
  }

  return (
    <section className="lbr-section">
      <SectionHeader
        title="设置"
        description="飞书提醒、简历命名和数据备份"
        actions={<button type="button" className="lbr-btn lbr-btn-primary" disabled={saving} onClick={() => { void handleSave() }}>{saving ? '保存中…' : '保存设置'}</button>}
      />

      {state.warning ? <div className="lbr-warning">{state.warning}</div> : null}

      <div className="lbr-card">
        <h3>飞书提醒</h3>
        <label className="lbr-inline lbr-small" style={{ marginBottom: 10 }}>
          <input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} />
          <span>启用每日跟进提醒</span>
        </label>
        <label className="lbr-field">
          <span className="lbr-field-label">Webhook 地址</span>
          <input
            className="lbr-input"
            value={webhook}
            onChange={event => setWebhook(event.target.value)}
            placeholder={state.settings.feishu.webhook || 'https://open.feishu.cn/open-apis/bot/v2/hook/...'}
          />
          <span className="lbr-field-hint">
            当前：{state.settings.feishu.webhook || '未配置'}。留空表示不修改；只保存在本机。
          </span>
        </label>
        <label className="lbr-field" style={{ maxWidth: 180 }}>
          <span className="lbr-field-label">每日提醒时间</span>
          <input className="lbr-input" type="time" value={reminderTime} onChange={event => setReminderTime(event.target.value)} />
        </label>
        <div className="lbr-inline">
          <button type="button" className="lbr-btn" disabled={busy !== ''} onClick={() => { void handleTest() }}>{busy === 'test' ? '发送中…' : '发送测试消息'}</button>
          <button type="button" className="lbr-btn" disabled={busy !== ''} onClick={() => { void handleDigest() }}>{busy === 'digest' ? '发送中…' : '发送今日摘要'}</button>
          <span className="lbr-small lbr-dim">
            最近发送：{state.settings.feishu.lastSentDate || '—'}
          </span>
          {state.settings.feishu.lastError ? <Tag tone="bad">{state.settings.feishu.lastError}</Tag> : null}
        </div>
      </div>

      <div className="lbr-card">
        <h3>简历命名</h3>
        <label className="lbr-field">
          <span className="lbr-field-label">命名模板</span>
          <input className="lbr-input" value={naming} onChange={event => setNaming(event.target.value)} />
          <span className="lbr-field-hint">可用变量：{'{position}'} {'{name}'} {'{date}'} {'{source}'} {'{index}'}；预览：{preview}</span>
        </label>
        <label className="lbr-field" style={{ maxWidth: 220 }}>
          <span className="lbr-field-label">自动归类最低分</span>
          <input className="lbr-input" type="number" min={0} max={95} value={threshold} onChange={event => setThreshold(Number(event.target.value) || 0)} />
          <span className="lbr-field-hint">低于该分数归入「未分类」，默认 40</span>
        </label>
      </div>

      <div className="lbr-card">
        <h3>数据</h3>
        <div className="lbr-field">
          <span className="lbr-field-label">本地数据目录</span>
          <code className="lbr-mono">{state.dataDir}</code>
          <span className="lbr-field-hint">简历原件与文本都在这个目录下；换机时用导出/导入迁移。</span>
        </div>
        <div className="lbr-inline">
          <button type="button" className="lbr-btn" onClick={() => { void handleExport() }}>导出 JSON</button>
          <button type="button" className="lbr-btn" onClick={() => importRef.current?.click()}>导入 JSON</button>
          <button type="button" className="lbr-btn" onClick={() => { void handleReanalyze() }}>全部重新匹配</button>
          <span className="lbr-small lbr-dim">共 {state.positions.length} 岗位 / {state.resumes.length} 简历 / {state.candidates.length} 候选人</span>
        </div>
        <input
          ref={importRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={(event) => {
            void handleImport(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </div>

      <div className="lbr-card">
        <h3>AI 协作</h3>
        <p className="lbr-small lbr-dim">
          简历匹配、面试评价、沟通总结的「复制 AI 提示词」会把岗位画像、简历文本和记录拼成结构化提示词；
          粘贴到左侧对话即可让蓝宝分析，再把结论粘回台账。首版不直接调用模型网关。
        </p>
      </div>
    </section>
  )
}