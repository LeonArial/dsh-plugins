import { useMemo, useState } from 'react'
import { ACTIVE_STAGES, STAGE_LABELS } from '../../types.ts'
import type { Candidate, Stage } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { Empty, SectionHeader, Tag } from '../components.tsx'

function dayStart(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

function weekStart(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = copy.getDay() || 7
  copy.setDate(copy.getDate() - day + 1)
  return copy
}

function shortDate(date: Date): string {
  return `${date.getMonth() + 1}/${date.getDate()}`
}

function BarList({ items, total }: { items: { label: string; value: number }[]; total: number }) {
  const max = Math.max(1, ...items.map(item => item.value))
  if (items.length === 0) return <Empty text="暂无数据" />
  return (
    <div className="lbr-funnel">
      {items.map(item => (
        <div key={item.label} className="lbr-funnel-row">
          <span className="lbr-small">{item.label}</span>
          <span className="lbr-funnel-bar">
            <span className="lbr-funnel-fill" style={{ width: `${Math.round((item.value / max) * 100)}%` }} />
          </span>
          <span className="lbr-small lbr-dim">{item.value}{total > 0 ? ` · ${Math.round((item.value / total) * 100)}%` : ''}</span>
        </div>
      ))}
    </div>
  )
}

export function Stats({ state }: ModuleProps) {
  const [range, setRange] = useState<number>(30)

  const filteredCandidates = useMemo(() => {
    if (range === 0) return state.candidates
    const cutoff = dayStart(new Date()) - range * 86400000
    return state.candidates.filter(candidate => {
      const value = new Date(candidate.createdAt).getTime()
      return Number.isNaN(value) ? true : value >= cutoff
    })
  }, [state.candidates, range])

  const filteredInterviews = useMemo(() => {
    if (range === 0) return state.interviews
    const cutoff = dayStart(new Date()) - range * 86400000
    return state.interviews.filter(interview => {
      const value = new Date(interview.scheduledAt).getTime()
      return Number.isNaN(value) ? true : value >= cutoff
    })
  }, [state.interviews, range])

  const active = filteredCandidates.filter(candidate => candidate.status === 'active' && ACTIVE_STAGES.includes(candidate.stage))
  const hired = filteredCandidates.filter(candidate => candidate.stage === 'hired')
  const rejected = filteredCandidates.filter(candidate => candidate.stage === 'rejected' || candidate.stage === 'withdrawn')

  const stageItems = (Object.keys(STAGE_LABELS) as Stage[]).map(stage => ({
    label: STAGE_LABELS[stage],
    value: filteredCandidates.filter(candidate => candidate.stage === stage).length,
  }))

  const positionItems = state.positions
    .map(position => ({
      label: position.title,
      value: filteredCandidates.filter(candidate => candidate.positionId === position.id).length,
    }))
    .filter(item => item.value > 0)
    .sort((left, right) => right.value - left.value)
    .slice(0, 8)

  const sourceMap = new Map<string, number>()
  for (const candidate of filteredCandidates) {
    const key = candidate.source.trim() || '未填写'
    sourceMap.set(key, (sourceMap.get(key) ?? 0) + 1)
  }
  const sourceItems = [...sourceMap.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((left, right) => right.value - left.value)
    .slice(0, 8)

  const matchBuckets = [
    { label: '80 分以上', min: 80, max: 101 },
    { label: '60-79', min: 60, max: 80 },
    { label: '40-59', min: 40, max: 60 },
    { label: '40 以下', min: 0, max: 40 },
  ].map(bucket => ({
    label: bucket.label,
    value: state.resumes.filter(resume => resume.matchScore >= bucket.min && resume.matchScore < bucket.max).length,
  }))

  const decided = filteredInterviews.filter(interview => interview.recommendation === 'pass' || interview.recommendation === 'reject')
  const passed = decided.filter(interview => interview.recommendation === 'pass').length
  const passRate = decided.length > 0 ? Math.round((passed / decided.length) * 100) : 0

  const activeDays = active.length > 0
    ? Math.round(active.reduce((sum, candidate) => {
      const value = new Date(candidate.createdAt).getTime()
      return sum + (Number.isNaN(value) ? 0 : (Date.now() - value) / 86400000)
    }, 0) / active.length)
    : 0

  const weeks = useMemo(() => {
    const result: { label: string; value: number }[] = []
    for (let offset = 5; offset >= 0; offset -= 1) {
      const start = weekStart(new Date())
      start.setDate(start.getDate() - offset * 7)
      const end = new Date(start)
      end.setDate(end.getDate() + 7)
      const value = filteredCandidates.filter((candidate: Candidate) => {
        const at = new Date(candidate.createdAt).getTime()
        return !Number.isNaN(at) && at >= start.getTime() && at < end.getTime()
      }).length
      result.push({ label: shortDate(start), value })
    }
    return result
  }, [filteredCandidates])

  return (
    <section className="lbr-section">
      <SectionHeader
        title="统计分析"
        description="招聘漏斗、岗位/来源分布、匹配度和面试通过率"
        actions={(
          <select className="lbr-select" style={{ maxWidth: 120 }} value={String(range)} onChange={event => setRange(Number(event.target.value))}>
            <option value="7">近 7 天</option>
            <option value="30">近 30 天</option>
            <option value="90">近 90 天</option>
            <option value="0">全部</option>
          </select>
        )}
      />

      <div className="lbr-stat-grid">
        <div className="lbr-stat">
          <div className="lbr-stat-label">候选人</div>
          <div className="lbr-stat-value">{filteredCandidates.length}</div>
          <div className="lbr-stat-hint">当前筛选范围</div>
        </div>
        <div className="lbr-stat">
          <div className="lbr-stat-label">推进中</div>
          <div className="lbr-stat-value">{active.length}</div>
          <div className="lbr-stat-hint">平均停留 {activeDays} 天</div>
        </div>
        <div className="lbr-stat">
          <div className="lbr-stat-label">已入职</div>
          <div className="lbr-stat-value">{hired.length}</div>
          <div className="lbr-stat-hint">阶段为已入职</div>
        </div>
        <div className="lbr-stat">
          <div className="lbr-stat-label">面试通过率</div>
          <div className="lbr-stat-value">{decided.length > 0 ? `${passRate}%` : '—'}</div>
          <div className="lbr-stat-hint">{passed}/{decided.length} 场有结论</div>
        </div>
        <div className="lbr-stat">
          <div className="lbr-stat-label">已拒绝/放弃</div>
          <div className="lbr-stat-value">{rejected.length}</div>
          <div className="lbr-stat-hint">含候选人放弃</div>
        </div>
      </div>

      <div className="lbr-cols lbr-mt">
        <div className="lbr-card">
          <h3>阶段漏斗</h3>
          <BarList items={stageItems} total={filteredCandidates.length} />
        </div>
        <div className="lbr-card">
          <h3>岗位分布</h3>
          <BarList items={positionItems} total={filteredCandidates.length} />
        </div>
      </div>

      <div className="lbr-cols lbr-mt">
        <div className="lbr-card">
          <h3>来源分布</h3>
          <BarList items={sourceItems} total={filteredCandidates.length} />
        </div>
        <div className="lbr-card">
          <h3>简历匹配度分布</h3>
          <BarList items={matchBuckets} total={state.resumes.length} />
          <div className="lbr-inline lbr-mt">
            <Tag tone="ok">80+ 优先</Tag>
            <Tag tone="info">60-79 可面试</Tag>
            <Tag tone="warn">40-59 需确认</Tag>
            <Tag tone="muted">40 以下 暂缓</Tag>
          </div>
        </div>
      </div>

      <div className="lbr-card lbr-mt">
        <h3>近 6 周新增候选人</h3>
        <BarList items={weeks} total={weeks.reduce((sum, item) => sum + item.value, 0)} />
      </div>
    </section>
  )
}