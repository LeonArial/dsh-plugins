import { useEffect } from 'react'
import type { ReactNode } from 'react'
import type { Confidence } from '../types.ts'

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  width = 520,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  width?: number
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="lbr-overlay" onMouseDown={onClose}>
      <div
        className="lbr-modal"
        style={{ width }}
        role="dialog"
        aria-modal="true"
        onMouseDown={event => event.stopPropagation()}
      >
        <header className="lbr-modal-head">
          <h3>{title}</h3>
          <button type="button" className="lbr-icon-btn" onClick={onClose} aria-label="关闭">×</button>
        </header>
        <div className="lbr-modal-body">{children}</div>
        {footer ? <footer className="lbr-modal-foot">{footer}</footer> : null}
      </div>
    </div>
  )
}

export function Drawer({
  open,
  title,
  onClose,
  children,
  width = 560,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  width?: number
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="lbr-overlay is-drawer" onMouseDown={onClose}>
      <aside
        className="lbr-drawer"
        style={{ width }}
        role="dialog"
        aria-modal="true"
        onMouseDown={event => event.stopPropagation()}
      >
        <header className="lbr-modal-head">
          <h3>{title}</h3>
          <button type="button" className="lbr-icon-btn" onClick={onClose} aria-label="关闭">×</button>
        </header>
        <div className="lbr-modal-body">{children}</div>
      </aside>
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="lbr-field">
      <span className="lbr-field-label">{label}</span>
      {children}
      {hint ? <span className="lbr-field-hint">{hint}</span> : null}
    </label>
  )
}

export type TagTone = 'ok' | 'warn' | 'bad' | 'info' | 'muted'

export function Tag({ tone = 'muted', children }: { tone?: TagTone; children: ReactNode }) {
  return <span className={`lbr-tag is-${tone}`}>{children}</span>
}

export function ConfidenceTag({ confidence }: { confidence: Confidence }) {
  if (confidence === 'high') return <Tag tone="ok">高置信</Tag>
  if (confidence === 'medium') return <Tag tone="info">中置信</Tag>
  return <Tag tone="warn">需面试确认</Tag>
}

export function Empty({ text }: { text: string }) {
  return <div className="lbr-empty">{text}</div>
}

export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <header className="lbr-section-head">
      <div>
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="lbr-section-actions">{actions}</div> : null}
    </header>
  )
}

export function ScoreBar({ value }: { value: number }) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)))
  const tone = clamped >= 75 ? 'ok' : clamped >= 55 ? 'info' : clamped >= 40 ? 'warn' : 'bad'
  return (
    <span className="lbr-score">
      <span className="lbr-bar">
        <span className={`lbr-bar-fill is-${tone}`} style={{ width: `${clamped}%` }} />
      </span>
      <span className="lbr-score-value">{clamped}</span>
    </span>
  )
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null
  return <div className="lbr-toast" role="status">{message}</div>
}

export function formatDateTime(value: string): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN', { hour12: false })
}

export function formatDate(value: string): string {
  if (!value) return '—'
  return value.slice(0, 10)
}

export function todayText(): string {
  const now = new Date()
  const month = now.getMonth() + 1
  const day = now.getDate()
  return `${now.getFullYear()}-${month < 10 ? `0${month}` : month}-${day < 10 ? `0${day}` : day}`
}
