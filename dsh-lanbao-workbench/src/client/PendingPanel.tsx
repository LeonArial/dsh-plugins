import { useState } from 'react'
import type { BridgeStatus, PendingItem } from './api.ts'
import { OA_LOGIN_URL, OA_PENDING_URL } from './constants.ts'
import { copyText, openExternal } from './open.ts'

type PendingPanelProps = {
  status: BridgeStatus | null
  items: PendingItem[]
  loading: boolean
  error: string | null
  errorCode: string | null
  openingId: string | null
  processingId: string | null
  hasMore: boolean
  onRefresh: (force: boolean) => void
  onOpen: (item: PendingItem) => void
  onProcess: (item: PendingItem) => void
}

const SUB_STATE_LABELS: Record<string, string> = {
  pending: '待办',
  temporary: '暂存',
  retrieve: '取回',
  backed: '被退回',
  pause: '挂起',
  sender: '已发',
  revoke: '撤销',
  ready: '待发',
}

function formatTime(value: number | null): string {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return ''
  try {
    return new Date(value).toLocaleString('zh-CN', { hour12: false })
  } catch {
    return ''
  }
}

function connectionState(status: BridgeStatus | null): 'ok' | 'warn' | 'down' | 'loading' {
  if (!status) return 'loading'
  if (!status.bridgeUp) return 'down'
  return status.pluginConnected ? 'ok' : 'warn'
}

function statusLabel(status: BridgeStatus | null): string {
  if (!status) return '正在连接'
  if (!status.bridgeUp) return '内置桥未启动'
  return status.pluginConnected ? '待办已连接' : 'OA 助手未连接'
}

