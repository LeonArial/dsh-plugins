import { useEffect, useMemo, useState } from 'react'
import { medicalStatus, qualificationStatus } from '../../analytics.ts'
import { MEDICAL_STATUS_LABELS, QUALIFICATION_STATUS_LABELS } from '../../types.ts'
import type { Labor } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Empty, Field, Modal, SectionHeader, Tag, formatDate, todayText } from '../components.tsx'
import { deleteLabor, saveLabor } from '../api.ts'

interface Draft {
  id?: string
  name: string
  gender: '男' | '女' | ''
  age: number
  phone: string
  idNumber: string
  projectId: string
  team: string
  workType: string
  entryDate: string
  onSite: boolean
  hasQualification: boolean
  qualificationType: string
  qualificationNo: string
  qualificationExpiry: string
  medicalPassed: boolean
  medicalDate: string
  medicalExpiry: string
  examPassed: boolean
  examScore: number
  examDate: string
  emergencyContact: string
  notes: string
}

function emptyDraft(projectId: string): Draft {
  return {
    name: '',
    gender: '男',
    age: 0,
    phone: '',
    idNumber: '',
    projectId,
    team: '',
    workType: '',
    entryDate: todayText(),
    onSite: true,
    hasQualification: false,
    qualificationType: '',
    qualificationNo: '',
    qualificationExpiry: '',
    medicalPassed: false,
    medicalDate: '',
    medicalExpiry: '',
    examPassed: false,
    examScore: 0,
    examDate: '',
    emergencyContact: '',
    notes: '',
  }
}

function fromLabor(labor: Labor): Draft {
  return { ...labor }
}

function maskIdNumber(value: string): string {
  if (!value) return '—'
  if (value.length <= 8) return value
  return `${value.slice(0, 4)}********${value.slice(-4)}`
}

