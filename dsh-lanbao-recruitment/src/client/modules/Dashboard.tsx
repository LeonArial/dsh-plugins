import { ACTIVE_STAGES, STAGE_LABELS } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { Empty, SectionHeader, Tag, formatDate, formatDateTime, todayText } from '../components.tsx'

export function Dashboard({ state, onNavigate }: ModuleProps) {
  const today = todayText()
  const active = state.candidates.filter(
    candidate => candidate.status === 'active' && ACTIVE_STAGES.includes(candidate.stage),
  )
  const due = active.filter(candidate => candidate.nextFollowUpAt && candidate.nextFollowUpAt <= today)
  const interviews = state.interviews.filter(
    interview => interview.scheduledAt && interview.scheduledAt.slice(0, 10) === today,
  )
  const offers = state.candidates.filter(candidate => candidate.stage === 'offer' && candidate.status === 'active')
  const recentResumes = state.resumes.slice(0, 5)

  function positionTitle(positionId: string | null): string {
    if (!positionId) return '未指定岗位'
    return state.positions.find(position => position.id === positionId)?.title ?? '岗位已删除'
  }

  function candidateName(candidateId: string): string {
    return state.candidates.find(candidate => candidate.id === candidateId)?.name ?? '未知候选人'
  }

  return (
    <section className="lbr-section">
      <SectionHeader
        title="招聘概览"
        description="今天的面试、待跟进和最近动态"
        actions={(
          <>
            <button type="button" className="lbr-btn" onClick={() => onNavigate('resumes')}>导入简历</button>
            <button type="button" className="lbr-btn" onClick={() => onNavigate('positions')}>新建岗位</button>
            <button type="button" className="lbr-btn lbr-btn-primary" onClick={() => onNavigate('communications')}>记录沟通</button>
          </>
        )}
      />

      {state.warning ? <div className="lbr-warning">{state.warning}</div> : null}

      <div className="lbr-stat-grid">
        <div className="lbr-stat">
          <div className="lbr-stat-label">推进中候选人</div>
          <div className="lbr-stat-value">{active.length}</div>
          <div className="lbr-stat-hint">待筛选 / 电话 / 一面 / 二面 / Offer</div>
        </div>
        <div className="lbr-stat">
          <div className="lbr-stat-label">今日面试</div>
          <div className="lbr-stat-value">{interviews.length}</div>
          <div className="lbr-stat-hint">按计划时间排序</div>
        </div>
        <div className="lbr-stat">
          <div className="lbr-stat-label">待跟进</div>
          <div className="lbr-stat-value">{due.length}</div>
          <div className="lbr-stat-hint">已到跟进日期</div>
        </div>
        <div className="lbr-stat">
          <div className="lbr-stat-label">Offer 待确认</div>
          <div className="lbr-stat-value">{offers.length}</div>
          <div className="lbr-stat-hint">已发 Offer 未入职</div>
        </div>
        <div className="lbr-stat">
          <div className="lbr-stat-label">在册岗位</div>
          <div className="lbr-stat-value">{state.positions.filter(position => position.status === 'open').length}</div>
          <div className="lbr-stat-hint">状态为招聘中</div>
        </div>
      </div>

      <div className="lbr-cols lbr-mt">
        <div className="lbr-card">
          <h3>今日面试（{interviews.length}）</h3>
          {interviews.length === 0 ? <Empty text="今天没有安排面试" /> : (
            <ul className="lbr-list">
              {interviews.map(interview => {
                const candidate = state.candidates.find(item => item.id === interview.candidateId)
                return (
                  <li key={interview.id} className="lbr-list-item">
                    <div className="lbr-list-item-main">
                      <div>
                        <div>{candidateName(interview.candidateId)} <Tag tone="info">{interview.round === 1 ? '一面' : '二面'}</Tag></div>
                        <div className="lbr-dim lbr-small">
                          {positionTitle(candidate?.positionId ?? null)} · {formatDateTime(interview.scheduledAt)}
                          {interview.interviewer ? ` · ${interview.interviewer}` : ''}
                        </div>
                      </div>
                      <button type="button" className="lbr-btn lbr-btn-small" onClick={() => onNavigate('interviews', interview.candidateId)}>去面试</button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="lbr-card">
          <h3>待跟进（{due.length}）</h3>
          {due.length === 0 ? <Empty text="没有到期的跟进" /> : (
            <ul className="lbr-list">
              {due.slice(0, 10).map(candidate => (
                <li key={candidate.id} className="lbr-list-item">
                  <div className="lbr-list-item-main">
                    <div>
                      <div>{candidate.name} <Tag tone="warn">{STAGE_LABELS[candidate.stage]}</Tag></div>
                      <div className="lbr-dim lbr-small">
                        {positionTitle(candidate.positionId)} · 计划 {formatDate(candidate.nextFollowUpAt)}
                      </div>
                    </div>
                    <button type="button" className="lbr-btn lbr-btn-small" onClick={() => onNavigate('candidates')}>去跟进</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="lbr-cols lbr-mt">
        <div className="lbr-card">
          <h3>Offer 待确认（{offers.length}）</h3>
          {offers.length === 0 ? <Empty text="暂无 Offer 待确认" /> : (
            <ul className="lbr-list">
              {offers.map(candidate => (
                <li key={candidate.id} className="lbr-list-item">
                  <div className="lbr-list-item-main">
                    <div>
                      <div>{candidate.name}</div>
                      <div className="lbr-dim lbr-small">{positionTitle(candidate.positionId)} · {candidate.owner || '未指定负责人'}</div>
                    </div>
                    <button type="button" className="lbr-btn lbr-btn-small" onClick={() => onNavigate('candidates')}>查看</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lbr-card">
          <h3>最近导入简历（{recentResumes.length}）</h3>
          {recentResumes.length === 0 ? <Empty text="还没有导入简历" /> : (
            <ul className="lbr-list">
              {recentResumes.map(resume => (
                <li key={resume.id} className="lbr-list-item">
                  <div className="lbr-list-item-main">
                    <div>
                      <div>{resume.displayName}</div>
                      <div className="lbr-dim lbr-small">{resume.autoCategory} · 匹配 {resume.matchScore || '—'}</div>
                    </div>
                    <button type="button" className="lbr-btn lbr-btn-small" onClick={() => onNavigate('resumes')}>查看</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}