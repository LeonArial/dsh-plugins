import { useMemo, useState } from 'react'
import { buildAlerts, safetySummary, todayString } from '../../analytics.ts'
import type { Announcement } from '../../types.ts'
import type { ModuleProps } from '../views.ts'
import { applyResult } from '../views.ts'
import { Field, Modal, Tag, formatDate, todayText } from '../components.tsx'
import { deleteAnnouncement, saveAnnouncement } from '../api.ts'

export function Overview({ state, onState, notify, onNavigate }: ModuleProps) {
  const today = todayText()
  const summary = useMemo(() => safetySummary(state, today), [state, today])
  const alerts = useMemo(() => buildAlerts(state, today), [state, today])
  const [announcementOpen, setAnnouncementOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [pinned, setPinned] = useState(false)
  const [saving, setSaving] = useState(false)

  const announcements = [...state.announcements].sort((left, right) => {
    if (left.pinned !== right.pinned) return left.pinned ? -1 : 1
    return right.date.localeCompare(left.date)
  })
  const latest = announcements.slice(0, 2)

  async function handlePublish(): Promise<void> {
    if (!title.trim()) {
      notify('公告标题不能为空')
      return
    }
    setSaving(true)
    try {
      const result = await saveAnnouncement({ title: title.trim(), content: content.trim(), date: today, pinned })
      if (applyResult(result, { onState, notify }, '公告已发布')) {
        setTitle('')
        setContent('')
        setPinned(false)
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(announcement: Announcement): Promise<void> {
    if (!window.confirm(`删除公告「${announcement.title}」？`)) return
    const result = await deleteAnnouncement(announcement.id)
    applyResult(result, { onState, notify }, '公告已删除')
  }

  return (
    <section className="lbs-section">
      {state.warning ? <div className="lbs-warning">{state.warning}</div> : null}

      <div className="lbs-hero">
        <div className="lbs-hero-grid">
          <div className="lbs-hero-stat">
            <div className="lbs-hero-value">{summary.activeProjects}</div>
            <div className="lbs-hero-label">在建项目数</div>
          </div>
          <div className="lbs-hero-stat">
            <div className="lbs-hero-value">{summary.onSiteLabors}</div>
            <div className="lbs-hero-label">在场劳务人员数</div>
          </div>
          <div className="lbs-hero-stat">
            <div className="lbs-hero-value">{summary.examPassRate}%</div>
            <div className="lbs-hero-label">测评通过率</div>
          </div>
          <div className="lbs-hero-stat">
            <div className="lbs-hero-value">{summary.monthlyViolations}</div>
            <div className="lbs-hero-label">本月不良行为数</div>
          </div>
        </div>
      </div>

      <div className="lbs-card lbs-mt">
        <div className="lbs-announce-head">
          <h3>系统公告</h3>
          <button type="button" className="lbs-btn-link" onClick={() => setAnnouncementOpen(true)}>更多 ›</button>
        </div>
        {latest.length === 0 ? (
          <div className="lbs-announce-empty">暂无公告</div>
        ) : latest.map(announcement => (
          <div key={announcement.id} className="lbs-announce-item">
            <div className="lbs-announce-title">
              {announcement.pinned ? <Tag tone="warn">置顶</Tag> : null}
              {announcement.title}
              <span className="lbs-small lbs-dim" style={{ fontWeight: 400 }}>{formatDate(announcement.date)}</span>
            </div>
            <div className="lbs-announce-content">{announcement.content}</div>
          </div>
        ))}
      </div>

      <div className="lbs-card lbs-mt">
        <h3>功能服务</h3>
        <div className="lbs-service-grid">
          <button type="button" className="lbs-service-tile" onClick={() => onNavigate('flows')}>
            <span className="lbs-service-icon is-blue">
              流
              {summary.pendingFlows > 0 ? <span className="lbs-service-badge">{summary.pendingFlows}</span> : null}
            </span>
            <span className="lbs-service-label">流程中心</span>
          </button>
          <button type="button" className="lbs-service-tile" onClick={() => onNavigate('violations', 'new')}>
            <span className="lbs-service-icon is-orange">违</span>
            <span className="lbs-service-label">违章登记</span>
          </button>
          <button type="button" className="lbs-service-tile" onClick={() => onNavigate('violations')}>
            <span className="lbs-service-icon is-orange">台</span>
            <span className="lbs-service-label">违章台账</span>
          </button>
          <button type="button" className="lbs-service-tile" onClick={() => onNavigate('complaints')}>
            <span className="lbs-service-icon is-red">诉</span>
            <span className="lbs-service-label">投诉台账</span>
          </button>
          <button type="button" className="lbs-service-tile" onClick={() => onNavigate('labor')}>
            <span className="lbs-service-icon is-green">人</span>
            <span className="lbs-service-label">劳务人员</span>
          </button>
        </div>
      </div>

      <div className="lbs-card lbs-mt">
        <h3>现场管理</h3>
        <div className="lbs-manage-list">
          <button type="button" className="lbs-manage-row" onClick={() => onNavigate('violations', 'mine')}>
            <span className="lbs-manage-icon is-red">违</span>
            <span className="lbs-manage-main">
              <span className="lbs-manage-title">违章记录</span>
              <span className="lbs-manage-desc">查看我的违章记录</span>
            </span>
            <span className="lbs-manage-arrow">›</span>
          </button>
          <button type="button" className="lbs-manage-row" onClick={() => onNavigate('violations')}>
            <span className="lbs-manage-icon is-orange">账</span>
            <span className="lbs-manage-main">
              <span className="lbs-manage-title">违章明细台账</span>
              <span className="lbs-manage-desc">按项目 / 状态 / 日期筛选查询</span>
            </span>
            <span className="lbs-manage-arrow">›</span>
          </button>
          <button type="button" className="lbs-manage-row" onClick={() => onNavigate('complaints')}>
            <span className="lbs-manage-icon is-blue">诉</span>
            <span className="lbs-manage-main">
              <span className="lbs-manage-title">投诉台账</span>
              <span className="lbs-manage-desc">按项目 / 状态 / 日期筛选查询</span>
            </span>
            <span className="lbs-manage-arrow">›</span>
          </button>
          <button type="button" className="lbs-manage-row" onClick={() => onNavigate('labor')}>
            <span className="lbs-manage-icon is-green">劳</span>
            <span className="lbs-manage-main">
              <span className="lbs-manage-title">劳务人员列表</span>
              <span className="lbs-manage-desc">按姓名 / 工种 / 项目筛选查询，查看资质与体检</span>
            </span>
            <span className="lbs-manage-arrow">›</span>
          </button>
        </div>
      </div>

      {alerts.length > 0 ? (
        <div className="lbs-card lbs-mt">
          <div className="lbs-announce-head">
            <h3>重点关注（{alerts.length}）</h3>
            <button type="button" className="lbs-btn-link" onClick={() => onNavigate('labor')}>查看人员</button>
          </div>
          {alerts.slice(0, 5).map(alert => (
            <div key={alert.id} className={`lbs-alert is-${alert.severity}`}>
              <div>
                <div className="lbs-alert-title">{alert.title}</div>
                <div className="lbs-alert-detail">{alert.detail}</div>
              </div>
              <span className="lbs-alert-date">{formatDate(alert.dueDate)}</span>
            </div>
          ))}
          {alerts.length > 5 ? <div className="lbs-small lbs-dim">还有 {alerts.length - 5} 条提醒，进入对应模块查看。</div> : null}
        </div>
      ) : null}

      <Modal
        open={announcementOpen}
        title="系统公告"
        width={560}
        onClose={() => setAnnouncementOpen(false)}
        footer={<button type="button" className="lbs-btn" onClick={() => setAnnouncementOpen(false)}>关闭</button>}
      >
        <div className="lbs-fieldset">
          <div className="lbs-fieldset-title">发布新公告</div>
          <Field label="标题">
            <input className="lbs-input" value={title} onChange={event => setTitle(event.target.value)} placeholder="例如：冬季施工安全注意事项" />
          </Field>
          <Field label="内容">
            <textarea className="lbs-textarea" value={content} onChange={event => setContent(event.target.value)} />
          </Field>
          <label className="lbs-inline lbs-small" style={{ marginBottom: 8 }}>
            <input type="checkbox" checked={pinned} onChange={event => setPinned(event.target.checked)} />
            <span>置顶</span>
          </label>
          <button type="button" className="lbs-btn lbs-btn-primary" disabled={saving} onClick={() => { void handlePublish() }}>
            {saving ? '发布中…' : '发布公告'}
          </button>
        </div>

        {announcements.length === 0 ? <div className="lbs-empty">暂无公告</div> : announcements.map(announcement => (
          <div key={announcement.id} className="lbs-announce-item">
            <div className="lbs-list-item-main">
              <div>
                <div className="lbs-announce-title">
                  {announcement.pinned ? <Tag tone="warn">置顶</Tag> : null}
                  {announcement.title}
                  <span className="lbs-small lbs-dim" style={{ fontWeight: 400 }}>{announcement.date} · {announcement.author || '安监部'}</span>
                </div>
                <div className="lbs-announce-content">{announcement.content}</div>
              </div>
              <button type="button" className="lbs-btn lbs-btn-small lbs-btn-danger" onClick={() => { void handleDelete(announcement) }}>删除</button>
            </div>
          </div>
        ))}
      </Modal>
    </section>
  )
}