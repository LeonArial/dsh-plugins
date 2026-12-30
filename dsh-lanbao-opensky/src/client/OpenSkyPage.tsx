import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { ApiRequestError, getJson, postJson } from './api.ts'
import { GuideView } from './GuideView.tsx'
import {
  BrandMark,
  IconCopy,
  IconPlay,
  IconRefresh,
  IconShield,
  IconStop,
} from './icons.tsx'
import { SettingsPanel } from './SettingsPanel.tsx'
import type {
  ApprovalRecord,
  InstallRuntimeResponse,
  JobEvent,
  JobResponse,
  JobView,
  RunResponse,
  SettingsDraft,
  SettingsResponse,
  SettingsView,
  StateResponse,
} from './types.ts'
import {
  eventStepNames,
  formatClock,
  friendlyError,
  markEventText,
  providerLabel,
  providerSummary,
} from './utils.ts'

type Tab = 'console' | 'settings' | 'guide'

const QUICK_COMMANDS: Array<{ label: string; command: string }> = [
  { label: '打开下载文件夹', command: 'open downloads' },
  { label: '打开 Finder', command: 'open finder' },
  { label: '打开 Safari', command: 'open browser' },
  { label: '向下滚动', command: 'scroll down' },
  { label: '向上滚动', command: 'scroll up' },
  { label: '标记测试', command: 'label OpenSky' },
]

const AI_EXAMPLES: string[] = [
  '看看当前屏幕上有什么，并告诉我下一步可以做什么',
  '在屏幕上找到浏览器，帮我打开一个新标签页',
  '打开下载文件夹，然后描述里面最新的文件',
]

function emptyDraft(): SettingsDraft {
  return {
    provider: 'auto',
    model: '',
    customBaseUrl: '',
    slow: false,
    runtimePath: '',
    apiKey: '',
    clearKey: false,
  }
}

function draftFromSettings(settings: SettingsView): SettingsDraft {
  return {
    provider: settings.provider,
    model: settings.model,
    customBaseUrl: settings.customBaseUrl,
    slow: settings.slow,
    runtimePath: settings.runtimePath,
    apiKey: '',
    clearKey: false,
  }
}

function compareJobs(a: JobView, b: JobView): number {
  const time = a.createdAt.localeCompare(b.createdAt)
  return time !== 0 ? time : a.id.localeCompare(b.id)
}

