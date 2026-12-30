import { useEffect, useMemo, useState } from 'react'
import {
  ACTION_STATUS_LABELS,
  CONTRACT_TYPE_LABELS,
  COST_LABELS,
  HEALTH_LABELS,
  MILESTONE_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  RISK_CATEGORY_LABELS,
  RISK_KIND_LABELS,
  RISK_LEVEL_LABELS,
  RISK_STATUS_LABELS,
  actions,
  contractStats,
  contracts,
  costStats,
  costs,
  formatMoney,
  formatWan,
  generateReport,
  healthReasons,
  meetings,
  milestones,
  openRisks,
  overdueActions,
  overduePayments,
  periodText,
  portfolioSummary,
  projectById,
  projectMetrics,
  projects,
  reportHistory,
  riskScore,
  risks,
  urgentMilestones,
} from './demoData.ts'
import type { ActionItem, Health, Milestone, PaymentNode, ReportRecord, RiskItem } from './demoData.ts'
import { Empty, ScoreBar, SectionHeader, Tag, formatDate, todayText } from './components.tsx'

export interface ViewProps {
  selectedProjectId: string | null
  onSelectProject: (id: string | null) => void
  onNavigate: (view: string) => void
  notify: (message: string) => void
}

function HealthPill({ health }: { health: Health }) {
  return (
    <span className={`lbm-health-pill is-${health}`}>
      <span className={`lbm-health-dot is-${health}`} />
      {HEALTH_LABELS[health]}
    </span>
  )
}

function ProgressBar({ value, tone }: { value: number; tone?: 'ok' | 'warn' | 'bad' | 'info' }) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)))
  const auto = clamped >= 85 ? 'ok' : clamped >= 70 ? 'info' : clamped >= 50 ? 'warn' : 'bad'
  return (
    <span className="lbm-progress-line">
      <span className="lbm-bar">
        <span className={`lbm-bar-fill is-${tone ?? auto}`} style={{ width: `${clamped}%` }} />
      </span>
      <span className="lbm-small lbm-dim">{clamped}%</span>
    </span>
  )
}

function MilestoneTag({ milestone }: { milestone: Milestone }) {
  const tone = milestone.status === 'done' ? 'ok' : milestone.status === 'overdue' ? 'bad' : milestone.status === 'in_progress' ? 'info' : 'muted'
  return <Tag tone={tone}>{MILESTONE_STATUS_LABELS[milestone.status]}</Tag>
}

function PaymentTag({ payment }: { payment: PaymentNode }) {
  const tone = payment.status === 'received' ? 'ok' : payment.status === 'overdue' ? 'bad' : payment.status === 'partial' ? 'warn' : 'muted'
  return <Tag tone={tone}>{PAYMENT_STATUS_LABELS[payment.status]}</Tag>
}

function RiskTag({ risk }: { risk: RiskItem }) {
  const tone = risk.level === 'high' ? 'bad' : risk.level === 'medium' ? 'warn' : 'muted'
  return <Tag tone={tone}>{RISK_LEVEL_LABELS[risk.level]}</Tag>
}

function ActionTag({ status }: { status: ActionItem['status'] }) {
  const tone = status === 'done' ? 'ok' : status === 'overdue' ? 'bad' : status === 'in_progress' ? 'info' : 'warn'
  return <Tag tone={tone}>{ACTION_STATUS_LABELS[status]}</Tag>
}

function ProjectLabel({ id }: { id: string }) {
  return <span>{projectById(id)?.name ?? '未知项目'}</span>
}

// ---------------------------------------------------------------------------
// 组合总览 / 单项目驾驶舱
// ---------------------------------------------------------------------------

export function OverviewView(props: ViewProps) {
  if (props.selectedProjectId) return <ProjectCockpit {...props} projectId={props.selectedProjectId} />
  return <Portfolio {...props} />
}