export function PendingPanel(props: PendingPanelProps) {
  const { status, items, loading, error, errorCode, openingId, processingId, hasMore, onRefresh, onOpen, onProcess } = props
  const [copied, setCopied] = useState(false)
  const state = connectionState(status)
  const connected = state === 'ok'
  const visible = items.slice(0, 12)
  const hiddenCount = Math.max(0, items.length - visible.length)

  async function copyPairing(): Promise<void> {
    if (!status?.pairing) return
    const ok = await copyText(`桥地址：${status.pairing.wsUrl}\n配对令牌：${status.pairing.token}`)
    setCopied(ok)
    if (ok) window.setTimeout(() => setCopied(false), 3000)
  }

  return (
    <section className="lbw-pending">
      <header className="lbw-pending-head">
        <div className="lbw-pending-title">
          <h2>待办</h2>
          <span className={`lbw-count${items.length === 0 ? ' lbw-count-empty' : ''}`}>{items.length}{hasMore ? '+' : ''}</span>
          <span className={`lbw-dot lbw-dot-${state}`} aria-hidden="true" />
          <span className="lbw-status-label">{statusLabel(status)}</span>
        </div>
        <div className="lbw-pending-actions">
          <button type="button" className="lbw-btn lbw-btn-ghost" onClick={() => onRefresh(true)} disabled={loading}>
            {loading ? '刷新中…' : '刷新'}
          </button>
          <button type="button" className="lbw-btn lbw-btn-ghost" onClick={() => openExternal(OA_PENDING_URL)}>
            查看全部待办
          </button>
        </div>
      </header>

      {state === 'loading' && (
        <div className="lbw-placeholder">正在连接内置待办桥…</div>
      )}

      {state === 'down' && (
        <div className="lbw-guide">
          <div className="lbw-guide-title">内置待办桥未启动</div>
          <p>
            插件内置桥应监听 <code>127.0.0.1:28110</code>。
            {status?.error ? ` 当前错误：${status.error}` : ' 请重启 DeepSeek Harness，或检查端口是否被占用。'}
          </p>
          <div className="lbw-actions">
            <button type="button" className="lbw-btn lbw-btn-primary" onClick={() => onRefresh(true)}>
              重试连接
            </button>
            <button type="button" className="lbw-btn lbw-btn-ghost" onClick={() => openExternal(OA_LOGIN_URL)}>
              打开 OA 登录
            </button>
          </div>
        </div>
      )}

      {state === 'warn' && (
        <div className="lbw-guide">
          <div className="lbw-guide-title">蓝宝 OA 助手扩展未连接</div>
          <ol className="lbw-steps">
            <li>在 Edge / Chrome 加载蓝宝 OA 助手扩展（插件目录下的 <code>extension/</code>）。</li>
            <li>打开扩展的选项页，填入下方桥地址和配对令牌，保存并测试连接。</li>
            <li>在扩展所在浏览器登录 OA，保持登录态。</li>
          </ol>

          {status?.pairing && (
            <div className="lbw-pairing">
              <div className="lbw-pairing-row">
                <span>桥地址</span>
                <code>{status.pairing.wsUrl}</code>
              </div>
              <div className="lbw-pairing-row">
                <span>配对令牌</span>
                <code className="lbw-token">{status.pairing.token}</code>
              </div>
              <button type="button" className="lbw-btn lbw-btn-small" onClick={() => { void copyPairing() }}>
                {copied ? '已复制' : '复制配对信息'}
              </button>
            </div>
          )}

          <div className="lbw-actions">
            <button type="button" className="lbw-btn lbw-btn-primary" onClick={() => openExternal(OA_LOGIN_URL)}>
              打开 OA 登录
            </button>
            <button type="button" className="lbw-btn lbw-btn-ghost" onClick={() => onRefresh(true)}>
              重试连接
            </button>
          </div>
        </div>
      )}

      {connected && error && errorCode === 'auth_required' && (
        <div className="lbw-guide">
          <div className="lbw-guide-title">OA 登录已失效</div>
          <p>请在扩展所在浏览器重新登录 OA，然后点击重试。</p>
          <div className="lbw-actions">
            <button type="button" className="lbw-btn lbw-btn-primary" onClick={() => openExternal(OA_LOGIN_URL)}>打开 OA 登录</button>
            <button type="button" className="lbw-btn lbw-btn-ghost" onClick={() => onRefresh(true)}>重试连接</button>
          </div>
        </div>
      )}

      {connected && error && errorCode !== 'auth_required' && (
        <div className="lbw-inline-error">
          <span>{error}</span>
          <button type="button" className="lbw-link" onClick={() => onRefresh(true)}>重试</button>
        </div>
      )}

      {connected && !error && visible.length === 0 && !loading && (
        <div className="lbw-placeholder">暂无待办</div>
      )}

      {connected && visible.length > 0 && (
        <ul className="lbw-todo-list">
          {visible.map(item => (
            <li key={item.affairId} className="lbw-todo-item">
              <div className="lbw-todo-main">
                <div className="lbw-todo-title" title={item.title}>{item.title}</div>
                <div className="lbw-todo-meta">
                  {item.billCode && <span className="lbw-todo-code">{item.billCode}</span>}
                  {(item.nodeName || item.nodePermissionName) && (
                    <span className="lbw-todo-node">
                      {item.nodeName || item.nodePermissionName}
                      {item.nodeName && item.nodePermissionName ? ` · ${item.nodePermissionName}` : ''}
                    </span>
                  )}
                  {item.subState && (
                    <span className="lbw-todo-state">{SUB_STATE_LABELS[item.subState] ?? item.subState}</span>
                  )}
                  {item.receiveTime && <span className="lbw-todo-time">{formatTime(item.receiveTime)}</span>}
                  {item.attachmentFlag && <span className="lbw-todo-attach" title="有附件">附件</span>}
                </div>
              </div>
              <div className="lbw-todo-actions">
                <button
                  type="button"
                  className="lbw-btn lbw-btn-small"
                  onClick={() => onProcess(item)}
                  disabled={processingId === item.affairId || openingId === item.affairId}
                >
                  {processingId === item.affairId ? '处理中…' : '已阅'}
                </button>
                <button
                  type="button"
                  className="lbw-btn lbw-btn-small"
                  onClick={() => onOpen(item)}
                  disabled={openingId === item.affairId || processingId === item.affairId}
                >
                  {openingId === item.affairId ? '打开中…' : '打开'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {connected && (hiddenCount > 0 || hasMore) && (
        <div className="lbw-more-hint">
          {hasMore ? '还有更多待办' : `还有 ${hiddenCount} 条待办`}，点击「查看全部待办」进入 OA。
        </div>
      )}

    </section>
  )
}