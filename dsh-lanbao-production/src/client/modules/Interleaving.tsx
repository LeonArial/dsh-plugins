import { useMemo, useState } from 'react'
import { interleaveRisks } from '../../analytics.ts'
import type { ModuleProps } from '../views.ts'
import { Empty, SectionHeader, Tabs, Tag, formatDate, todayText } from '../components.tsx'

type Filter = 'all' | 'high' | 'medium' | 'low'

export function Interleaving({ state, onNavigate }: ModuleProps) {
  const today = todayText()
  const risks = useMemo(() => interleaveRisks(state, today), [state, today])
  const [filter, setFilter] = useState<Filter>('all')

  const filtered = risks.filter(risk => filter === 'all' || risk.severity === filter)
  const counts = {
    high: risks.filter(risk => risk.severity === 'high').length,
    medium: risks.filter(risk => risk.severity === 'medium').length,
    low: risks.filter(risk => risk.severity === 'low').length,
  }

  return (
    <section className="lbp-section">
      <SectionHeader
        title="工序穿插"
        description="根据前置关系和同一区域相邻工序，提示作业面移交与穿插风险"
        actions={(
          <>
            <Tabs
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: '全部', count: risks.length },
                { value: 'high', label: '高', count: counts.high },
                { value: 'medium', label: '中', count: counts.medium },
                { value: 'low', label: '低', count: counts.low },
              ]}
            />
            <button type="button" className="lbp-btn" onClick={() => onNavigate('schedule')}>查看进度计划</button>
          </>
        )}
      />

      {risks.length === 0 ? (
        <div className="lbp-empty">
          {state.tasks.length === 0 ? '还没有总进度计划，导入后会自动分析工序穿插。' : '当前没有需要提醒的穿插风险。'}
        </div>
      ) : filtered.length === 0 ? (
        <div className="lbp-empty">没有该级别的穿插提醒</div>
      ) : (
        filtered.map(risk => (
          <div key={risk.id} className={`lbp-alert is-${risk.severity}`}>
            <div style={{ flex: 1 }}>
              <div className="lbp-alert-title">
                {risk.title}
                <Tag tone={risk.severity === 'high' ? 'bad' : risk.severity === 'medium' ? 'warn' : 'muted'}>
                  {risk.severity === 'high' ? '高风险' : risk.severity === 'medium' ? '中风险' : '提醒'}
                </Tag>
              </div>
              <div className="lbp-alert-detail">{risk.detail}</div>
              <div className="lbp-inline lbp-small lbp-dim" style={{ marginTop: 6 }}>
                <span>前置：{risk.predecessor.name}（{risk.predecessor.progress}%）</span>
                <span>→</span>
                <span>后置：{risk.successor.name}（{risk.successor.progress}%）</span>
                <span>· 计划 {formatDate(risk.successor.planStart)}</span>
                {(risk.predecessor.area || risk.successor.area) ? <span>· {risk.predecessor.area || risk.successor.area}</span> : null}
              </div>
            </div>
            <div className="lbp-row-actions" style={{ flexDirection: 'column' }}>
              <span className="lbp-alert-date">{formatDate(risk.date)}</span>
              <button type="button" className="lbp-btn lbp-btn-small" onClick={() => onNavigate('schedule')}>去进度计划</button>
            </div>
          </div>
        ))
      )}

      <div className="lbp-card lbp-mt">
        <h3>判定规则</h3>
        <ul className="lbp-list">
          <li className="lbp-list-item lbp-small">前置工序进度不足 100%，后置工序计划在未来 {state.settings.lookaheadDays} 天内开始：提示“前置未完成，穿插有风险”。</li>
          <li className="lbp-list-item lbp-small">前置已完成、后置尚未开始且计划临近：提示“可安排穿插进场”。</li>
          <li className="lbp-list-item lbp-small">同一楼栋/区域、不同专业、计划首尾相接 5 天内的相邻工序，即使没有填前置关系也会提示。</li>
        </ul>
      </div>
    </section>
  )
}