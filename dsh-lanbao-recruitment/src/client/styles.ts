const STYLE_ID = 'lanbao-recruitment-styles'

const CSS = `
.lbr-root {
  --lbr-border: var(--dsw-alias-border-l1, rgba(120, 120, 120, 0.22));
  --lbr-border-strong: var(--dsw-alias-border-l2, rgba(120, 120, 120, 0.36));
  --lbr-surface: var(--dsw-alias-bg-layer-2, rgba(127, 127, 127, 0.09));
  --lbr-surface-soft: color-mix(in srgb, var(--lbr-surface) 55%, transparent);
  --lbr-brand: var(--dsw-alias-brand-primary, #0071e3);
  --lbr-radius: var(--dsw-radius-md, 8px);
  --lbr-radius-panel: var(--dsw-radius-panel, 16px);
  --lbr-muted: color-mix(in srgb, currentColor 62%, transparent);
  --lbr-panel-bg: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base, #ffffff));
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding-top: var(--dsh-frame-top-clearance, 0px);
  background: var(--dsw-alias-bg-base, transparent);
  color: inherit;
  font-size: 13px;
  line-height: 1.55;
}

.lbr-root *, .lbr-root *::before, .lbr-root *::after { box-sizing: border-box; }

.lbr-top {
  flex: none;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px 12px;
  border-bottom: 1px solid var(--lbr-border);
}

.lbr-top h1 {
  margin: 0;
  font-size: 21px;
  line-height: 1.2;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.lbr-top p {
  margin: 4px 0 0;
  color: var(--lbr-muted);
  font-size: 12px;
}

.lbr-top-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.lbr-body { flex: 1; min-height: 0; display: flex; }

.lbr-nav {
  flex: none;
  width: 196px;
  padding: 12px 10px;
  border-right: 1px solid var(--lbr-border);
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.lbr-nav-item {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px 10px;
  border-radius: var(--lbr-radius);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.lbr-nav-item:hover { background: var(--lbr-surface-soft); }
.lbr-nav-item.is-active { background: var(--lbr-surface); font-weight: 600; }
.lbr-nav-item svg { flex: none; opacity: 0.85; }
.lbr-nav-count { margin-left: auto; font-size: 11px; color: var(--lbr-muted); }

.lbr-content {
  flex: 1;
  min-width: 0;
  overflow: auto;
  padding: 18px 24px 48px;
}

.lbr-section { width: 100%; max-width: 1280px; margin: 0 auto; }

.lbr-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 14px;
}

.lbr-section-head h2 { margin: 0; font-size: 17px; font-weight: 650; }
.lbr-section-head p { margin: 3px 0 0; color: var(--lbr-muted); font-size: 12px; }
.lbr-section-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.lbr-card {
  border: 1px solid var(--lbr-border);
  border-radius: var(--lbr-radius-panel);
  padding: 14px 16px;
  background: transparent;
}

.lbr-card + .lbr-card { margin-top: 12px; }
.lbr-card.is-filled { background: var(--lbr-surface-soft); }
.lbr-card h3 { margin: 0 0 10px; font-size: 14px; font-weight: 600; }

.lbr-stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
}

.lbr-stat {
  border: 1px solid var(--lbr-border);
  border-radius: var(--lbr-radius-panel);
  padding: 12px 14px;
}

.lbr-stat-label { color: var(--lbr-muted); font-size: 12px; }
.lbr-stat-value { font-size: 24px; font-weight: 650; line-height: 1.25; margin-top: 2px; }
.lbr-stat-hint { color: var(--lbr-muted); font-size: 11px; margin-top: 2px; }

.lbr-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.lbr-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14px; }

.lbr-table { width: 100%; border-collapse: collapse; }
.lbr-table th {
  text-align: left;
  font-size: 11px;
  font-weight: 600;
  color: var(--lbr-muted);
  padding: 6px 8px;
  border-bottom: 1px solid var(--lbr-border);
  white-space: nowrap;
}
.lbr-table td {
  padding: 9px 8px;
  border-bottom: 1px solid var(--lbr-border);
  vertical-align: middle;
}
.lbr-table tr:last-child td { border-bottom: 0; }
.lbr-table tbody tr:hover { background: var(--lbr-surface-soft); }
.lbr-table .lbr-cell-main { font-weight: 550; }

.lbr-btn {
  appearance: none;
  border: 1px solid var(--lbr-border);
  background: transparent;
  color: inherit;
  border-radius: var(--lbr-radius);
  padding: 5px 11px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease, color 120ms ease;
  white-space: nowrap;
}
.lbr-btn:hover:not(:disabled) { border-color: var(--lbr-border-strong); background: var(--lbr-surface-soft); }
.lbr-btn:disabled { opacity: 0.5; cursor: default; }
.lbr-btn-primary { border-color: var(--lbr-brand); background: var(--lbr-brand); color: #fff; }
.lbr-btn-primary:hover:not(:disabled) { background: var(--lbr-brand); opacity: 0.9; }
.lbr-btn-danger { color: #dc2626; border-color: color-mix(in srgb, #dc2626 40%, var(--lbr-border)); }
.lbr-btn-danger:hover:not(:disabled) { background: color-mix(in srgb, #dc2626 10%, transparent); }
.lbr-btn-small { padding: 3px 8px; font-size: 11px; }
.lbr-btn-link { border: 0; background: transparent; color: var(--lbr-brand); padding: 0 2px; font: inherit; font-size: 12px; cursor: pointer; }
.lbr-icon-btn {
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 6px;
}
.lbr-icon-btn:hover { background: var(--lbr-surface); }

.lbr-input, .lbr-textarea, .lbr-select {
  width: 100%;
  border: 1px solid var(--lbr-border);
  background: transparent;
  color: inherit;
  border-radius: var(--lbr-radius);
  padding: 6px 9px;
  font: inherit;
  font-size: 12px;
}
.lbr-input:focus, .lbr-textarea:focus, .lbr-select:focus {
  outline: none;
  border-color: var(--lbr-brand);
}
.lbr-textarea { min-height: 84px; resize: vertical; line-height: 1.5; }
.lbr-input[type="number"] { width: 72px; }

.lbr-field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 11px; }
.lbr-field-label { font-size: 11px; color: var(--lbr-muted); }
.lbr-field-hint { font-size: 10px; color: var(--lbr-muted); }

.lbr-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid var(--lbr-border);
  font-size: 11px;
  white-space: nowrap;
}
.lbr-tag.is-ok { color: #16a34a; border-color: color-mix(in srgb, #16a34a 40%, transparent); }
.lbr-tag.is-warn { color: #d97706; border-color: color-mix(in srgb, #d97706 40%, transparent); }
.lbr-tag.is-bad { color: #dc2626; border-color: color-mix(in srgb, #dc2626 40%, transparent); }
.lbr-tag.is-info { color: var(--lbr-brand); border-color: color-mix(in srgb, var(--lbr-brand) 40%, transparent); }
.lbr-tag.is-muted { color: var(--lbr-muted); }

.lbr-score { display: inline-flex; align-items: center; gap: 8px; }
.lbr-bar { width: 84px; height: 6px; border-radius: 999px; background: var(--lbr-surface); overflow: hidden; display: inline-block; }
.lbr-bar-fill { display: block; height: 100%; border-radius: 999px; background: var(--lbr-brand); }
.lbr-bar-fill.is-ok { background: #16a34a; }
.lbr-bar-fill.is-warn { background: #d97706; }
.lbr-bar-fill.is-bad { background: #dc2626; }
.lbr-bar-fill.is-info { background: var(--lbr-brand); }
.lbr-score-value { font-size: 11px; color: var(--lbr-muted); min-width: 18px; }

.lbr-empty {
  padding: 26px;
  text-align: center;
  color: var(--lbr-muted);
  border: 1px dashed var(--lbr-border);
  border-radius: var(--lbr-radius-panel);
}

.lbr-overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(0, 0, 0, 0.34);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.lbr-overlay.is-drawer { justify-content: flex-end; padding: 0; }

.lbr-modal, .lbr-drawer {
  display: flex;
  flex-direction: column;
  max-height: 88vh;
  background: var(--lbr-panel-bg);
  color: inherit;
  border: 1px solid var(--lbr-border);
  border-radius: var(--lbr-radius-panel);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
  overflow: hidden;
}
.lbr-drawer { height: 100%; max-height: none; max-width: 94vw; border-radius: 0; border-top: 0; border-right: 0; border-bottom: 0; }

.lbr-modal-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--lbr-border);
}
.lbr-modal-head h3 { margin: 0; font-size: 15px; font-weight: 600; }
.lbr-modal-body { flex: 1; min-height: 0; overflow: auto; padding: 14px 16px; }
.lbr-modal-foot {
  flex: none;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--lbr-border);
}

.lbr-toast {
  position: fixed;
  left: 50%;
  bottom: 26px;
  transform: translateX(-50%);
  z-index: 60;
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(20, 20, 20, 0.9);
  color: #fff;
  font-size: 12px;
  max-width: 70vw;
}

.lbr-dropzone {
  border: 1px dashed var(--lbr-border-strong);
  border-radius: var(--lbr-radius-panel);
  padding: 22px;
  text-align: center;
  color: var(--lbr-muted);
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease;
}
.lbr-dropzone:hover, .lbr-dropzone.is-active {
  border-color: var(--lbr-brand);
  color: inherit;
  background: var(--lbr-surface-soft);
}
.lbr-dropzone strong { display: block; font-size: 13px; color: inherit; margin-bottom: 3px; }

.lbr-list { list-style: none; margin: 0; padding: 0; }
.lbr-list-item { padding: 9px 0; border-top: 1px solid var(--lbr-border); }
.lbr-list-item:first-child { border-top: 0; }
.lbr-list-item-main { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }

.lbr-dim { color: var(--lbr-muted); }
.lbr-small { font-size: 11px; }
.lbr-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; }
.lbr-pre {
  white-space: pre-wrap;
  word-break: break-word;
  background: var(--lbr-surface-soft);
  border-radius: var(--lbr-radius);
  padding: 10px 12px;
  max-height: 320px;
  overflow: auto;
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
}

.lbr-timer { font-size: 26px; font-weight: 650; font-variant-numeric: tabular-nums; letter-spacing: 0.02em; }
.lbr-chips { display: flex; flex-direction: column; gap: 6px; }
.lbr-chip {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 6px 9px;
  border: 1px solid var(--lbr-border);
  border-radius: var(--lbr-radius);
  cursor: pointer;
  font-size: 12px;
}
.lbr-chip:hover { background: var(--lbr-surface-soft); }
.lbr-chip.is-asked { opacity: 0.55; text-decoration: line-through; }

.lbr-warning {
  border: 1px solid color-mix(in srgb, #d97706 45%, transparent);
  background: color-mix(in srgb, #d97706 12%, transparent);
  border-radius: var(--lbr-radius);
  padding: 8px 12px;
  margin-bottom: 12px;
  font-size: 12px;
}

.lbr-kanban { display: flex; gap: 12px; overflow-x: auto; padding-bottom: 8px; }
.lbr-kanban-col {
  flex: 0 0 220px;
  border: 1px solid var(--lbr-border);
  border-radius: var(--lbr-radius-panel);
  padding: 10px;
  min-height: 120px;
}
.lbr-kanban-col h4 { margin: 0 0 8px; font-size: 12px; font-weight: 600; display: flex; justify-content: space-between; }
.lbr-kanban-card {
  border: 1px solid var(--lbr-border);
  border-radius: var(--lbr-radius);
  padding: 8px 10px;
  margin-bottom: 8px;
  cursor: pointer;
}
.lbr-kanban-card:hover { background: var(--lbr-surface-soft); }

.lbr-funnel { display: flex; flex-direction: column; gap: 7px; }
.lbr-funnel-row { display: grid; grid-template-columns: 90px 1fr 42px; gap: 10px; align-items: center; }
.lbr-funnel-bar { height: 14px; border-radius: 999px; background: var(--lbr-surface); overflow: hidden; }
.lbr-funnel-fill { height: 100%; border-radius: 999px; background: var(--lbr-brand); }

.lbr-row-actions { display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
.lbr-inline { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.lbr-divider { height: 1px; background: var(--lbr-border); margin: 14px 0; }
.lbr-mt { margin-top: 12px; }

@media (max-width: 900px) {
  .lbr-body { flex-direction: column; }
  .lbr-nav {
    width: auto;
    flex-direction: row;
    overflow-x: auto;
    border-right: 0;
    border-bottom: 1px solid var(--lbr-border);
  }
  .lbr-nav-item { white-space: nowrap; width: auto; }
  .lbr-nav-count { display: none; }
  .lbr-cols, .lbr-grid-2 { grid-template-columns: 1fr; }
  .lbr-content { padding: 14px 14px 36px; }
}
`

export function installStyles(): () => void {
  const existing = document.getElementById(STYLE_ID)
  if (existing !== null) return () => undefined

  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = CSS
  document.head.append(style)

  return () => {
    style.remove()
  }
}