import { useEffect, useRef, useState } from 'react'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Field, SectionHeader, Tag, formatDate, todayText } from '../components.tsx'
import {
  downloadTemplate,
  exportData,
  importData,
  saveProject,
  saveSettings,
  sendDigest,
  testFeishu,
} from '../api.ts'

export function Settings({ state, onState, notify }: ModuleProps) {
  const [name, setName] = useState(state.project.name)
  const [code, setCode] = useState(state.project.code)
  const [manager, setManager] = useState(state.project.manager)
  const [address, setAddress] = useState(state.project.address)
  const [startDate, setStartDate] = useState(state.project.startDate)
  const [endDate, setEndDate] = useState(state.project.endDate)
  const [notes, setNotes] = useState(state.project.notes)
  const [enabled, setEnabled] = useState(state.settings.feishu.enabled)
  const [webhook, setWebhook] = useState('')
  const [reminderTime, setReminderTime] = useState(state.settings.feishu.reminderTime)
  const [lookaheadDays, setLookaheadDays] = useState(state.settings.lookaheadDays)
  const [deviationThreshold, setDeviationThreshold] = useState(state.settings.deviationThreshold)
  const [saving, setSaving] = useState('')
  const [busy, setBusy] = useState('')
  const importRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setName(state.project.name)
    setCode(state.project.code)
    setManager(state.project.manager)
    setAddress(state.project.address)
    setStartDate(state.project.startDate)
    setEndDate(state.project.endDate)
    setNotes(state.project.notes)
  }, [state.project])

  useEffect(() => {
    setEnabled(state.settings.feishu.enabled)
    setReminderTime(state.settings.feishu.reminderTime)
    setLookaheadDays(state.settings.lookaheadDays)
    setDeviationThreshold(state.settings.deviationThreshold)
  }, [state.settings])

  async function handleSaveProject(): Promise<void> {
    setSaving('project')
    try {
      const result = await saveProject({ name, code, manager, address, startDate, endDate, notes })
      applyResult(result, { onState, notify }, '项目信息已保存')
    } finally {
      setSaving('')
    }
  }

  async function handleSaveSettings(): Promise<void> {
    setSaving('settings')
    try {
      const payload: Record<string, unknown> = {
        feishu: {
          enabled,
          reminderTime,
          ...(webhook.trim() ? { webhook: webhook.trim() } : {}),
        },
        lookaheadDays,
        deviationThreshold,
      }
      const result = await saveSettings(payload)
      if (applyResult(result, { onState, notify }, '提醒设置已保存')) setWebhook('')
    } finally {
      setSaving('')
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
        notify(`日报已发送：待办 ${result.digest.total} 项（高 ${result.digest.high} / 中 ${result.digest.medium}）`)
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
      link.download = `lanbao-production-${todayText()}.json`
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

  return (
    <section className="lbp-section">
      <SectionHeader
        title="设置"
        description="项目信息、提醒阈值、飞书日报和数据备份"
        actions={(
          <>
            <button type="button" className="lbp-btn" onClick={() => { void downloadTemplate() }}>下载进度计划模板</button>
            <button type="button" className="lbp-btn lbp-btn-primary" disabled={saving === 'settings'} onClick={() => { void handleSaveSettings() }}>
              {saving === 'settings' ? '保存中…' : '保存提醒设置'}
            </button>
          </>
        )}
      />

      {state.warning ? <div className="lbp-warning">{state.warning}</div> : null}

      <div className="lbp-card">
        <h3>项目信息</h3>
        <div className="lbp-grid-2">
          <Field label="项目名称">
            <input className="lbp-input" value={name} onChange={event => setName(event.target.value)} />
          </Field>
          <Field label="项目编号">
            <input className="lbp-input" value={code} onChange={event => setCode(event.target.value)} />
          </Field>
          <Field label="生产经理">
            <input className="lbp-input" value={manager} onChange={event => setManager(event.target.value)} />
          </Field>
          <Field label="项目地址">
            <input className="lbp-input" value={address} onChange={event => setAddress(event.target.value)} />
          </Field>
          <Field label="计划开工">
            <input className="lbp-input" type="date" value={startDate} onChange={event => setStartDate(event.target.value)} />
          </Field>
          <Field label="计划竣工">
            <input className="lbp-input" type="date" value={endDate} onChange={event => setEndDate(event.target.value)} />
          </Field>
        </div>
        <Field label="备注">
          <textarea className="lbp-textarea" value={notes} onChange={event => setNotes(event.target.value)} />
        </Field>
        <button type="button" className="lbp-btn lbp-btn-primary" disabled={saving === 'project'} onClick={() => { void handleSaveProject() }}>
          {saving === 'project' ? '保存中…' : '保存项目信息'}
        </button>
      </div>

      <div className="lbp-card">
        <h3>预警阈值</h3>
        <div className="lbp-grid-2">
          <Field label="提前查看天数" hint="工序即将开始、人材机临期、整改临期等提醒范围">
            <input className="lbp-input" type="number" min={1} max={60} value={lookaheadDays} onChange={event => setLookaheadDays(Math.max(1, Math.min(60, Number(event.target.value) || 7)))} />
          </Field>
          <Field label="进度偏差阈值（%）" hint="实际进度落后计划超过该值触发偏差预警">
            <input className="lbp-input" type="number" min={1} max={60} value={deviationThreshold} onChange={event => setDeviationThreshold(Math.max(1, Math.min(60, Number(event.target.value) || 10)))} />
          </Field>
        </div>
      </div>

      <div className="lbp-card">
        <h3>飞书日报</h3>
        <label className="lbp-inline lbp-small" style={{ marginBottom: 10 }}>
          <input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} />
          <span>启用每日生产日报推送</span>
        </label>
        <Field label="Webhook 地址" hint={`当前：${state.settings.feishu.webhook || '未配置'}。留空表示不修改；只保存在本机。`}>
          <input
            className="lbp-input"
            value={webhook}
            onChange={event => setWebhook(event.target.value)}
            placeholder={state.settings.feishu.webhook || 'https://open.feishu.cn/open-apis/bot/v2/hook/...'}
          />
        </Field>
        <Field label="每日推送时间" >
          <input className="lbp-input" style={{ maxWidth: 160 }} type="time" value={reminderTime} onChange={event => setReminderTime(event.target.value)} />
        </Field>
        <div className="lbp-inline">
          <button type="button" className="lbp-btn" disabled={busy !== ''} onClick={() => { void handleTest() }}>{busy === 'test' ? '发送中…' : '发送测试消息'}</button>
          <button type="button" className="lbp-btn" disabled={busy !== ''} onClick={() => { void handleDigest() }}>{busy === 'digest' ? '发送中…' : '发送今日日报'}</button>
          <span className="lbp-small lbp-dim">最近发送：{state.settings.feishu.lastSentDate || '—'}</span>
          {state.settings.feishu.lastError ? <Tag tone="bad">{state.settings.feishu.lastError}</Tag> : null}
        </div>
      </div>

      <div className="lbp-card">
        <h3>数据</h3>
        <Field label="本地数据目录">
          <code className="lbp-mono">{state.dataDir}</code>
        </Field>
        <div className="lbp-inline">
          <button type="button" className="lbp-btn" onClick={() => { void handleExport() }}>导出 JSON</button>
          <button type="button" className="lbp-btn" onClick={() => importRef.current?.click()}>导入 JSON</button>
          <span className="lbp-small lbp-dim">
            {state.tasks.length} 工序 / {state.issues.length} 整改 / {state.resources.length} 人材机 / {state.subcontractors.length} 分包 / {state.changes.length} 签证变更
          </span>
        </div>
        <input
          ref={importRef}
          className="lbp-file-input"
          type="file"
          accept=".json,application/json"
          onChange={(event) => {
            void handleImport(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        <div className="lbp-small lbp-dim" style={{ marginTop: 8 }}>
          总进度计划原始文件不保存，只保存解析后的工序；如需保留原始 Excel，请自行归档。最近导入：
          {state.scheduleMeta.importedAt ? `${state.scheduleMeta.fileName}（${formatDate(state.scheduleMeta.importedAt)}）` : '未导入'}
        </div>
      </div>
    </section>
  )
}