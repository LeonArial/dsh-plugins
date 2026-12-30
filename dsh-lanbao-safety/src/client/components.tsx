import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  width = 560,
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
    <div className="lbs-overlay" onMouseDown={onClose}>
      <div
        className="lbs-modal"
        style={{ width }}
        role="dialog"
        aria-modal="true"
        onMouseDown={event => event.stopPropagation()}
      >
        <header className="lbs-modal-head">
          <h3>{title}</h3>
          <button type="button" className="lbs-icon-btn" onClick={onClose} aria-label="关闭">×</button>
        </header>
        <div className="lbs-modal-body">{children}</div>
        {footer ? <footer className="lbs-modal-foot">{footer}</footer> : null}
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
    <div className="lbs-overlay is-drawer" onMouseDown={onClose}>
      <aside
        className="lbs-drawer"
        style={{ width }}
        role="dialog"
        aria-modal="true"
        onMouseDown={event => event.stopPropagation()}
      >
        <header className="lbs-modal-head">
          <h3>{title}</h3>
          <button type="button" className="lbs-icon-btn" onClick={onClose} aria-label="关闭">×</button>
        </header>
        <div className="lbs-modal-body">{children}</div>
      </aside>
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="lbs-field">
      <span className="lbs-field-label">{label}</span>
      {children}
      {hint ? <span className="lbs-field-hint">{hint}</span> : null}
    </label>
  )
}

export type TagTone = 'ok' | 'warn' | 'bad' | 'info' | 'muted'

export function Tag({ tone = 'muted', children }: { tone?: TagTone; children: ReactNode }) {
  return <span className={`lbs-tag is-${tone}`}>{children}</span>
}

export function Empty({ text }: { text: string }) {
  return <div className="lbs-empty">{text}</div>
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
    <header className="lbs-section-head">
      <div>
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="lbs-section-actions">{actions}</div> : null}
    </header>
  )
}

export function ScoreBar({ value, tone }: { value: number; tone?: TagTone }) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)))
  const auto = clamped >= 85 ? 'ok' : clamped >= 70 ? 'info' : clamped >= 50 ? 'warn' : 'bad'
  const color = tone ?? auto
  return (
    <span className="lbs-score">
      <span className="lbs-bar">
        <span className={`lbs-bar-fill is-${color}`} style={{ width: `${clamped}%` }} />
      </span>
      <span className="lbs-score-value">{clamped}%</span>
    </span>
  )
}

export function ProgressInput({
  value,
  onCommit,
  disabled,
}: {
  value: number
  onCommit: (value: number) => void
  disabled?: boolean
}) {
  const [draft, setDraft] = useState(String(value))
  useEffect(() => setDraft(String(value)), [value])

  function commit(): void {
    const parsed = Number(draft)
    if (!Number.isFinite(parsed)) {
      setDraft(String(value))
      return
    }
    const next = Math.min(100, Math.max(0, Math.round(parsed)))
    setDraft(String(next))
    if (next !== value) onCommit(next)
  }

  return (
    <span className="lbs-progress-input">
      <input
        className="lbs-input"
        type="number"
        min={0}
        max={100}
        value={draft}
        disabled={disabled}
        onChange={event => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.currentTarget.blur()
          }
        }}
      />
      <span>%</span>
    </span>
  )
}

export function Tabs<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string; count?: number }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="lbs-tabs" role="tablist">
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          className={`lbs-tab${option.value === value ? ' is-active' : ''}`}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined ? <span className="lbs-tab-count">{option.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null
  return <div className="lbs-toast" role="status">{message}</div>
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

export function formatMoney(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '—'
  return `${Math.round(value).toLocaleString('zh-CN')} 元`
}