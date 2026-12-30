const STYLE_ID = 'lanbao-production-styles'

const CSS = `
.lbp-root {
  --lbp-border: var(--dsw-alias-border-l1, rgba(120, 120, 120, 0.22));
  --lbp-border-strong: var(--dsw-alias-border-l2, rgba(120, 120, 120, 0.36));
  --lbp-surface: var(--dsw-alias-bg-layer-2, rgba(127, 127, 127, 0.09));
  --lbp-surface-soft: color-mix(in srgb, var(--lbp-surface) 55%, transparent);
  --lbp-brand: var(--dsw-alias-brand-primary, #0071e3);
  --lbp-radius: var(--dsw-radius-md, 8px);
  --lbp-radius-panel: var(--dsw-radius-panel, 16px);
  --lbp-muted: color-mix(in srgb, currentColor 62%, transparent);
  --lbp-panel-bg: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base, #ffffff));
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

.lbp-root *, .lbp-root *::before, .lbp-root *::after { box-sizing: border-box; }

.lbp-top {
  flex: none;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px 12px;
  border-bottom: 1px solid var(--lbp-border);
}

.lbp-top h1 {
  margin: 0;
  font-size: 21px;
  line-height: 1.2;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.lbp-top p {
  margin: 4px 0 0;
  color: var(--lbp-muted);
  font-size: 12px;
}

.lbp-top-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.lbp-body { flex: 1; min-height: 0; display: flex; }

.lbp-nav {
  flex: none;
  width: 196px;
  padding: 12px 10px;
  border-right: 1px solid var(--lbp-border);
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.lbp-nav-item {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px 10px;
  border-radius: var(--lbp-radius);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.lbp-nav-item:hover { background: var(--lbp-surface-soft); }
.lbp-nav-item.is-active { background: var(--lbp-surface); font-weight: 600; }
.lbp-nav-item svg { flex: none; opacity: 0.85; }
.lbp-nav-count { margin-left: auto; font-size: 11px; color: var(--lbp-muted); }

.lbp-content {
  flex: 1;
  min-width: 0;
  overflow: auto;
  padding: 18px 24px 48px;
}

.lbp-section { width: 100%; max-width: 1280px; margin: 0 auto; }

.lbp-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 14px;
}

.lbp-section-head h2 { margin: 0; font-size: 17px; font-weight: 650; }
.lbp-section-head p { margin: 3px 0 0; color: var(--lbp-muted); font-size: 12px; }
.lbp-section-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.lbp-card {
  border: 1px solid var(--lbp-border);
  border-radius: var(--lbp-radius-panel);
  padding: 14px 16px;
  background: transparent;
}

.lbp-card + .lbp-card { margin-top: 12px; }
.lbp-card.is-filled { background: var(--lbp-surface-soft); }
.lbp-card h3 { margin: 0 0 10px; font-size: 14px; font-weight: 600; }

.lbp-stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
}

.lbp-stat {
  border: 1px solid var(--lbp-border);
  border-radius: var(--lbp-radius-panel);
  padding: 12px 14px;
}

.lbp-stat-label { color: var(--lbp-muted); font-size: 12px; }
.lbp-stat-value { font-size: 24px; font-weight: 650; line-height: 1.25; margin-top: 2px; }
.lbp-stat-hint { color: var(--lbp-muted); font-size: 11px; margin-top: 2px; }

.lbp-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.lbp-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14px; }

.lbp-table { width: 100%; border-collapse: collapse; }
.lbp-table th {
  text-align: left;
  font-size: 11px;
  font-weight: 600;
  color: var(--lbp-muted);
  padding: 6px 8px;
  border-bottom: 1px solid var(--lbp-border);
  white-space: nowrap;
}
.lbp-table td {
  padding: 9px 8px;
  border-bottom: 1px solid var(--lbp-border);
  vertical-align: middle;
}
.lbp-table tr:last-child td { border-bottom: 0; }
.lbp-table tbody tr:hover { background: var(--lbp-surface-soft); }
.lbp-table .lbp-cell-main { font-weight: 550; }

.lbp-btn {
  appearance: none;
  border: 1px solid var(--lbp-border);
  background: transparent;
  color: inherit;
  border-radius: var(--lbp-radius);
  padding: 5px 11px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease, color 120ms ease;
  white-space: nowrap;
}
.lbp-btn:hover:not(:disabled) { border-color: var(--lbp-border-strong); background: var(--lbp-surface-soft); }
.lbp-btn:disabled { opacity: 0.5; cursor: default; }
.lbp-btn-primary { border-color: var(--lbp-brand); background: var(--lbp-brand); color: #fff; }
.lbp-btn-primary:hover:not(:disabled) { background: var(--lbp-brand); opacity: 0.9; }
.lbp-btn-danger { color: #dc2626; border-color: color-mix(in srgb, #dc2626 40%, var(--lbp-border)); }
.lbp-btn-danger:hover:not(:disabled) { background: color-mix(in srgb, #dc2626 10%, transparent); }
.lbp-btn-small { padding: 3px 8px; font-size: 11px; }
.lbp-btn-link { border: 0; background: transparent; color: var(--lbp-brand); padding: 0 2px; font: inherit; font-size: 12px; cursor: pointer; }
.lbp-icon-btn {
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 6px;
}
.lbp-icon-btn:hover { background: var(--lbp-surface); }

.lbp-input, .lbp-textarea, .lbp-select {
  width: 100%;
  border: 1px solid var(--lbp-border);
  background: transparent;
  color: inherit;
  border-radius: var(--lbp-radius);
  padding: 6px 9px;
  font: inherit;
  font-size: 12px;
}
.lbp-input:focus, .lbp-textarea:focus, .lbp-select:focus {
  outline: none;
  border-color: var(--lbp-brand);
}
.lbp-textarea { min-height: 84px; resize: vertical; line-height: 1.5; }
.lbp-input[type="number"] { width: 72px; }

.lbp-field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 11px; }
.lbp-field-label { font-size: 11px; color: var(--lbp-muted); }
.lbp-field-hint { font-size: 10px; color: var(--lbp-muted); }

.lbp-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid var(--lbp-border);
  font-size: 11px;
  white-space: nowrap;
}
.lbp-tag.is-ok { color: #16a34a; border-color: color-mix(in srgb, #16a34a 40%, transparent); }
.lbp-tag.is-warn { color: #d97706; border-color: color-mix(in srgb, #d97706 40%, transparent); }
.lbp-tag.is-bad { color: #dc2626; border-color: color-mix(in srgb, #dc2626 40%, transparent); }
.lbp-tag.is-info { color: var(--lbp-brand); border-color: color-mix(in srgb, var(--lbp-brand) 40%, transparent); }
.lbp-tag.is-muted { color: var(--lbp-muted); }

.lbp-score { display: inline-flex; align-items: center; gap: 8px; }
.lbp-bar { width: 84px; height: 6px; border-radius: 999px; background: var(--lbp-surface); overflow: hidden; display: inline-block; }
.lbp-bar-fill { display: block; height: 100%; border-radius: 999px; background: var(--lbp-brand); }
.lbp-bar-fill.is-ok { background: #16a34a; }
.lbp-bar-fill.is-warn { background: #d97706; }
.lbp-bar-fill.is-bad { background: #dc2626; }
.lbp-bar-fill.is-info { background: var(--lbp-brand); }
.lbp-score-value { font-size: 11px; color: var(--lbp-muted); min-width: 18px; }

.lbp-empty {
  padding: 26px;
  text-align: center;
  color: var(--lbp-muted);
  border: 1px dashed var(--lbp-border);
  border-radius: var(--lbp-radius-panel);
}

.lbp-overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(0, 0, 0, 0.34);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.lbp-overlay.is-drawer { justify-content: flex-end; padding: 0; }

.lbp-modal, .lbp-drawer {
  display: flex;
  flex-direction: column;
  max-height: 88vh;
  background: var(--lbp-panel-bg);
  color: inherit;
  border: 1px solid var(--lbp-border);
  border-radius: var(--lbp-radius-panel);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
  overflow: hidden;
}
.lbp-drawer { height: 100%; max-height: none; max-width: 94vw; border-radius: 0; border-top: 0; border-right: 0; border-bottom: 0; }

.lbp-modal-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--lbp-border);
}
.lbp-modal-head h3 { margin: 0; font-size: 15px; font-weight: 600; }
.lbp-modal-body { flex: 1; min-height: 0; overflow: auto; padding: 14px 16px; }
.lbp-modal-foot {
  flex: none;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--lbp-border);
}

.lbp-toast {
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

.lbp-dropzone {
  border: 1px dashed var(--lbp-border-strong);
  border-radius: var(--lbp-radius-panel);
  padding: 22px;
  text-align: center;
  color: var(--lbp-muted);
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease;
}
.lbp-dropzone:hover, .lbp-dropzone.is-active {
  border-color: var(--lbp-brand);
  color: inherit;
  background: var(--lbp-surface-soft);
}
.lbp-dropzone strong { display: block; font-size: 13px; color: inherit; margin-bottom: 3px; }

.lbp-list { list-style: none; margin: 0; padding: 0; }
.lbp-list-item { padding: 9px 0; border-top: 1px solid var(--lbp-border); }
.lbp-list-item:first-child { border-top: 0; }
.lbp-list-item-main { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }

.lbp-dim { color: var(--lbp-muted); }
.lbp-small { font-size: 11px; }
.lbp-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; }
.lbp-pre {
  white-space: pre-wrap;
  word-break: break-word;
  background: var(--lbp-surface-soft);
  border-radius: var(--lbp-radius);
  padding: 10px 12px;
  max-height: 320px;
  overflow: auto;
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
}

.lbp-timer { font-size: 26px; font-weight: 650; font-variant-numeric: tabular-nums; letter-spacing: 0.02em; }
.lbp-chips { display: flex; flex-direction: column; gap: 6px; }
.lbp-chip {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 6px 9px;
  border: 1px solid var(--lbp-border);
  border-radius: var(--lbp-radius);
  cursor: pointer;
  font-size: 12px;
}
.lbp-chip:hover { background: var(--lbp-surface-soft); }
.lbp-chip.is-asked { opacity: 0.55; text-decoration: line-through; }

.lbp-warning {
  border: 1px solid color-mix(in srgb, #d97706 45%, transparent);
  background: color-mix(in srgb, #d97706 12%, transparent);
  border-radius: var(--lbp-radius);
  padding: 8px 12px;
  margin-bottom: 12px;
  font-size: 12px;
}

.lbp-kanban { display: flex; gap: 12px; overflow-x: auto; padding-bottom: 8px; }
.lbp-kanban-col {
  flex: 0 0 220px;
  border: 1px solid var(--lbp-border);
  border-radius: var(--lbp-radius-panel);
  padding: 10px;
  min-height: 120px;
}
.lbp-kanban-col h4 { margin: 0 0 8px; font-size: 12px; font-weight: 600; display: flex; justify-content: space-between; }
.lbp-kanban-card {
  border: 1px solid var(--lbp-border);
  border-radius: var(--lbp-radius);
  padding: 8px 10px;
  margin-bottom: 8px;
  cursor: pointer;
}
.lbp-kanban-card:hover { background: var(--lbp-surface-soft); }

.lbp-funnel { display: flex; flex-direction: column; gap: 7px; }
.lbp-funnel-row { display: grid; grid-template-columns: 90px 1fr 42px; gap: 10px; align-items: center; }
.lbp-funnel-bar { height: 14px; border-radius: 999px; background: var(--lbp-surface); overflow: hidden; }
.lbp-funnel-fill { height: 100%; border-radius: 999px; background: var(--lbp-brand); }

.lbp-row-actions { display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
.lbp-inline { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.lbp-divider { height: 1px; background: var(--lbp-border); margin: 14px 0; }
.lbp-mt { margin-top: 12px; }

.lbp-tabs {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--lbp-border);
  border-radius: var(--lbp-radius);
  background: var(--lbp-surface-soft);
  flex-wrap: wrap;
}
.lbp-tab {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  border-radius: 6px;
  padding: 4px 10px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.lbp-tab:hover { background: var(--lbp-surface); }
.lbp-tab.is-active { background: var(--lbp-panel-bg); font-weight: 600; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12); }
.lbp-tab-count { font-size: 10px; color: var(--lbp-muted); }

.lbp-progress-input { display: inline-flex; align-items: center; gap: 3px; }
.lbp-progress-input .lbp-input { width: 56px; padding: 3px 5px; text-align: right; }
.lbp-progress-input span { font-size: 11px; color: var(--lbp-muted); }

.lbp-gantt-cell { min-width: 180px; }
.lbp-gantt-track {
  position: relative;
  height: 14px;
  border-radius: 999px;
  background: var(--lbp-surface);
  overflow: hidden;
}
.lbp-gantt-plan {
  position: absolute;
  top: 0;
  bottom: 0;
  border-radius: 999px;
  background: color-mix(in srgb, var(--lbp-brand) 35%, transparent);
}
.lbp-gantt-actual {
  position: absolute;
  top: 3px;
  bottom: 3px;
  border-radius: 999px;
  background: var(--lbp-brand);
  opacity: 0.85;
}
.lbp-gantt-label { display: flex; justify-content: space-between; font-size: 10px; color: var(--lbp-muted); margin-top: 2px; }

.lbp-kpi-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 12px; }
.lbp-alert {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--lbp-border);
  border-radius: var(--lbp-radius);
  margin-bottom: 8px;
}
.lbp-alert.is-high { border-color: color-mix(in srgb, #dc2626 45%, transparent); background: color-mix(in srgb, #dc2626 7%, transparent); }
.lbp-alert.is-medium { border-color: color-mix(in srgb, #d97706 45%, transparent); background: color-mix(in srgb, #d97706 7%, transparent); }
.lbp-alert.is-low { border-color: var(--lbp-border); }
.lbp-alert-title { font-weight: 600; font-size: 12px; }
.lbp-alert-detail { font-size: 11px; color: var(--lbp-muted); margin-top: 2px; }
.lbp-alert-date { font-size: 11px; color: var(--lbp-muted); white-space: nowrap; margin-left: auto; }

.lbp-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
.lbp-toolbar .lbp-input, .lbp-toolbar .lbp-select { width: auto; min-width: 120px; }
.lbp-muted { color: var(--lbp-muted); }
.lbp-nowrap { white-space: nowrap; }
.lbp-strong { font-weight: 600; }
.lbp-actions-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.lbp-percent { font-variant-numeric: tabular-nums; }
.lbp-gantt-legend { display: flex; gap: 12px; align-items: center; font-size: 11px; color: var(--lbp-muted); margin-bottom: 8px; }
.lbp-legend-dot { display: inline-block; width: 10px; height: 6px; border-radius: 999px; margin-right: 4px; }
.lbp-legend-dot.is-plan { background: color-mix(in srgb, var(--lbp-brand) 35%, transparent); }
.lbp-legend-dot.is-actual { background: var(--lbp-brand); }
.lbp-file-input { display: none; }
.lbp-mapping-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; }
.lbp-preview-table { max-height: 220px; overflow: auto; border: 1px solid var(--lbp-border); border-radius: var(--lbp-radius); margin-top: 8px; }
.lbp-preview-table table { min-width: 100%; }
.lbp-pre { white-space: pre-wrap; word-break: break-word; background: var(--lbp-surface-soft); border-radius: var(--lbp-radius); padding: 10px 12px; max-height: 320px; overflow: auto; margin: 0; font-size: 12px; line-height: 1.5; }

@media (max-width: 900px) {
  .lbp-body { flex-direction: column; }
  .lbp-nav {
    width: auto;
    flex-direction: row;
    overflow-x: auto;
    border-right: 0;
    border-bottom: 1px solid var(--lbp-border);
  }
  .lbp-nav-item { white-space: nowrap; width: auto; }
  .lbp-nav-count { display: none; }
  .lbp-cols, .lbp-grid-2 { grid-template-columns: 1fr; }
  .lbp-content { padding: 14px 14px 36px; }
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