export function LaborList({ state, onState, notify, focusId }: ModuleProps) {
  const today = todayText()
  const [query, setQuery] = useState('')
  const [projectFilter, setProjectFilter] = useState('all')
  const [qualFilter, setQualFilter] = useState('all')
  const [medicalFilter, setMedicalFilter] = useState('all')
  const [onsiteFilter, setOnsiteFilter] = useState('all')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!focusId) return
    const labor = state.labors.find(item => item.id === focusId)
    if (labor) setDraft(fromLabor(labor))
  }, [focusId])

  const summary = useMemo(() => ({
    total: state.labors.length,
    onSite: state.labors.filter(labor => labor.onSite).length,
    qualified: state.labors.filter(labor => qualificationStatus(labor, today) === 'valid').length,
    medicalPassed: state.labors.filter(labor => medicalStatus(labor, today) === 'passed').length,
  }), [state.labors, today])

  const filtered = state.labors.filter((labor) => {
    if (projectFilter !== 'all' && labor.projectId !== projectFilter) return false
    if (onsiteFilter === 'onsite' && !labor.onSite) return false
    if (onsiteFilter === 'offsite' && labor.onSite) return false
    if (qualFilter !== 'all' && qualificationStatus(labor, today) !== qualFilter) return false
    if (medicalFilter !== 'all' && medicalStatus(labor, today) !== medicalFilter) return false
    const keyword = query.trim().toLowerCase()
    if (!keyword) return true
    return [labor.name, labor.workType, labor.team, labor.phone]
      .some(value => value.toLowerCase().includes(keyword))
  })

  function projectLabel(id: string): string {
    return state.projects.find(project => project.id === id)?.name ?? '未指定项目'
  }

  async function handleSave(): Promise<void> {
    if (!draft) return
    if (!draft.name.trim()) {
      notify('劳务人员姓名不能为空')
      return
    }
    setSaving(true)
    try {
      const result = await saveLabor({
        id: draft.id,
        name: draft.name.trim(),
        gender: draft.gender,
        age: draft.age,
        phone: draft.phone.trim(),
        idNumber: draft.idNumber.trim(),
        projectId: draft.projectId,
        team: draft.team.trim(),
        workType: draft.workType.trim(),
        entryDate: draft.entryDate,
        onSite: draft.onSite,
        hasQualification: draft.hasQualification,
        qualificationType: draft.qualificationType.trim(),
        qualificationNo: draft.qualificationNo.trim(),
        qualificationExpiry: draft.qualificationExpiry,
        medicalPassed: draft.medicalPassed,
        medicalDate: draft.medicalDate,
        medicalExpiry: draft.medicalExpiry,
        examPassed: draft.examPassed,
        examScore: draft.examScore,
        examDate: draft.examDate,
        emergencyContact: draft.emergencyContact.trim(),
        notes: draft.notes,
      })
      if (applyResult(result, { onState, notify }, '劳务人员已保存')) setDraft(null)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(labor: Labor): Promise<void> {
    if (!window.confirm(`删除劳务人员「${labor.name}」？\n\n其违章记录会保留，但人员关联会置空。`)) return
    const result = await deleteLabor(labor.id)
    applyResult(result, { onState, notify }, '已删除')
  }

  return (
    <section className="lbs-section">
      <SectionHeader
        title="劳务人员列表"
        description={`共 ${summary.total} 人 · 在场 ${summary.onSite} · 有资质 ${summary.qualified} · 体检通过 ${summary.medicalPassed}`}
        actions={<button type="button" className="lbs-btn lbs-btn-primary" onClick={() => setDraft(emptyDraft(state.projects[0]?.id ?? ''))}>新增劳务人员</button>}
      />

      <div className="lbs-toolbar">
        <input className="lbs-input" style={{ maxWidth: 180 }} value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索姓名 / 工种 / 班组" />
        <select className="lbs-select" value={projectFilter} onChange={event => setProjectFilter(event.target.value)}>
          <option value="all">全部项目</option>
          {state.projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
        </select>
        <select className="lbs-select" value={onsiteFilter} onChange={event => setOnsiteFilter(event.target.value)}>
          <option value="all">全部状态</option>
          <option value="onsite">在场</option>
          <option value="offsite">已离场</option>
        </select>
        <select className="lbs-select" value={qualFilter} onChange={event => setQualFilter(event.target.value)}>
          <option value="all">全部资质</option>
          <option value="valid">有资质</option>
          <option value="expired">资质过期</option>
          <option value="none">无资质</option>
        </select>
        <select className="lbs-select" value={medicalFilter} onChange={event => setMedicalFilter(event.target.value)}>
          <option value="all">全部体检</option>
          <option value="passed">体检通过</option>
          <option value="failed">体检未通过</option>
          <option value="expired">体检过期</option>
          <option value="missing">未体检</option>
        </select>
        <span className="lbs-small lbs-dim">显示 {filtered.length} / {state.labors.length} 人</span>
      </div>

      {filtered.length === 0 ? (
        <div className="lbs-empty">{state.labors.length === 0 ? '暂无劳务人员。' : '没有符合条件的人员'}</div>
      ) : (
        <table className="lbs-table">
          <thead>
            <tr>
              <th>姓名</th>
              <th>项目 / 班组</th>
              <th>工种</th>
              <th>在场 / 进场</th>
              <th>资质</th>
              <th>体检</th>
              <th>测评</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((labor) => {
              const qualification = qualificationStatus(labor, today)
              const medical = medicalStatus(labor, today)
              const qualTone = qualification === 'valid' ? 'ok' : qualification === 'expired' ? 'warn' : 'bad'
              const medicalTone = medical === 'passed' ? 'ok' : medical === 'failed' ? 'bad' : medical === 'expired' ? 'warn' : 'bad'
              return (
                <tr key={labor.id}>
                  <td>
                    <div className="lbs-cell-main">{labor.name}</div>
                    <div className="lbs-small lbs-dim">
                      {[labor.gender, labor.age ? `${labor.age}岁` : ''].filter(Boolean).join(' · ') || '—'}
                    </div>
                    <div className="lbs-small lbs-dim">{labor.phone || '—'}</div>
                    <div className="lbs-small lbs-dim">{maskIdNumber(labor.idNumber)}</div>
                  </td>
                  <td>
                    <div>{projectLabel(labor.projectId)}</div>
                    <div className="lbs-small lbs-dim">{labor.team || '未填班组'}</div>
                  </td>
                  <td>{labor.workType || '—'}</td>
                  <td>
                    <Tag tone={labor.onSite ? 'ok' : 'muted'}>{labor.onSite ? '在场' : '已离场'}</Tag>
                    <div className="lbs-small lbs-dim">{formatDate(labor.entryDate)} 进场</div>
                  </td>
                  <td>
                    <Tag tone={qualTone}>{QUALIFICATION_STATUS_LABELS[qualification]}</Tag>
                    <div className="lbs-labor-meta">
                      {labor.qualificationType || '未填证书类型'}
                      {labor.qualificationExpiry ? ` · 有效期至 ${labor.qualificationExpiry}` : ''}
                    </div>
                    {labor.qualificationNo ? <div className="lbs-small lbs-dim">证号 {labor.qualificationNo}</div> : null}
                  </td>
                  <td>
                    <Tag tone={medicalTone}>{MEDICAL_STATUS_LABELS[medical]}</Tag>
                    <div className="lbs-labor-meta">
                      {labor.medicalDate ? `体检 ${labor.medicalDate}` : '无体检日期'}
                      {labor.medicalExpiry ? ` · 有效期至 ${labor.medicalExpiry}` : ''}
                    </div>
                  </td>
                  <td>
                    <Tag tone={labor.examPassed ? 'ok' : 'bad'}>{labor.examPassed ? '通过' : '未通过'}</Tag>
                    <div className="lbs-small lbs-dim">{labor.examScore ? `${labor.examScore} 分` : '—'}</div>
                  </td>
                  <td>
                    <div className="lbs-row-actions">
                      <button type="button" className="lbs-btn lbs-btn-small" onClick={() => setDraft(fromLabor(labor))}>编辑</button>
                      <button type="button" className="lbs-btn lbs-btn-small lbs-btn-danger" onClick={() => { void handleDelete(labor) }}>删除</button>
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
        title={draft?.id ? '编辑劳务人员' : '新增劳务人员'}
        width={680}
        onClose={() => setDraft(null)}
        footer={(
          <>
            <button type="button" className="lbs-btn" onClick={() => setDraft(null)}>取消</button>
            <button type="button" className="lbs-btn lbs-btn-primary" disabled={saving} onClick={() => { void handleSave() }}>{saving ? '保存中…' : '保存'}</button>
          </>
        )}
      >
        {draft ? (
          <div>
            <div className="lbs-grid-2">
              <Field label="姓名 *">
                <input className="lbs-input" value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} />
              </Field>
              <Field label="性别">
                <select className="lbs-select" value={draft.gender} onChange={event => setDraft({ ...draft, gender: event.target.value as Draft['gender'] })}>
                  <option value="">未填</option>
                  <option value="男">男</option>
                  <option value="女">女</option>
                </select>
              </Field>
              <Field label="年龄">
                <input className="lbs-input" type="number" min={0} value={draft.age} onChange={event => setDraft({ ...draft, age: Math.max(0, Number(event.target.value) || 0) })} />
              </Field>
              <Field label="手机号">
                <input className="lbs-input" value={draft.phone} onChange={event => setDraft({ ...draft, phone: event.target.value })} />
              </Field>
              <Field label="身份证号">
                <input className="lbs-input" value={draft.idNumber} onChange={event => setDraft({ ...draft, idNumber: event.target.value })} />
              </Field>
              <Field label="项目">
                <select className="lbs-select" value={draft.projectId} onChange={event => setDraft({ ...draft, projectId: event.target.value })}>
                  <option value="">未指定项目</option>
                  {state.projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
                </select>
              </Field>
              <Field label="班组 / 分包">
                <input className="lbs-input" value={draft.team} onChange={event => setDraft({ ...draft, team: event.target.value })} />
              </Field>
              <Field label="工种">
                <input className="lbs-input" value={draft.workType} onChange={event => setDraft({ ...draft, workType: event.target.value })} placeholder="钢筋工 / 电工 / 架子工" />
              </Field>
              <Field label="进场日期">
                <input className="lbs-input" type="date" value={draft.entryDate} onChange={event => setDraft({ ...draft, entryDate: event.target.value })} />
              </Field>
              <label className="lbs-inline lbs-small" style={{ alignSelf: 'end', marginBottom: 10 }}>
                <input type="checkbox" checked={draft.onSite} onChange={event => setDraft({ ...draft, onSite: event.target.checked })} />
                <span>当前在场</span>
              </label>
              <Field label="紧急联系人">
                <input className="lbs-input" value={draft.emergencyContact} onChange={event => setDraft({ ...draft, emergencyContact: event.target.value })} />
              </Field>
            </div>

            <div className="lbs-fieldset">
              <div className="lbs-fieldset-title">资质</div>
              <label className="lbs-inline lbs-small" style={{ marginBottom: 8 }}>
                <input type="checkbox" checked={draft.hasQualification} onChange={event => setDraft({ ...draft, hasQualification: event.target.checked })} />
                <span>有资质证书</span>
              </label>
              <div className="lbs-grid-2">
                <Field label="证书类型">
                  <input className="lbs-input" value={draft.qualificationType} onChange={event => setDraft({ ...draft, qualificationType: event.target.value })} placeholder="特种作业证 / 电焊证 / 高处作业证" />
                </Field>
                <Field label="证书编号">
                  <input className="lbs-input" value={draft.qualificationNo} onChange={event => setDraft({ ...draft, qualificationNo: event.target.value })} />
                </Field>
                <Field label="有效期至">
                  <input className="lbs-input" type="date" value={draft.qualificationExpiry} onChange={event => setDraft({ ...draft, qualificationExpiry: event.target.value })} />
                </Field>
              </div>
            </div>

            <div className="lbs-fieldset">
              <div className="lbs-fieldset-title">体检</div>
              <label className="lbs-inline lbs-small" style={{ marginBottom: 8 }}>
                <input type="checkbox" checked={draft.medicalPassed} onChange={event => setDraft({ ...draft, medicalPassed: event.target.checked })} />
                <span>体检通过</span>
              </label>
              <div className="lbs-grid-2">
                <Field label="体检日期">
                  <input className="lbs-input" type="date" value={draft.medicalDate} onChange={event => setDraft({ ...draft, medicalDate: event.target.value })} />
                </Field>
                <Field label="体检有效期至">
                  <input className="lbs-input" type="date" value={draft.medicalExpiry} onChange={event => setDraft({ ...draft, medicalExpiry: event.target.value })} />
                </Field>
              </div>
            </div>

            <div className="lbs-fieldset">
              <div className="lbs-fieldset-title">安全测评</div>
              <div className="lbs-grid-2">
                <label className="lbs-inline lbs-small" style={{ alignSelf: 'end', marginBottom: 10 }}>
                  <input type="checkbox" checked={draft.examPassed} onChange={event => setDraft({ ...draft, examPassed: event.target.checked })} />
                  <span>测评通过</span>
                </label>
                <Field label="测评分数">
                  <input className="lbs-input" type="number" min={0} max={100} value={draft.examScore} onChange={event => setDraft({ ...draft, examScore: Math.min(100, Math.max(0, Number(event.target.value) || 0)) })} />
                </Field>
                <Field label="测评日期">
                  <input className="lbs-input" type="date" value={draft.examDate} onChange={event => setDraft({ ...draft, examDate: event.target.value })} />
                </Field>
              </div>
            </div>

            <Field label="备注">
              <textarea className="lbs-textarea" value={draft.notes} onChange={event => setDraft({ ...draft, notes: event.target.value })} />
            </Field>
          </div>
        ) : null}
      </Modal>
    </section>
  )
}