function Portfolio({ onSelectProject, onNavigate }: ViewProps) {
  const summary = portfolioSummary()
  const topRisks = openRisks(null).slice(0, 5)
  const overdue = overduePayments(null).slice(0, 5)
  const upcoming = urgentMilestones(null).slice(0, 5)
  const lateActions = overdueActions(null).slice(0, 5)

  return (
    <section className="lbm-section">
      <div className="lbm-guide">
        <strong>演示导览</strong>
        <span className="lbm-guide-step">① 组合总览看全局</span>
        <span>→</span>
        <span className="lbm-guide-step">② 点击项目进入驾驶舱</span>
        <span>→</span>
        <span className="lbm-guide-step">③ 生成项目周报</span>
        <button type="button" className="lbm-btn lbm-btn-small" onClick={() => onNavigate('guide')}>查看演示说明</button>
      </div>

      <div className="lbm-hero">
        <div className="lbm-hero-grid">
          <div className="lbm-hero-stat">
            <div className="lbm-hero-value">{summary.projectCount}</div>
            <div className="lbm-hero-label">项目总数（在建 {summary.activeCount}）</div>
          </div>
          <div className="lbm-hero-stat">
            <div className="lbm-hero-value">{(summary.contract.total / 100000000).toFixed(2)} 亿</div>
            <div className="lbm-hero-label">合同总额</div>
          </div>
          <div className="lbm-hero-stat">
            <div className="lbm-hero-value">{(summary.contract.received / 100000000).toFixed(2)} 亿</div>
            <div className="lbm-hero-label">已回款（回款率 {summary.contract.rate}%）</div>
          </div>
          <div className="lbm-hero-stat">
            <div className="lbm-hero-value">{summary.highRisks}</div>
            <div className="lbm-hero-label">未关闭高风险</div>
          </div>
        </div>
      </div>

      <div className="lbm-stat-grid lbm-mt">
        <div className="lbm-stat">
          <div className="lbm-stat-label">应收未收</div>
          <div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(summary.contract.receivable)}</div>
          <div className="lbm-stat-hint">逾期未收 {formatWan(summary.contract.overdueAmount)}</div>
        </div>
        <div className="lbm-stat">
          <div className="lbm-stat-label">成本预算 / 实际</div>
          <div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(summary.cost.budget)}</div>
          <div className="lbm-stat-hint">实际 {formatWan(summary.cost.actual)} · 执行率 {summary.cost.execution}%</div>
        </div>
        <div className="lbm-stat">
          <div className="lbm-stat-label">逾期里程碑</div>
          <div className="lbm-stat-value">{summary.overdueMilestones}</div>
          <div className="lbm-stat-hint">红色项目 {summary.healthCounts.risk} 个</div>
        </div>
        <div className="lbm-stat">
          <div className="lbm-stat-label">逾期行动项</div>
          <div className="lbm-stat-value">{summary.overdueActions}</div>
          <div className="lbm-stat-hint">关注项目 {summary.healthCounts.watch} 个</div>
        </div>
        <div className="lbm-stat">
          <div className="lbm-stat-label">项目健康度</div>
          <div className="lbm-stat-value" style={{ fontSize: 18 }}>绿 {summary.healthCounts.good} · 黄 {summary.healthCounts.watch} · 红 {summary.healthCounts.risk}</div>
          <div className="lbm-stat-hint">综合进度/回款/成本/风险</div>
        </div>
      </div>

      <div className="lbm-card lbm-mt">
        <div className="lbm-announce-head">
          <h3>项目健康度</h3>
          <span className="lbm-small lbm-dim">点击项目行进入单项目驾驶舱</span>
        </div>
        <table className="lbm-table">
          <thead>
            <tr>
              <th>项目</th>
              <th>健康度</th>
              <th>进度 / 计划</th>
              <th>回款率</th>
              <th>成本执行</th>
              <th>风险 / 行动项</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => {
              const metrics = projectMetrics(project)
              return (
                <tr key={project.id} className="lbm-project-row" onClick={() => onSelectProject(project.id)}>
                  <td>
                    <div className="lbm-project-name">{project.name}</div>
                    <div className="lbm-project-meta">{project.code} · {project.manager} · {project.stage}</div>
                  </td>
                  <td><HealthPill health={project.health} /></td>
                  <td style={{ minWidth: 150 }}>
                    <ProgressBar value={project.progress} tone={project.progress >= project.plannedProgress ? 'ok' : project.progress >= project.plannedProgress - 8 ? 'warn' : 'bad'} />
                    <div className="lbm-small lbm-dim">计划 {project.plannedProgress}%，偏差 {project.progress - project.plannedProgress >= 0 ? '+' : ''}{project.progress - project.plannedProgress}%</div>
                  </td>
                  <td>
                    <div className="lbm-strong">{metrics.contract.rate}%</div>
                    <div className="lbm-small lbm-dim">已回 {formatWan(metrics.contract.received)}</div>
                  </td>
                  <td>
                    <div className="lbm-strong">{metrics.cost.execution}%</div>
                    <div className="lbm-small lbm-dim">实际 {formatWan(metrics.cost.actual)}</div>
                  </td>
                  <td>
                    <Tag tone={metrics.highRisks > 0 ? 'bad' : 'muted'}>高风险 {metrics.highRisks}</Tag>{' '}
                    <Tag tone={metrics.overdueActions > 0 ? 'bad' : 'muted'}>行动逾期 {metrics.overdueActions}</Tag>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="lbm-btn lbm-btn-small lbm-btn-primary"
                      onClick={(event) => { event.stopPropagation(); onSelectProject(project.id) }}
                    >
                      进入驾驶舱
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="lbm-cols lbm-mt">
        <div className="lbm-card">
          <div className="lbm-announce-head">
            <h3>风险 Top 5</h3>
            <button type="button" className="lbm-btn-link" onClick={() => onNavigate('risks')}>全部风险</button>
          </div>
          {topRisks.length === 0 ? <Empty text="暂无未关闭风险" /> : topRisks.map(risk => (
            <div key={risk.id} className="lbm-alert is-high">
              <div>
                <div className="lbm-alert-title"><ProjectLabel id={risk.projectId} /> · {risk.title} <RiskTag risk={risk} /></div>
                <div className="lbm-alert-detail">{risk.description} · 责任人 {risk.owner}</div>
              </div>
              <span className="lbm-alert-date">P{risk.probability}×I{risk.impact}</span>
            </div>
          ))}
        </div>

        <div className="lbm-card">
          <div className="lbm-announce-head">
            <h3>逾期 / 部分回款</h3>
            <button type="button" className="lbm-btn-link" onClick={() => onNavigate('contracts')}>合同回款</button>
          </div>
          {overdue.length === 0 ? <Empty text="没有逾期回款" /> : overdue.map(payment => (
            <div key={payment.id} className={`lbm-alert is-${payment.status === 'overdue' ? 'high' : 'medium'}`}>
              <div>
                <div className="lbm-alert-title"><ProjectLabel id={payment.projectId} /> · {payment.name} <PaymentTag payment={payment} /></div>
                <div className="lbm-alert-detail">{payment.contractName} · 未收 {formatWan(payment.amount - payment.receivedAmount)} · 应收 {payment.dueDate}</div>
              </div>
              <span className="lbm-alert-date">{formatWan(payment.amount)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="lbm-cols lbm-mt">
        <div className="lbm-card">
          <div className="lbm-announce-head">
            <h3>临期 / 逾期里程碑</h3>
            <button type="button" className="lbm-btn-link" onClick={() => onNavigate('milestones')}>全部里程碑</button>
          </div>
          {upcoming.length === 0 ? <Empty text="暂无" /> : upcoming.map(item => (
            <div key={item.id} className={`lbm-alert is-${item.status === 'overdue' ? 'high' : 'medium'}`}>
              <div>
                <div className="lbm-alert-title"><ProjectLabel id={item.projectId} /> · {item.name} <MilestoneTag milestone={item} /></div>
                <div className="lbm-alert-detail">计划 {item.planDate} · 进度 {item.progress}%</div>
              </div>
              <span className="lbm-alert-date">{item.planDate}</span>
            </div>
          ))}
        </div>

        <div className="lbm-card">
          <div className="lbm-announce-head">
            <h3>逾期行动项</h3>
            <button type="button" className="lbm-btn-link" onClick={() => onNavigate('meetings')}>会议与行动</button>
          </div>
          {lateActions.length === 0 ? <Empty text="没有逾期行动项" /> : lateActions.map(action => (
            <div key={action.id} className="lbm-alert is-high">
              <div>
                <div className="lbm-alert-title"><ProjectLabel id={action.projectId} /> · {action.title} <ActionTag status={action.status} /></div>
                <div className="lbm-alert-detail">责任人 {action.owner} · 截止 {action.dueDate}{action.result ? ` · ${action.result}` : ''}</div>
              </div>
              <span className="lbm-alert-date">{action.dueDate}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function ProjectCockpit({ projectId, onSelectProject, onNavigate }: ViewProps & { projectId: string }) {
  const project = projectById(projectId)
  if (!project) return <Empty text="项目不存在" />
  const metrics = projectMetrics(project)
  const projectMilestones = milestones.filter(item => item.projectId === project.id)
  const projectRisks = openRisks(project.id)
  const projectActions = actions.filter(item => item.projectId === project.id)
  const projectMeetings = meetings.filter(item => item.projectId === project.id)
  const projectPayments = overduePayments(project.id)
  const reasons = healthReasons(project)

  return (
    <section className="lbm-section">
      <header className="lbm-project-header">
        <div>
          <h2>{project.name}</h2>
          <p>{project.code} · 项目经理 {project.manager} · {project.ownerUnit} · {project.location} · {project.startDate} ~ {project.endDate}</p>
          <div className="lbm-inline lbm-mt">
            <HealthPill health={project.health} />
            <span className="lbm-small lbm-dim">{project.stage} · 在场劳动力 {project.laborOnSite} 人</span>
          </div>
        </div>
        <div className="lbm-inline">
          <button type="button" className="lbm-btn" onClick={() => onSelectProject(null)}>返回组合</button>
          <button type="button" className="lbm-btn lbm-btn-primary" onClick={() => onNavigate('reports')}>生成项目周报</button>
        </div>
      </header>

      {reasons.length > 0 ? (
        <div className="lbm-warning lbm-mt">
          关注原因：{reasons.join('；')}
        </div>
      ) : null}

      <div className="lbm-stat-grid lbm-mt">
        <div className="lbm-stat">
          <div className="lbm-stat-label">总体进度</div>
          <div className="lbm-stat-value">{project.progress}%</div>
          <div className="lbm-stat-hint">计划 {project.plannedProgress}% · 偏差 {project.progress - project.plannedProgress >= 0 ? '+' : ''}{project.progress - project.plannedProgress}%</div>
        </div>
        <div className="lbm-stat">
          <div className="lbm-stat-label">合同 / 已回款</div>
          <div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(project.contractAmount)}</div>
          <div className="lbm-stat-hint">已回 {formatWan(metrics.contract.received)} · 回款率 {metrics.contract.rate}%</div>
        </div>
        <div className="lbm-stat">
          <div className="lbm-stat-label">应收未收</div>
          <div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(metrics.contract.receivable)}</div>
          <div className="lbm-stat-hint">逾期未收 {formatWan(metrics.contract.overdueAmount)}</div>
        </div>
        <div className="lbm-stat">
          <div className="lbm-stat-label">成本预算 / 实际</div>
          <div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(metrics.cost.actual)}</div>
          <div className="lbm-stat-hint">预算 {formatWan(metrics.cost.budget)} · 执行率 {metrics.cost.execution}%</div>
        </div>
        <div className="lbm-stat">
          <div className="lbm-stat-label">预计毛利</div>
          <div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(metrics.grossProfit)}</div>
          <div className="lbm-stat-hint">预计毛利率 {metrics.costVarianceRate}%（合同-预算）</div>
        </div>
        <div className="lbm-stat">
          <div className="lbm-stat-label">里程碑</div>
          <div className="lbm-stat-value">{metrics.milestoneDone}/{metrics.milestoneCount}</div>
          <div className="lbm-stat-hint">逾期 {metrics.overdueMilestones} 个</div>
        </div>
        <div className="lbm-stat">
          <div className="lbm-stat-label">高风险</div>
          <div className="lbm-stat-value">{metrics.highRisks}</div>
          <div className="lbm-stat-hint">未关闭 {metrics.openRisks} 项</div>
        </div>
        <div className="lbm-stat">
          <div className="lbm-stat-label">行动项</div>
          <div className="lbm-stat-value">{metrics.openActions}</div>
          <div className="lbm-stat-hint">逾期 {metrics.overdueActions} 项</div>
        </div>
      </div>

      <div className="lbm-cols lbm-mt">
        <div className="lbm-card">
          <h3>里程碑时间线</h3>
          {projectMilestones.length === 0 ? <Empty text="暂无里程碑" /> : (
            <div className="lbm-timeline">
              {projectMilestones.map(item => (
                <div key={item.id} className="lbm-timeline-item">
                  <span className={`lbm-timeline-dot is-${item.status}`} />
                  <div className="lbm-list-item-main">
                    <div>
                      <div className="lbm-timeline-title">{item.name} <MilestoneTag milestone={item} /></div>
                      <div className="lbm-timeline-meta">
                        计划 {item.planDate}{item.actualDate ? ` · 实际 ${item.actualDate}` : ''} · 进度 {item.progress}%
                      </div>
                    </div>
                    <span className="lbm-small lbm-dim">{item.type}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lbm-card">
          <h3>合同回款</h3>
          <div className="lbm-inline lbm-mb">
            <ProgressBar value={metrics.contract.rate} />
          </div>
          <div className="lbm-kpi-mini lbm-mt">
            <span className="lbm-kpi-mini-label">应收未收 {formatWan(metrics.contract.receivable)} · 逾期未收 {formatWan(metrics.contract.overdueAmount)}</span>
          </div>
          {projectPayments.length === 0 ? <Empty text="没有逾期或部分回款节点" /> : projectPayments.map(payment => (
            <div key={payment.id} className="lbm-payment-node">
              <div>
                <div className="lbm-payment-name">{payment.name} <PaymentTag payment={payment} /></div>
                <div className="lbm-payment-meta">{payment.contractName} · 应收 {payment.dueDate} · 未收 {formatWan(payment.amount - payment.receivedAmount)}</div>
              </div>
              <span className="lbm-strong">{formatWan(payment.amount)}</span>
            </div>
          ))}
          <div className="lbm-inline lbm-mt">
            <button type="button" className="lbm-btn lbm-btn-small" onClick={() => onNavigate('contracts')}>查看合同台账</button>
          </div>
        </div>
      </div>

      <div className="lbm-cols lbm-mt">
        <div className="lbm-card">
          <div className="lbm-announce-head">
            <h3>风险与问题（{projectRisks.length}）</h3>
            <button type="button" className="lbm-btn-link" onClick={() => onNavigate('risks')}>全部</button>
          </div>
          {projectRisks.length === 0 ? <Empty text="无未关闭风险" /> : projectRisks.slice(0, 4).map(risk => (
            <div key={risk.id} className={`lbm-alert is-${risk.level === 'high' ? 'high' : risk.level === 'medium' ? 'medium' : 'low'}`}>
              <div>
                <div className="lbm-alert-title">{risk.title} <RiskTag risk={risk} /></div>
                <div className="lbm-alert-detail">{risk.description} · {risk.owner} · {risk.dueDate}</div>
              </div>
              <span className="lbm-alert-date">P{risk.probability}×I{risk.impact}</span>
            </div>
          ))}
        </div>

        <div className="lbm-card">
          <div className="lbm-announce-head">
            <h3>会议与行动项</h3>
            <button type="button" className="lbm-btn-link" onClick={() => onNavigate('meetings')}>全部</button>
          </div>
          {projectMeetings.length === 0 ? <Empty text="暂无会议" /> : projectMeetings.slice(-2).reverse().map(meeting => (
            <div key={meeting.id} className="lbm-list-item">
              <div className="lbm-timeline-title">{meeting.title} <Tag tone="info">{meeting.type}</Tag></div>
              <div className="lbm-timeline-meta">{meeting.date} · {meeting.attendees}</div>
              <div className="lbm-small lbm-dim" style={{ marginTop: 3 }}>决议：{meeting.decisions}</div>
            </div>
          ))}
          <div className="lbm-list-item">
            <div className="lbm-small lbm-dim">
              未完成行动项 {projectActions.filter(item => item.status !== 'done').length} 项，逾期 {projectActions.filter(item => item.status === 'overdue').length} 项
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// 项目档案
// ---------------------------------------------------------------------------

export function ProjectsView({ onSelectProject }: ViewProps) {
  return (
    <section className="lbm-section">
      <SectionHeader
        title="项目档案"
        description="演示版内置 3 个虚构项目，点击可进入单项目驾驶舱"
      />
      <div className="lbm-grid-3">
        {projects.map((project) => {
          const metrics = projectMetrics(project)
          return (
            <div key={project.id} className="lbm-card">
              <div className="lbm-project-header">
                <div>
                  <h3 style={{ margin: 0 }}>{project.name}</h3>
                  <div className="lbm-project-meta">{project.code} · {project.manager}</div>
                </div>
                <HealthPill health={project.health} />
              </div>
              <div className="lbm-inline lbm-mt">
                <span className="lbm-small lbm-dim">{project.stage}</span>
              </div>
              <div className="lbm-small lbm-dim" style={{ marginTop: 6 }}>{project.summary}</div>
              <div className="lbm-divider" />
              <div className="lbm-grid-2">
                <div className="lbm-kpi-mini">
                  <span className="lbm-kpi-mini-value">{project.progress}%</span>
                  <span className="lbm-kpi-mini-label">总体进度 / 计划 {project.plannedProgress}%</span>
                </div>
                <div className="lbm-kpi-mini">
                  <span className="lbm-kpi-mini-value">{metrics.contract.rate}%</span>
                  <span className="lbm-kpi-mini-label">回款率</span>
                </div>
                <div className="lbm-kpi-mini">
                  <span className="lbm-kpi-mini-value">{formatWan(project.contractAmount)}</span>
                  <span className="lbm-kpi-mini-label">合同额</span>
                </div>
                <div className="lbm-kpi-mini">
                  <span className="lbm-kpi-mini-value">{metrics.highRisks} 项</span>
                  <span className="lbm-kpi-mini-label">未关闭高风险</span>
                </div>
              </div>
              <div className="lbm-inline lbm-mt">
                <button type="button" className="lbm-btn lbm-btn-primary" onClick={() => onSelectProject(project.id)}>进入驾驶舱</button>
                <span className="lbm-small lbm-dim">工期 {project.startDate} ~ {project.endDate}</span>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// 进度与里程碑
// ---------------------------------------------------------------------------

export function MilestonesView({ selectedProjectId }: ViewProps) {
  const list = selectedProjectId ? milestones.filter(item => item.projectId === selectedProjectId) : milestones
  const overdue = list.filter(item => item.status === 'overdue').length
  const done = list.filter(item => item.status === 'done').length
  return (
    <section className="lbm-section">
      <SectionHeader
        title="进度与里程碑"
        description={selectedProjectId ? `${projectById(selectedProjectId)?.name}：共 ${list.length} 个节点，已完成 ${done}，逾期 ${overdue}` : `全部项目：共 ${list.length} 个节点，已完成 ${done}，逾期 ${overdue}`}
      />
      {list.length === 0 ? <Empty text="暂无里程碑" /> : (
        <table className="lbm-table">
          <thead>
            <tr>
              <th>项目</th>
              <th>里程碑</th>
              <th>类型</th>
              <th>计划 / 实际</th>
              <th>进度</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            {list.map(item => (
              <tr key={item.id}>
                <td><ProjectLabel id={item.projectId} /></td>
                <td><div className="lbm-cell-main">{item.name}</div></td>
                <td><Tag tone="info">{item.type}</Tag></td>
                <td className="lbm-small lbm-nowrap">计划 {item.planDate}<br />实际 {item.actualDate || '—'}</td>
                <td style={{ minWidth: 140 }}><ProgressBar value={item.progress} /></td>
                <td><MilestoneTag milestone={item} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// 合同回款
// ---------------------------------------------------------------------------

export function ContractsView({ selectedProjectId }: ViewProps) {
  const list = selectedProjectId ? contracts.filter(item => item.projectId === selectedProjectId) : contracts
  const stats = contractStats(selectedProjectId)
  return (
    <section className="lbm-section">
      <SectionHeader
        title="合同与回款"
        description="合同台账、付款节点和逾期提醒（演示数据）"
      />
      <div className="lbm-stat-grid">
        <div className="lbm-stat"><div className="lbm-stat-label">合同总额</div><div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(stats.total)}</div><div className="lbm-stat-hint">{list.length} 份合同</div></div>
        <div className="lbm-stat"><div className="lbm-stat-label">已回款</div><div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(stats.received)}</div><div className="lbm-stat-hint">回款率 {stats.rate}%</div></div>
        <div className="lbm-stat"><div className="lbm-stat-label">应收未收</div><div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(stats.receivable)}</div><div className="lbm-stat-hint">按合同额 - 已回款</div></div>
        <div className="lbm-stat"><div className="lbm-stat-label">逾期未收</div><div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(stats.overdueAmount)}</div><div className="lbm-stat-hint">{stats.overdueCount} 个节点逾期</div></div>
      </div>

      {list.length === 0 ? <Empty text="暂无合同" /> : list.map(contract => (
        <div key={contract.id} className="lbm-card lbm-mt">
          <div className="lbm-list-item-main">
            <div>
              <div className="lbm-strong">{contract.name} <Tag tone="info">{CONTRACT_TYPE_LABELS[contract.type]}</Tag></div>
              <div className="lbm-small lbm-dim">{contract.code} · 对方单位 {contract.counterparty} · 签订 {contract.signedDate} · 负责人 {contract.owner}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="lbm-strong">{formatWan(contract.amount)}</div>
              <div className="lbm-small lbm-dim">{contract.status}</div>
            </div>
          </div>
          <div className="lbm-divider" />
          {contract.payments.map(payment => (
            <div key={payment.id} className="lbm-payment-node">
              <div>
                <div className="lbm-payment-name">{payment.name} <PaymentTag payment={payment} /></div>
                <div className="lbm-payment-meta">应收日期 {payment.dueDate}{payment.receivedDate ? ` · 实收 ${payment.receivedDate}` : ''}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="lbm-strong">{formatWan(payment.receivedAmount)} / {formatWan(payment.amount)}</div>
                <div className="lbm-small lbm-dim">未收 {formatWan(Math.max(0, payment.amount - payment.receivedAmount))}</div>
              </div>
            </div>
          ))}
        </div>
      ))}
    </section>
  )
}

// ---------------------------------------------------------------------------
// 成本
// ---------------------------------------------------------------------------

export function CostsView({ selectedProjectId }: ViewProps) {
  const list = selectedProjectId ? costs.filter(item => item.projectId === selectedProjectId) : costs
  const stats = costStats(selectedProjectId)
  const project = selectedProjectId ? projectById(selectedProjectId) : null
  const ownerContracts = project ? contracts.filter(item => item.projectId === project.id && item.type === 'owner') : []
  const ownerAmount = ownerContracts.reduce((sum, item) => sum + item.amount, 0)
  const gross = ownerAmount - stats.budget
  return (
    <section className="lbm-section">
      <SectionHeader
        title="成本"
        description="按成本类别跟踪预算、实际和承诺金额（演示数据）"
      />
      <div className="lbm-stat-grid">
        <div className="lbm-stat"><div className="lbm-stat-label">成本预算</div><div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(stats.budget)}</div></div>
        <div className="lbm-stat"><div className="lbm-stat-label">实际成本</div><div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(stats.actual)}</div><div className="lbm-stat-hint">执行率 {stats.execution}%</div></div>
        <div className="lbm-stat"><div className="lbm-stat-label">已承诺</div><div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(stats.committed)}</div><div className="lbm-stat-hint">已签合同/已下单</div></div>
        <div className="lbm-stat"><div className="lbm-stat-label">成本偏差</div><div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(stats.variance)}</div><div className="lbm-stat-hint">预算 - 实际</div></div>
        {project ? <div className="lbm-stat"><div className="lbm-stat-label">预计毛利</div><div className="lbm-stat-value" style={{ fontSize: 20 }}>{formatWan(gross)}</div><div className="lbm-stat-hint">业主合同额 - 成本预算</div></div> : null}
      </div>

      {list.length === 0 ? <Empty text="暂无成本数据" /> : (
        <table className="lbm-table lbm-mt">
          <thead>
            <tr>
              <th>项目</th>
              <th>类别</th>
              <th>成本科目</th>
              <th>预算</th>
              <th>实际</th>
              <th>承诺</th>
              <th>预算执行率</th>
            </tr>
          </thead>
          <tbody>
            {list.map(item => (
              <tr key={item.id}>
                <td><ProjectLabel id={item.projectId} /></td>
                <td><Tag tone="info">{COST_LABELS[item.category]}</Tag></td>
                <td><div className="lbm-cell-main">{item.name}</div></td>
                <td>{formatWan(item.budget)}</td>
                <td>{formatWan(item.actual)}</td>
                <td>{formatWan(item.committed)}</td>
                <td style={{ minWidth: 140 }}><ProgressBar value={item.budget > 0 ? (item.actual / item.budget) * 100 : 0} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// 风险与问题
// ---------------------------------------------------------------------------

export function RisksView({ selectedProjectId }: ViewProps) {
  const [levelFilter, setLevelFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('open')
  const list = risks.filter((risk) => {
    if (selectedProjectId && risk.projectId !== selectedProjectId) return false
    if (levelFilter !== 'all' && risk.level !== levelFilter) return false
    if (statusFilter === 'unclosed' && risk.status === 'closed') return false
    if (statusFilter !== 'all' && statusFilter !== 'unclosed' && risk.status !== statusFilter) return false
    return true
  })
  const counts = {
    high: risks.filter(risk => (!selectedProjectId || risk.projectId === selectedProjectId) && risk.level === 'high' && risk.status !== 'closed').length,
    medium: risks.filter(risk => (!selectedProjectId || risk.projectId === selectedProjectId) && risk.level === 'medium' && risk.status !== 'closed').length,
    low: risks.filter(risk => (!selectedProjectId || risk.projectId === selectedProjectId) && risk.level === 'low' && risk.status !== 'closed').length,
  }

  return (
    <section className="lbm-section">
      <SectionHeader
        title="风险与问题"
        description={`高风险 ${counts.high} · 中风险 ${counts.medium} · 低风险 ${counts.low}`}
      />
      <div className="lbm-toolbar">
        <select className="lbm-select" value={levelFilter} onChange={event => setLevelFilter(event.target.value)}>
          <option value="all">全部等级</option>
          <option value="high">高风险</option>
          <option value="medium">中风险</option>
          <option value="low">低风险</option>
        </select>
        <select className="lbm-select" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="unclosed">未关闭</option>
          <option value="open">待处理</option>
          <option value="mitigating">应对中</option>
          <option value="closed">已关闭</option>
          <option value="all">全部状态</option>
        </select>
        <span className="lbm-small lbm-dim">共 {list.length} 条</span>
      </div>
      {list.length === 0 ? <Empty text="没有符合条件的风险" /> : (
        <table className="lbm-table">
          <thead>
            <tr>
              <th>项目</th>
              <th>类型 / 分类</th>
              <th>风险 / 问题</th>
              <th>概率×影响</th>
              <th>等级</th>
              <th>责任人 / 期限</th>
              <th>状态</th>
              <th>应对措施</th>
            </tr>
          </thead>
          <tbody>
            {list.map(risk => (
              <tr key={risk.id}>
                <td><ProjectLabel id={risk.projectId} /></td>
                <td>
                  <Tag tone={risk.kind === 'risk' ? 'warn' : risk.kind === 'issue' ? 'info' : 'muted'}>{RISK_KIND_LABELS[risk.kind]}</Tag>{' '}
                  <Tag tone="muted">{RISK_CATEGORY_LABELS[risk.category]}</Tag>
                </td>
                <td>
                  <div className="lbm-cell-main">{risk.title}</div>
                  <div className="lbm-small lbm-dim">{risk.description}</div>
                </td>
                <td className="lbm-risk-score">P{risk.probability} × I{risk.impact} = {riskScore(risk.probability, risk.impact)}</td>
                <td><RiskTag risk={risk} /></td>
                <td>
                  <div>{risk.owner}</div>
                  <div className="lbm-small lbm-dim">{risk.dueDate}</div>
                </td>
                <td><Tag tone={risk.status === 'closed' ? 'ok' : risk.status === 'mitigating' ? 'warn' : 'bad'}>{RISK_STATUS_LABELS[risk.status]}</Tag></td>
                <td className="lbm-small">{risk.mitigation}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// 会议与行动项
// ---------------------------------------------------------------------------

export function MeetingsView({ selectedProjectId }: ViewProps) {
  const [tab, setTab] = useState<'meetings' | 'actions'>('meetings')
  const projectMeetings = meetings.filter(item => !selectedProjectId || item.projectId === selectedProjectId)
  const projectActions = actions.filter(item => !selectedProjectId || item.projectId === selectedProjectId)

  return (
    <section className="lbm-section">
      <SectionHeader
        title="会议纪要与行动项"
        description="会议决议自动拆成行动项，逾期行动项在总览和驾驶舱提醒"
        actions={(
          <div className="lbm-tabs">
            <button type="button" className={`lbm-tab${tab === 'meetings' ? ' is-active' : ''}`} onClick={() => setTab('meetings')}>会议纪要（{projectMeetings.length}）</button>
            <button type="button" className={`lbm-tab${tab === 'actions' ? ' is-active' : ''}`} onClick={() => setTab('actions')}>行动项（{projectActions.length}）</button>
          </div>
        )}
      />

      {tab === 'meetings' ? (
        projectMeetings.length === 0 ? <Empty text="暂无会议纪要" /> : projectMeetings.map(meeting => (
          <div key={meeting.id} className="lbm-card lbm-mt">
            <div className="lbm-list-item-main">
              <div>
                <div className="lbm-strong">{meeting.title} <Tag tone="info">{meeting.type}</Tag></div>
                <div className="lbm-small lbm-dim"><ProjectLabel id={meeting.projectId} /> · {meeting.date} · 参会人：{meeting.attendees}</div>
              </div>
            </div>
            <div className="lbm-divider" />
            <div className="lbm-small"><span className="lbm-strong">会议内容：</span>{meeting.content}</div>
            <div className="lbm-small lbm-mt"><span className="lbm-strong">决议事项：</span>{meeting.decisions}</div>
            {(meeting.actions?.length ?? 0) > 0 ? (
              <div className="lbm-mt">
                <div className="lbm-field-label">行动项</div>
                {meeting.actions?.map(action => (
                  <div key={action.id} className="lbm-timeline-item" style={{ paddingLeft: 0 }}>
                    <div className="lbm-list-item-main">
                      <div>
                        <div className="lbm-timeline-title">{action.title} <ActionTag status={action.status} /></div>
                        <div className="lbm-timeline-meta">责任人 {action.owner} · 截止 {action.dueDate}{action.result ? ` · ${action.result}` : ''}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ))
      ) : (
        <table className="lbm-table">
          <thead>
            <tr>
              <th>项目</th>
              <th>行动项</th>
              <th>责任人</th>
              <th>截止日期</th>
              <th>状态</th>
              <th>完成情况</th>
            </tr>
          </thead>
          <tbody>
            {projectActions.map(action => (
              <tr key={action.id}>
                <td><ProjectLabel id={action.projectId} /></td>
                <td><div className="lbm-cell-main">{action.title}</div></td>
                <td>{action.owner}</td>
                <td className="lbm-nowrap">{action.dueDate}</td>
                <td><ActionTag status={action.status} /></td>
                <td className="lbm-small">{action.result || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// 周报 / 月报
// ---------------------------------------------------------------------------

function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => false)
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.append(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return Promise.resolve(ok)
  } catch {
    return Promise.resolve(false)
  }
}

export function ReportsView({ selectedProjectId, notify }: ViewProps) {
  const [projectId, setProjectId] = useState(selectedProjectId ?? '')
  const [type, setType] = useState<'weekly' | 'monthly'>('weekly')
  const [period, setPeriod] = useState(periodText('weekly'))
  const [content, setContent] = useState(() => generateReport(selectedProjectId, 'weekly', periodText('weekly')))
  const [history, setHistory] = useState<ReportRecord[]>(() => [...reportHistory])

  useEffect(() => {
    setProjectId(selectedProjectId ?? '')
    const nextPeriod = periodText(type)
    setPeriod(nextPeriod)
    setContent(generateReport(selectedProjectId, type, nextPeriod))
  }, [selectedProjectId])

  function generate(): void {
    const next = generateReport(projectId || null, type, period)
    setContent(next)
    const title = `${projectId ? projectById(projectId)?.name ?? '' : '全部项目'}${type === 'weekly' ? '周报' : '月报'}`
    setHistory(current => [{
      id: `rep-${Date.now()}`,
      projectId,
      type,
      period,
      title: `${title}（${period}）`,
      content: next,
      createdAt: new Date().toLocaleString('zh-CN', { hour12: false }),
    }, ...current])
    notify('已根据当前演示数据生成报告，可直接修改或复制')
  }

  async function handleCopy(): Promise<void> {
    const ok = await copyToClipboard(content)
    notify(ok ? '报告内容已复制' : '复制失败，请手动全选复制')
  }

  function handleDownload(): void {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${projectId ? projectById(projectId)?.code ?? 'project' : 'portfolio'}-${type}-${period.replace(/[^\w-]+/g, '_')}.md`
    link.click()
    URL.revokeObjectURL(url)
    notify('已下载 Markdown 报告')
  }

  return (
    <section className="lbm-section">
      <SectionHeader
        title="周报 / 月报"
        description="自动汇总项目进度、回款成本、风险问题、会议行动，生成可编辑的 Markdown 报告"
      />

      <div className="lbm-card">
        <div className="lbm-toolbar" style={{ marginBottom: 0 }}>
          <select
            className="lbm-select"
            value={projectId}
            onChange={(event) => {
              const next = event.target.value
              setProjectId(next)
              setContent(generateReport(next || null, type, period))
            }}
          >
            <option value="">全部项目</option>
            {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
          <select
            className="lbm-select"
            value={type}
            onChange={(event) => {
              const next = event.target.value as 'weekly' | 'monthly'
              setType(next)
              const nextPeriod = periodText(next)
              setPeriod(nextPeriod)
              setContent(generateReport(projectId || null, next, nextPeriod))
            }}
          >
            <option value="weekly">周报</option>
            <option value="monthly">月报</option>
          </select>
          <input className="lbm-input" style={{ maxWidth: 220 }} value={period} onChange={event => setPeriod(event.target.value)} />
          <button type="button" className="lbm-btn lbm-btn-primary" onClick={generate}>生成报告</button>
          <button type="button" className="lbm-btn" onClick={() => { void handleCopy() }}>复制</button>
          <button type="button" className="lbm-btn" onClick={handleDownload}>下载 .md</button>
        </div>
      </div>

      <div className="lbm-card lbm-mt">
        <h3>报告预览（可编辑）</h3>
        <textarea className="lbm-textarea lbm-report-text" value={content} onChange={event => setContent(event.target.value)} />
      </div>

      <div className="lbm-card lbm-mt">
        <h3>报告历史（演示）</h3>
        {history.length === 0 ? <Empty text="暂无历史" /> : (
          <div className="lbm-report-history">
            {history.map(item => (
              <div key={item.id} className="lbm-report-item">
                <div>
                  <div className="lbm-strong">{item.title || `${item.type === 'weekly' ? '周报' : '月报'} ${item.period}`}</div>
                  <div className="lbm-small lbm-dim">{item.createdAt}</div>
                </div>
                <button type="button" className="lbm-btn lbm-btn-small" onClick={() => { setProjectId(item.projectId); setType(item.type); setPeriod(item.period); setContent(item.content) }}>查看</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// 演示说明
// ---------------------------------------------------------------------------

export function GuideView({ onSelectProject, onNavigate }: ViewProps) {
  return (
    <section className="lbm-section">
      <SectionHeader
        title="演示说明"
        description="项目经理工作台（演示版）使用内置虚构数据，不读取生产/安监/流程工作台，也不写本机文件"
      />
      <div className="lbm-card">
        <h3>推荐演示动线（约 5 分钟）</h3>
        <ol className="lbm-steps">
          <li><strong>组合总览</strong>：展示 3 个项目、合同/回款/成本/高风险，红黄绿健康度；点击红色项目「江宁智能制造产业园」。</li>
          <li><strong>单项目驾驶舱</strong>：看里程碑、逾期回款、高风险、行动项，并指出「关注原因」由规则自动生成。</li>
          <li><strong>合同回款</strong>：展示业主合同节点逾期未收、分包合同付款节点。</li>
          <li><strong>成本</strong>：展示预算/实际/承诺和预计毛利，解释成本执行高于进度节奏的风险。</li>
          <li><strong>风险与问题</strong>：展示概率×影响评分、责任人和应对措施。</li>
          <li><strong>会议与行动项</strong>：展示会议决议自动拆成行动项、逾期行动项高亮。</li>
          <li><strong>周报/月报</strong>：点击「生成报告」，预览自动汇总的项目周报，支持编辑、复制、下载。</li>
        </ol>
        <div className="lbm-inline lbm-mt">
          <button type="button" className="lbm-btn lbm-btn-primary" onClick={() => { onSelectProject(null); onNavigate('overview') }}>回到组合总览开始</button>
          <button type="button" className="lbm-btn" onClick={() => { onSelectProject('p3'); onNavigate('overview') }}>直接看红色预警项目</button>
        </div>
      </div>
      <div className="lbm-card">
        <h3>演示数据范围</h3>
        <ul className="lbm-list">
          <li className="lbm-list-item lbm-small">3 个虚构项目：云汉科创中心（绿）、滨江商务区 A 地块（黄）、江宁智能制造产业园（红）。</li>
          <li className="lbm-list-item lbm-small">13 个里程碑、6 份合同及回款节点、15 条成本、12 条风险/问题、6 场会议、11 条行动项。</li>
          <li className="lbm-list-item lbm-small">所有金额、单位、人名均为演示虚构；不涉及真实经营数据。</li>
        </ul>
      </div>
    </section>
  )
}