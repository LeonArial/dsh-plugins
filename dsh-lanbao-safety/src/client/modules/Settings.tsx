import { useEffect, useRef, useState } from 'react'
import { PROJECT_STATUS_LABELS } from '../../types.ts'
import type { Project, ProjectStatus } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Field, Modal, SectionHeader, Tag, formatDate, todayText } from '../components.tsx'
import { deleteProject, exportData, importData, saveProject, saveSettings } from '../api.ts'

interface Draft {
  id?: string
  name: string
  code: string
  manager: string
  location: string
  status: ProjectStatus
  startDate: string
  endDate: string
}

function emptyDraft(): Draft {
  return {
    name: '',
    code: '',
    manager: '',
    location: '',
    status: 'active',
    startDate: todayText(),
    endDate: '',
  }
}

function fromProject(project: Project): Draft {
  return {
    id: project.id,
    name: project.name,
    code: project.code,
    manager: project.manager,
    location: project.location,
    status: project.status,
    startDate: project.startDate,
    endDate: project.endDate,
  }
}

export function Settings({ state, onState, notify }: ModuleProps) {
  const [currentUser, setCurrentUser] = useState(state.settings.currentUser)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [savingUser, setSavingUser] = useState(false)
  const importRef = useRef<HTMLInputElement>(null)

  useEffect(() => setCurrentUser(state.settings.currentUser), [state.settings.currentUser])

  async function handleSaveUser(): Promise<void> {
    if (!currentUser.trim()) {
      notify('当前安监员姓名不能为空')
      return
    }
    setSavingUser(true)
    try {
      const result = await saveSettings({ currentUser: currentUser.trim() })
      applyResult(result, { onState, notify }, '当前用户已保存')
    } finally {
      setSavingUser(false)
    }
  }

  async function handleSaveProject(): Promise<void> {
    if (!draft) return
    if (!draft.name.trim()) {
      notify('项目名称不能为空')
      return
    }
    setSaving(true)
    try {
      const result = await saveProject({
        id: draft.id,
        name: draft.name.trim(),
        code: draft.code.trim(),
        manager: draft.manager.trim(),
        location: draft.location.trim(),
        status: draft.status,
        startDate: draft.startDate,
        endDate: draft.endDate,
      })
      if (applyResult(result, { onState, notify }, '项目已保存')) setDraft(null)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteProject(project: Project): Promise<void> {
    if (!window.confirm(`删除项目「${project.name}」？\n\n关联的劳务人员、违章、投诉、流程会保留，但项目字段会置空。`)) return
    const result = await deleteProject(project.id)
    applyResult(result, { onState, notify }, '项目已删除')
  }

  async function handleExport(): Promise<void> {
    try {
      const content = await exportData()
      const blob = new Blob([content], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `lanbao-safety-${todayText()}.json`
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
    <section className="lbs-section">
      <SectionHeader
        title="项目与设置"
        description="管理在建项目、当前安监员和数据备份"
        actions={<button type="button" className="lbs-btn lbs-btn-primary" onClick={() => setDraft(emptyDraft())}>新增项目</button>}
      />

      {state.warning ? <div className="lbs-warning">{state.warning}</div> : null}

      <div className="lbs-card">
        <h3>在建项目（{state.projects.length}）</h3>
        {state.projects.length === 0 ? <div className="lbs-empty">暂无项目</div> : (
          <table className="lbs-table">
            <thead>
              <tr>
                <th>项目</th>
                <th>负责人</th>
                <th>地址</th>
                <th>状态</th>
                <th>工期</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {state.projects.map(project => (
                <tr key={project.id}>
                  <td>
                    <div className="lbs-cell-main">{project.name}</div>
                    <div className="lbs-small lbs-dim">{project.code || '无编号'}</div>
                  </td>
                  <td>{project.manager || '—'}</td>
                  <td>{project.location || '—'}</td>
                  <td>
                    <Tag tone={project.status === 'active' ? 'ok' : project.status === 'paused' ? 'warn' : 'muted'}>
                      {PROJECT_STATUS_LABELS[project.status]}
                    </Tag>
                  </td>
                  <td className="lbs-small">{formatDate(project.startDate)} ~ {formatDate(project.endDate)}</td>
                  <td>
                    <div className="lbs-row-actions">
                      <button type="button" className="lbs-btn lbs-btn-small" onClick={() => setDraft(fromProject(project))}>编辑</button>
                      <button type="button" className="lbs-btn lbs-btn-small lbs-btn-danger" onClick={() => { void handleDeleteProject(project) }}>删除</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="lbs-card">
        <h3>当前安监员</h3>
        <Field label="姓名 / 账号" hint="用于「我的违章记录」筛选（上报人等于当前安监员）">
          <input className="lbs-input" style={{ maxWidth: 260 }} value={currentUser} onChange={event => setCurrentUser(event.target.value)} />
        </Field>
        <button type="button" className="lbs-btn lbs-btn-primary" disabled={savingUser} onClick={() => { void handleSaveUser() }}>
          {savingUser ? '保存中…' : '保存当前用户'}
        </button>
      </div>

      <div className="lbs-card">
        <h3>数据</h3>
        <Field label="本地数据目录">
          <code className="lbs-mono">{state.dataDir}</code>
        </Field>
        <div className="lbs-inline">
          <button type="button" className="lbs-btn" onClick={() => { void handleExport() }}>导出 JSON</button>
          <button type="button" className="lbs-btn" onClick={() => importRef.current?.click()}>导入 JSON</button>
          <span className="lbs-small lbs-dim">
            {state.projects.length} 项目 / {state.labors.length} 劳务 / {state.violations.length} 违章 / {state.complaints.length} 投诉 / {state.flows.length} 流程 / {state.announcements.length} 公告
          </span>
        </div>
        <input
          ref={importRef}
          className="lbs-file-input"
          type="file"
          accept=".json,application/json"
          onChange={(event) => {
            void handleImport(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </div>

      <Modal
        open={draft !== null}
        title={draft?.id ? '编辑项目' : '新增项目'}
        width={560}
        onClose={() => setDraft(null)}
        footer={(
          <>
            <button type="button" className="lbs-btn" onClick={() => setDraft(null)}>取消</button>
            <button type="button" className="lbs-btn lbs-btn-primary" disabled={saving} onClick={() => { void handleSaveProject() }}>{saving ? '保存中…' : '保存'}</button>
          </>
        )}
      >
        {draft ? (
          <div>
            <div className="lbs-grid-2">
              <Field label="项目名称 *">
                <input className="lbs-input" value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} />
              </Field>
              <Field label="项目编号">
                <input className="lbs-input" value={draft.code} onChange={event => setDraft({ ...draft, code: event.target.value })} />
              </Field>
              <Field label="项目负责人">
                <input className="lbs-input" value={draft.manager} onChange={event => setDraft({ ...draft, manager: event.target.value })} />
              </Field>
              <Field label="项目地址">
                <input className="lbs-input" value={draft.location} onChange={event => setDraft({ ...draft, location: event.target.value })} />
              </Field>
              <Field label="状态">
                <select className="lbs-select" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as ProjectStatus })}>
                  {(Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map(key => <option key={key} value={key}>{PROJECT_STATUS_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="开工日期">
                <input className="lbs-input" type="date" value={draft.startDate} onChange={event => setDraft({ ...draft, startDate: event.target.value })} />
              </Field>
              <Field label="竣工日期">
                <input className="lbs-input" type="date" value={draft.endDate} onChange={event => setDraft({ ...draft, endDate: event.target.value })} />
              </Field>
            </div>
          </div>
        ) : null}
      </Modal>
    </section>
  )
}