function mergeJobs(existing: JobView[], incoming: JobView[]): JobView[] {
  const map = new Map(existing.map(job => [job.id, job]))
  for (const job of incoming) map.set(job.id, job)
  return [...map.values()].sort(compareJobs)
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function statusText(status: JobView['status']): string {
  if (status === 'running') return '执行中'
  if (status === 'done') return '完成'
  if (status === 'error') return '失败'
  return '已取消'
}

function EventRow({ event }: { event: JobEvent }) {
  if (event.type === 'status') {
    const text = typeof event.text === 'string' ? event.text : ''
    if (!text) return null
    return (
      <div className="lbos-event is-status">
        <span className="lbos-event-dot" />
        <span className="lbos-event-text">{text}</span>
      </div>
    )
  }
  if (event.type === 'action') {
    const steps = eventStepNames(event)
    return (
      <div className="lbos-event is-action">
        <span className="lbos-event-dot" />
        <span className="lbos-event-text">
          <span className="lbos-muted">执行桌面动作：</span>
          {steps.length > 0
            ? steps.map((step, index) => (
              <span className="lbos-event-action-chip" key={`${step}-${index}`}>{step}</span>
            ))
            : <span className="lbos-event-action-chip">action</span>}
        </span>
      </div>
    )
  }
  if (event.type === 'mark') {
    return (
      <div className="lbos-event is-mark">
        <span className="lbos-event-dot" />
        <span className="lbos-event-text">{markEventText(event)}</span>
      </div>
    )
  }
  if (event.type === 'approval_result') {
    return (
      <div className="lbos-event is-approval">
        <span className="lbos-event-dot" />
        <span className="lbos-event-text">
          {event.allowed === true ? '已允许该批桌面操作' : '已拒绝该批桌面操作'}
        </span>
      </div>
    )
  }
  if (event.type === 'cancelled') {
    return (
      <div className="lbos-event is-status">
        <span className="lbos-event-dot" />
        <span className="lbos-event-text">任务已取消</span>
      </div>
    )
  }
  return null
}

function ApprovalCard({
  approval,
  busy,
  onApprove,
}: {
  approval: ApprovalRecord
  busy: boolean
  onApprove: (approvalId: string, allow: boolean) => void
}) {
  return (
    <div className="lbos-approval">
      <div className="lbos-approval-head">
        <IconShield size={15} />
        OpenSky 请求执行桌面操作
      </div>
      <div className="lbos-approval-steps">
        {approval.steps.length > 0 ? approval.steps.map((step, index) => (
          <div className="lbos-approval-step" key={`${step.action}-${step.summary}-${index}`}>
            <span className="lbos-approval-action">{step.action || 'action'}</span>
            <span className="lbos-approval-summary">{step.summary || step.action}</span>
          </div>
        )) : (
          <div className="lbos-approval-step">
            <span className="lbos-approval-action">action</span>
            <span className="lbos-approval-summary">未知桌面操作</span>
          </div>
        )}
      </div>
      <div className="lbos-approval-note">
        允许后请在 15 秒内切回目标窗口，OpenSky 会校验焦点与目标区域后才执行。
        拒绝不会向桌面发送任何输入。
      </div>
      <div className="lbos-approval-actions">
        <button
          type="button"
          className="lbos-btn lbos-btn-danger lbos-btn-sm"
          disabled={busy}
          onClick={() => onApprove(approval.id, false)}
        >
          拒绝
        </button>
        <button
          type="button"
          className="lbos-btn lbos-btn-primary lbos-btn-sm"
          disabled={busy}
          onClick={() => onApprove(approval.id, true)}
        >
          {busy ? '处理中…' : '允许执行'}
        </button>
      </div>
    </div>
  )
}

function JobCard({
  job,
  approvingId,
  onApprove,
  onCancel,
  onCopy,
}: {
  job: JobView
  approvingId: string
  onApprove: (jobId: string, approvalId: string, allow: boolean) => void
  onCancel: (jobId: string) => void
  onCopy: (text: string) => void
}) {
  const pending = job.approvals.filter(approval => approval.status === 'pending')
  const answer = job.answer.trim() === 'Done' ? '已完成' : job.answer
  const errorInfo = job.status === 'error' ? friendlyError(job.error) : null
  const visibleEvents = job.events.filter(event => (
    event.type === 'status'
    || event.type === 'action'
    || event.type === 'mark'
    || event.type === 'approval_result'
    || event.type === 'cancelled'
  ))

  return (
    <div className="lbos-msg-user">
      <div className="lbos-msg-user-bubble">{job.request}</div>
      <span className="lbos-msg-time">{formatClock(job.createdAt)}</span>
      <article className="lbos-job" style={{ width: '100%' }}>
        <header className="lbos-job-head">
          <span className="lbos-job-role">OpenSky</span>
          <span className={`lbos-job-status is-${job.status}`}>
            {job.status === 'running' ? <span className="lbos-spinner" /> : null}
            {statusText(job.status)}
          </span>
          <span className="lbos-tag">{providerLabel(job.provider)}</span>
          <span className="lbos-job-meta">
            {formatClock(job.finishedAt || job.createdAt)}
          </span>
          {job.status === 'running' ? (
            <button
              type="button"
              className="lbos-btn lbos-btn-danger lbos-btn-sm"
              onClick={() => onCancel(job.id)}
            >
              <IconStop size={10} /> 取消
            </button>
          ) : null}
        </header>

        {visibleEvents.length > 0 ? (
          <div className="lbos-timeline">
            {visibleEvents.map((event, index) => (
              <EventRow event={event} key={`${job.id}-${index}`} />
            ))}
          </div>
        ) : null}

        {job.status === 'running' && visibleEvents.length === 0 && pending.length === 0 ? (
          <div className="lbos-event is-status">
            <span className="lbos-event-dot" />
            <span className="lbos-event-text">正在启动 OpenSky…</span>
          </div>
        ) : null}

        {pending.map(approval => (
          <ApprovalCard
            key={approval.id}
            approval={approval}
            busy={approvingId === approval.id}
            onApprove={(approvalId, allow) => onApprove(job.id, approvalId, allow)}
          />
        ))}

        {answer ? (
          <div className="lbos-answer">
            <div className="lbos-answer-head">
              <span className="lbos-answer-label">OPEN SKY 回复</span>
              <button
                type="button"
                className="lbos-btn lbos-btn-ghost lbos-btn-sm"
                onClick={() => onCopy(answer)}
              >
                <IconCopy size={12} /> 复制
              </button>
            </div>
            <div className="lbos-answer-text">{answer}</div>
          </div>
        ) : null}

        {errorInfo ? (
          <div className="lbos-error-box">
            <div className="lbos-error-title">{errorInfo.title}</div>
            <div className="lbos-error-detail">{errorInfo.detail}</div>
          </div>
        ) : null}
      </article>
    </div>
  )
}

export function OpenSkyPage(_props: PropsRuntime<'main'>) {
  const [tab, setTab] = useState<Tab>('console')
  const [data, setData] = useState<StateResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [jobs, setJobs] = useState<JobView[]>([])
  const [activeJobId, setActiveJobId] = useState<string | null>(null)
  const [pollingId, setPollingId] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [slow, setSlow] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [approvingId, setApprovingId] = useState('')
  const [saving, setSaving] = useState(false)
  const [installing, setInstalling] = useState(false)
  const [draft, setDraft] = useState<SettingsDraft>(emptyDraft)
  const [toast, setToast] = useState<string | null>(null)

  const chatRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const toastTimer = useRef<number | null>(null)
  const shouldAutoScroll = useRef(true)

  const notify = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => {
      setToast(null)
      toastTimer.current = null
    }, 4200)
  }, [])

  useEffect(() => () => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
  }, [])

  function applyInitial(response: StateResponse): void {
    setData(response)
    setJobs(prev => (prev.length > 0 ? mergeJobs(prev, response.jobs) : [...response.jobs].sort(compareJobs)))
    setDraft(draftFromSettings(response.settings))
    setSlow(response.settings.slow)
    setActiveJobId(response.activeJobId)
    setPollingId(response.activeJobId)
  }

  useEffect(() => {
    let alive = true
    setLoading(true)
    getJson<StateResponse>('/state')
      .then((response) => {
        if (!alive) return
        applyInitial(response)
        setLoadError('')
        setLoading(false)
      })
      .catch((error) => {
        if (!alive) return
        setLoadError(errorText(error))
        setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  async function retryInitial(): Promise<void> {
    setLoading(true)
    setLoadError('')
    try {
      const response = await getJson<StateResponse>('/state')
      applyInitial(response)
    } catch (error) {
      setLoadError(errorText(error))
    } finally {
      setLoading(false)
    }
  }

  async function refreshState(syncDraft: boolean, quiet = false): Promise<void> {
    if (!quiet) setRefreshing(true)
    try {
      const response = await getJson<StateResponse>('/state')
      setData(response)
      setJobs(prev => mergeJobs(prev, response.jobs))
      if (syncDraft) {
        setDraft(draftFromSettings(response.settings))
        setSlow(response.settings.slow)
      }
      setActiveJobId(response.activeJobId)
      setPollingId(response.activeJobId)
      if (!quiet) notify('状态已刷新')
    } catch (error) {
      if (!quiet) notify(errorText(error))
    } finally {
      if (!quiet) setRefreshing(false)
    }
  }

  useEffect(() => {
    if (!pollingId) return
    let stopped = false
    let timer: number | undefined
    const tick = async () => {
      if (stopped) return
      try {
        const response = await getJson<JobResponse>(`/job?id=${encodeURIComponent(pollingId)}`)
        if (stopped) return
        setJobs(prev => mergeJobs(prev, [response.job]))
        if (response.job.status !== 'running') {
          stopped = true
          setPollingId(null)
          setActiveJobId(null)
          return
        }
      } catch (error) {
        if (error instanceof ApiRequestError && error.code === 'not_found') {
          stopped = true
          setPollingId(null)
          setActiveJobId(null)
          return
        }
      }
      if (!stopped) timer = window.setTimeout(() => { void tick() }, 350)
    }
    void tick()
    return () => {
      stopped = true
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [pollingId])

  const lastJob = jobs.length > 0 ? jobs[jobs.length - 1] : null
  const lastEventCount = lastJob
    ? lastJob.events.length + lastJob.approvals.length + (lastJob.answer ? 1 : 0) + (lastJob.error ? 1 : 0)
    : 0

  useEffect(() => {
    if (!shouldAutoScroll.current) return
    const element = chatRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [jobs.length, lastJob?.id, lastJob?.status, lastEventCount])

  const busy = activeJobId !== null || submitting
  const summary = useMemo(
    () => (data ? providerSummary(data.settings) : null),
    [data],
  )

  async function submitJob(textOverride?: string): Promise<void> {
    const text = (textOverride ?? input).trim()
    if (!text || busy || !data) return
    if (!data.runtime.ready) {
      notify('OpenSky 运行时未就绪，请先在「模型与权限」安装或重新检测。')
      setTab('settings')
      return
    }
    setSubmitting(true)
    try {
      const response = await postJson<RunResponse>('/run', { request: text, slow })
      setJobs(prev => mergeJobs(prev, [response.job]))
      shouldAutoScroll.current = true
      if (textOverride === undefined) setInput('')
      if (response.job.status === 'running') {
        setActiveJobId(response.job.id)
        setPollingId(response.job.id)
      } else {
        setActiveJobId(null)
        setPollingId(null)
      }
      if (response.job.status === 'error') notify('OpenSky 未能启动')
    } catch (error) {
      notify(errorText(error))
      if (error instanceof ApiRequestError && error.code === 'runtime_missing') setTab('settings')
    } finally {
      setSubmitting(false)
    }
  }

  async function cancelJob(jobId: string): Promise<void> {
    try {
      const response = await postJson<JobResponse>('/cancel', { jobId })
      setJobs(prev => mergeJobs(prev, [response.job]))
      setActiveJobId(null)
      setPollingId(null)
      notify('已取消任务')
    } catch (error) {
      notify(errorText(error))
    }
  }

  async function approveAction(jobId: string, approvalId: string, allow: boolean): Promise<void> {
    setApprovingId(approvalId)
    try {
      const response = await postJson<JobResponse>('/approve', { jobId, approvalId, allow })
      setJobs(prev => mergeJobs(prev, [response.job]))
      notify(allow ? '已允许该批操作，请在 15 秒内切回目标窗口' : '已拒绝该批操作，未向桌面发送输入')
    } catch (error) {
      notify(errorText(error))
    } finally {
      setApprovingId('')
    }
  }

  async function saveSettings(): Promise<void> {
    if (saving) return
    setSaving(true)
    try {
      const payload: Record<string, unknown> = {
        provider: draft.provider,
        model: draft.model,
        customBaseUrl: draft.customBaseUrl,
        slow: draft.slow,
        runtimePath: draft.runtimePath,
      }
      if (draft.apiKey.trim()) payload.apiKey = draft.apiKey.trim()
      if (draft.clearKey) payload.clearKey = true
      const response = await postJson<SettingsResponse>('/settings', payload)
      setData(prev => (prev ? { ...prev, settings: response.settings, runtime: response.runtime } : prev))
      setDraft(draftFromSettings(response.settings))
      setSlow(response.settings.slow)
      notify('设置已保存')
    } catch (error) {
      notify(errorText(error))
    } finally {
      setSaving(false)
    }
  }

  async function installRuntime(): Promise<void> {
    if (installing) return
    const repair = Boolean(data?.runtime.ready)
    setInstalling(true)
    notify(repair ? '正在修复 OpenSky 运行时依赖，请稍候…' : '正在下载并安装 OpenSky 运行时，可能需要 1–3 分钟…')
    try {
      const response = await postJson<InstallRuntimeResponse>('/runtime/install', { repair })
      setData(prev => (prev ? { ...prev, runtime: response.runtime } : prev))
      const steps = response.steps.length > 0 ? response.steps.join('；') : '运行时已就绪'
      notify(`运行时已就绪（${steps}）`)
      await refreshState(false, true)
    } catch (error) {
      notify(errorText(error))
    } finally {
      setInstalling(false)
    }
  }

  async function openApp(withSettings = false): Promise<void> {
    try {
      await postJson('/open-app', { settings: withSettings })
      notify(withSettings ? '已打开 OpenSky 桌面端设置' : '已启动 OpenSky 桌面端')
    } catch (error) {
      notify(errorText(error))
    }
  }

  async function openUrl(target: 'github' | 'releases' | 'readme' | 'license'): Promise<void> {
    try {
      await postJson('/open-url', { target })
    } catch (error) {
      notify(errorText(error))
    }
  }

  async function openPane(pane: 'accessibility' | 'screen' | 'microphone'): Promise<void> {
    try {
      await postJson('/open-pane', { pane })
      notify('已打开系统设置，请在列表中找到并勾选蓝宝')
    } catch (error) {
      notify(errorText(error))
    }
  }

  async function openFolder(target: 'runtime' | 'data'): Promise<void> {
    try {
      await postJson('/open-folder', { target })
    } catch (error) {
      notify(errorText(error))
    }
  }

  function copyText(text: string): void {
    navigator.clipboard.writeText(text).then(
      () => notify('已复制'),
      () => notify('复制失败，请手动选择文本复制'),
    )
  }

  function useExample(text: string): void {
    setInput(text)
    setTab('console')
    window.requestAnimationFrame(() => textareaRef.current?.focus())
  }

  if (loading) {
    return (
      <div className="lbos-root">
        <div className="lbos-loading">
          <span className="lbos-spinner" /> 正在连接 OpenSky 插件服务…
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="lbos-root">
        <main className="lbos-main">
          <div className="lbos-view">
            <div className="lbos-callout is-bad">
              <div>
                <div className="lbos-callout-title">无法读取 OpenSky 插件状态</div>
                <div className="lbos-callout-text">{loadError || '宿主服务没有返回数据'}</div>
              </div>
              <button type="button" className="lbos-btn lbos-btn-primary" onClick={() => { void retryInitial() }}>
                重试
              </button>
            </div>
          </div>
        </main>
      </div>
    )
  }

  const runtime = data.runtime
  const app = data.app
  const permissions = data.permissions
  const modelSummary = summary ?? providerSummary(data.settings)
  const desktopLocked = !runtime.ready
  const permissionText = permissions.platform !== 'darwin'
    ? '非 macOS，按系统提示授权'
    : permissions.screenRecording === true && permissions.accessibility === true
      ? '辅助功能 / 屏幕录制已授权'
      : permissions.screenRecording === null && permissions.accessibility === null
        ? '尚未检测'
        : `辅助功能${permissions.accessibility ? '已授权' : '未授权'} · 屏幕录制${permissions.screenRecording ? '已授权' : '未授权'}`

  return (
    <div className="lbos-root">
      <header className="lbos-top">
        <div className="lbos-title-wrap">
          <span className="lbos-mark"><BrandMark size={34} /></span>
          <div>
            <h1>OpenSky 桌面助手</h1>
            <p>开源桌面 AI Agent · 通过文本控制当前电脑，审批留在蓝宝界面</p>
          </div>
        </div>
        <div className="lbos-top-actions">
          <button
            type="button"
            className={`lbos-pill is-${runtime.ready ? 'ok' : 'bad'}`}
            title={runtime.path}
            onClick={() => setTab('settings')}
          >
            运行时 {runtime.ready ? (runtime.version ? `v${runtime.version}` : '已就绪') : '未就绪'}
          </button>
          <button
            type="button"
            className={`lbos-pill is-${app.installed ? 'ok' : 'muted'}`}
            title={app.installed ? app.path : '未安装 OpenSky 官方桌面端'}
            onClick={() => { void (app.installed ? openApp(false) : openUrl('releases')) }}
          >
            桌面端 {app.installed ? (app.version ? `v${app.version}` : '已安装') : '未安装'}
          </button>
          <button
            type="button"
            className={`lbos-pill is-${modelSummary.tone}`}
            title={modelSummary.detail}
            onClick={() => setTab('settings')}
          >
            模型 {modelSummary.label}{modelSummary.ok ? '' : '未配置'}
          </button>
          <button
            type="button"
            className="lbos-btn lbos-btn-ghost lbos-btn-icon"
            title="刷新状态"
            aria-label="刷新状态"
            disabled={refreshing}
            onClick={() => { void refreshState(false) }}
          >
            <IconRefresh size={15} />
          </button>
        </div>
      </header>

      <nav className="lbos-tabs" aria-label="OpenSky 功能">
        <button type="button" className={`lbos-tab${tab === 'console' ? ' is-active' : ''}`} onClick={() => setTab('console')}>
          控制台
        </button>
        <button type="button" className={`lbos-tab${tab === 'settings' ? ' is-active' : ''}`} onClick={() => setTab('settings')}>
          模型与权限
        </button>
        <button type="button" className={`lbos-tab${tab === 'guide' ? ' is-active' : ''}`} onClick={() => setTab('guide')}>
          使用说明
        </button>
      </nav>

      <main className="lbos-main">
        {tab === 'console' ? (
          <div className="lbos-view">
            {!runtime.ready ? (
              <div className="lbos-callout is-warn">
                <div>
                  <div className="lbos-callout-title">OpenSky 运行时未就绪</div>
                  <div className="lbos-callout-text">
                    当前缺少：{runtime.missing.join('、') || '运行时文件'}。可以先安装运行时，或到设置里指定已有 OpenSky 目录。
                  </div>
                </div>
                <button type="button" className="lbos-btn lbos-btn-primary" onClick={() => setTab('settings')}>
                  前往模型与权限
                </button>
              </div>
            ) : null}

            {runtime.ready && !modelSummary.ok ? (
              <div className="lbos-callout is-info">
                <div>
                  <div className="lbos-callout-title">模型服务还没配置完整</div>
                  <div className="lbos-callout-text">
                    本地快捷命令仍可使用；自然语言桌面控制需要先配置 Provider、模型和 API Key。当前：{modelSummary.label} · {modelSummary.detail}。
                  </div>
                </div>
                <button type="button" className="lbos-btn" onClick={() => setTab('settings')}>
                  配置模型
                </button>
              </div>
            ) : null}

            <div className="lbos-grid-console">
              <section className="lbos-console">
                <div
                  className="lbos-chat"
                  ref={chatRef}
                  onScroll={(event) => {
                    const element = event.currentTarget
                    shouldAutoScroll.current = element.scrollHeight - element.scrollTop - element.clientHeight < 90
                  }}
                >
                  {jobs.length === 0 ? (
                    <div className="lbos-welcome">
                      <span className="lbos-welcome-mark"><BrandMark size={34} /></span>
                      <h3>让 OpenSky 帮你操作当前桌面</h3>
                      <p>
                        输入一句指令，OpenSky 会截图理解当前屏幕、提出桌面操作，并在蓝宝里向你申请审批。
                        也可以先用无需模型的本地快捷命令试试链路。
                      </p>
                      <div className="lbos-welcome-steps">
                        <div className="lbos-welcome-step">
                          <b>1 · 本地命令</b>
                          <span>点击右侧「打开下载文件夹」或「向下滚动」，不需要模型。</span>
                        </div>
                        <div className="lbos-welcome-step">
                          <b>2 · 模型配置</b>
                          <span>在「模型与权限」选择 Provider 并填写支持视觉的模型与 Key。</span>
                        </div>
                        <div className="lbos-welcome-step">
                          <b>3 · 自然语言</b>
                          <span>输入「看看当前屏幕上有什么」，模型看屏后请求审批。</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    jobs.map(job => (
                      <JobCard
                        key={job.id}
                        job={job}
                        approvingId={approvingId}
                        onApprove={(jobId, approvalId, allow) => { void approveAction(jobId, approvalId, allow) }}
                        onCancel={(jobId) => { void cancelJob(jobId) }}
                        onCopy={copyText}
                      />
                    ))
                  )}
                </div>

                <div className="lbos-composer">
                  <div className="lbos-composer-box">
                    <textarea
                      ref={textareaRef}
                      className="lbos-textarea"
                      value={input}
                      onChange={event => setInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                          event.preventDefault()
                          if (!busy && input.trim() && runtime.ready) void submitJob()
                        }
                      }}
                      placeholder={
                        runtime.ready
                          ? '输入指令，例如：open downloads / scroll down / 看看当前屏幕上有什么…'
                          : 'OpenSky 运行时未就绪，请先到「模型与权限」安装'
                      }
                      disabled={submitting}
                      rows={2}
                    />
                    {activeJobId ? (
                      <button
                        type="button"
                        className="lbos-btn lbos-btn-danger lbos-send-btn"
                        onClick={() => { void cancelJob(activeJobId) }}
                      >
                        <IconStop size={12} /> 取消
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="lbos-btn lbos-btn-primary lbos-send-btn"
                        disabled={busy || !input.trim() || !runtime.ready}
                        onClick={() => { void submitJob() }}
                      >
                        <IconPlay size={12} /> {submitting ? '提交中…' : '执行'}
                      </button>
                    )}
                  </div>
                  <div className="lbos-composer-foot">
                    <span className="lbos-composer-hint">
                      Enter 发送 · Shift+Enter 换行 · 本地命令不调用模型；自然语言会截取当前主屏
                    </span>
                    <label className="lbos-check">
                      <input
                        type="checkbox"
                        checked={slow}
                        onChange={event => setSlow(event.target.checked)}
                      />
                      慢速移动指针
                    </label>
                  </div>
                </div>
              </section>

              <aside className="lbos-side">
                <section className="lbos-side-card">
                  <h3>运行状态</h3>
                  <div className="lbos-status-list">
                    <div className="lbos-status-row">
                      <span>运行时</span>
                      <span>
                        {runtime.ready
                          ? `v${runtime.version || '已就绪'} · 就绪`
                          : '未就绪'}
                      </span>
                    </div>
                    <div className="lbos-status-row">
                      <span>模型服务</span>
                      <span>{modelSummary.label} · {modelSummary.detail}</span>
                    </div>
                    <div className="lbos-status-row">
                      <span>系统权限</span>
                      <span>{permissionText}</span>
                    </div>
                    <div className="lbos-status-row">
                      <span>官方桌面端</span>
                      <span>{app.installed ? '已安装' : '未安装（语音/工作流需桌面端）'}</span>
                    </div>
                  </div>
                  <div className="lbos-form-actions" style={{ marginTop: 10 }}>
                    {app.installed ? (
                      <button
                        type="button"
                        className="lbos-btn lbos-btn-sm"
                        onClick={() => { void openApp(false) }}
                      >
                        启动桌面端
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="lbos-btn lbos-btn-sm"
                        onClick={() => { void openUrl('releases') }}
                      >
                        下载桌面端
                      </button>
                    )}
                    <button
                      type="button"
                      className="lbos-btn lbos-btn-ghost lbos-btn-sm"
                      onClick={() => setTab('settings')}
                    >
                      模型与权限
                    </button>
                  </div>
                </section>

                <section className="lbos-side-card">
                  <h3>本地快捷命令</h3>
                  <p className="lbos-side-note" style={{ marginTop: 0, marginBottom: 8 }}>
                    不需要模型，直接在当前桌面执行。会真实打开程序或滚动当前窗口。
                  </p>
                  <div className="lbos-quick-list">
                    {QUICK_COMMANDS.map(item => (
                      <button
                        key={item.command}
                        type="button"
                        className="lbos-quick-btn"
                        disabled={desktopLocked || busy}
                        onClick={() => { void submitJob(item.command) }}
                      >
                        <span>{item.label}</span>
                        <code>{item.command}</code>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="lbos-side-card">
                  <h3>AI 指令示例</h3>
                  <div className="lbos-chip-list">
                    {AI_EXAMPLES.map(text => (
                      <button
                        key={text}
                        type="button"
                        className="lbos-chip"
                        onClick={() => useExample(text)}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                  <p className="lbos-side-note">
                    需要先配置支持截图理解的视觉模型；点击示例只会填入输入框，不会自动执行。
                  </p>
                </section>
              </aside>
            </div>
          </div>
        ) : null}

        {tab === 'settings' ? (
          <SettingsPanel
            state={data}
            draft={draft}
            setDraft={setDraft}
            saving={saving}
            installing={installing}
            onSave={() => { void saveSettings() }}
            onRefresh={() => { void refreshState(true) }}
            onInstallRuntime={() => { void installRuntime() }}
            onOpenPane={(pane) => { void openPane(pane) }}
            onOpenApp={(withSettings) => { void openApp(withSettings) }}
            onOpenUrl={(target) => { void openUrl(target) }}
            onOpenFolder={(target) => { void openFolder(target) }}
          />
        ) : null}

        {tab === 'guide' ? (
          <GuideView
            onOpenUrl={(target) => { void openUrl(target) }}
            onOpenFolder={(target) => { void openFolder(target) }}
            onSwitchTab={(next) => setTab(next)}
          />
        ) : null}
      </main>

      {toast ? <div className="lbos-toast" role="status">{toast}</div> : null}
    </div>
  )
}