const STYLE_ID = 'lanbao-pm-styles'

const CSS = `
.lbm-root {
  --lbm-border: var(--dsw-alias-border-l1, rgba(120, 120, 120, 0.22));
  --lbm-border-strong: var(--dsw-alias-border-l2, rgba(120, 120, 120, 0.36));
  --lbm-surface: var(--dsw-alias-bg-layer-2, rgba(127, 127, 127, 0.09));
  --lbm-surface-soft: color-mix(in srgb, var(--lbm-surface) 55%, transparent);
  --lbm-brand: var(--dsw-alias-brand-primary, #0071e3);
  --lbm-radius: var(--dsw-radius-md, 8px);
  --lbm-radius-panel: var(--dsw-radius-panel, 16px);
  --lbm-muted: color-mix(in srgb, currentColor 62%, transparent);
  --lbm-panel-bg: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base, #ffffff));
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

.lbm-root *, .lbm-root *::before, .lbm-root *::after { box-sizing: border-box; }

.lbm-top {
  flex: none;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px 12px;
  border-bottom: 1px solid var(--lbm-border);
}

.lbm-top h1 {
  margin: 0;
  font-size: 21px;
  line-height: 1.2;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.lbm-top p {
  margin: 4px 0 0;
  color: var(--lbm-muted);
  font-size: 12px;
}

.lbm-top-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.lbm-body { flex: 1; min-height: 0; display: flex; }

.lbm-nav {
  flex: none;
  width: 196px;
  padding: 12px 10px;
  border-right: 1px solid var(--lbm-border);
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.lbm-nav-item {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px 10px;
  border-radius: var(--lbm-radius);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.lbm-nav-item:hover { background: var(--lbm-surface-soft); }
.lbm-nav-item.is-active { background: var(--lbm-surface); font-weight: 600; }
.lbm-nav-item svg { flex: none; opacity: 0.85; }
.lbm-nav-count { margin-left: auto; font-size: 11px; color: var(--lbm-muted); }

.lbm-content {
  flex: 1;
  min-width: 0;
  overflow: auto;
  padding: 18px 24px 48px;
}

.lbm-section { width: 100%; max-width: 1280px; margin: 0 auto; }

.lbm-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 14px;
}

.lbm-section-head h2 { margin: 0; font-size: 17px; font-weight: 650; }
.lbm-section-head p { margin: 3px 0 0; color: var(--lbm-muted); font-size: 12px; }
.lbm-section-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.lbm-card {
  border: 1px solid var(--lbm-border);
  border-radius: var(--lbm-radius-panel);
  padding: 14px 16px;
  background: transparent;
}

.lbm-card + .lbm-card { margin-top: 12px; }
.lbm-card.is-filled { background: var(--lbm-surface-soft); }
.lbm-card h3 { margin: 0 0 10px; font-size: 14px; font-weight: 600; }

.lbm-stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
}

.lbm-stat {
  border: 1px solid var(--lbm-border);
  border-radius: var(--lbm-radius-panel);
  padding: 12px 14px;
}

.lbm-stat-label { color: var(--lbm-muted); font-size: 12px; }
.lbm-stat-value { font-size: 24px; font-weight: 650; line-height: 1.25; margin-top: 2px; }
.lbm-stat-hint { color: var(--lbm-muted); font-size: 11px; margin-top: 2px; }

.lbm-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.lbm-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14px; }

.lbm-table { width: 100%; border-collapse: collapse; }
.lbm-table th {
  text-align: left;
  font-size: 11px;
  font-weight: 600;
  color: var(--lbm-muted);
  padding: 6px 8px;
  border-bottom: 1px solid var(--lbm-border);
  white-space: nowrap;
}
.lbm-table td {
  padding: 9px 8px;
  border-bottom: 1px solid var(--lbm-border);
  vertical-align: middle;
}
.lbm-table tr:last-child td { border-bottom: 0; }
.lbm-table tbody tr:hover { background: var(--lbm-surface-soft); }
.lbm-table .lbm-cell-main { font-weight: 550; }

.lbm-btn {
  appearance: none;
  border: 1px solid var(--lbm-border);
  background: transparent;
  color: inherit;
  border-radius: var(--lbm-radius);
  padding: 5px 11px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease, color 120ms ease;
  white-space: nowrap;
}
.lbm-btn:hover:not(:disabled) { border-color: var(--lbm-border-strong); background: var(--lbm-surface-soft); }
.lbm-btn:disabled { opacity: 0.5; cursor: default; }
.lbm-btn-primary { border-color: var(--lbm-brand); background: var(--lbm-brand); color: #fff; }
.lbm-btn-primary:hover:not(:disabled) { background: var(--lbm-brand); opacity: 0.9; }
.lbm-btn-danger { color: #dc2626; border-color: color-mix(in srgb, #dc2626 40%, var(--lbm-border)); }
.lbm-btn-danger:hover:not(:disabled) { background: color-mix(in srgb, #dc2626 10%, transparent); }
.lbm-btn-small { padding: 3px 8px; font-size: 11px; }
.lbm-btn-link { border: 0; background: transparent; color: var(--lbm-brand); padding: 0 2px; font: inherit; font-size: 12px; cursor: pointer; }
.lbm-icon-btn {
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 6px;
}
.lbm-icon-btn:hover { background: var(--lbm-surface); }

.lbm-input, .lbm-textarea, .lbm-select {
  width: 100%;
  border: 1px solid var(--lbm-border);
  background: transparent;
  color: inherit;
  border-radius: var(--lbm-radius);
  padding: 6px 9px;
  font: inherit;
  font-size: 12px;
}
.lbm-input:focus, .lbm-textarea:focus, .lbm-select:focus {
  outline: none;
  border-color: var(--lbm-brand);
}
.lbm-textarea { min-height: 84px; resize: vertical; line-height: 1.5; }
.lbm-input[type="number"] { width: 72px; }

.lbm-field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 11px; }
.lbm-field-label { font-size: 11px; color: var(--lbm-muted); }
.lbm-field-hint { font-size: 10px; color: var(--lbm-muted); }

.lbm-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid var(--lbm-border);
  font-size: 11px;
  white-space: nowrap;
}
.lbm-tag.is-ok { color: #16a34a; border-color: color-mix(in srgb, #16a34a 40%, transparent); }
.lbm-tag.is-warn { color: #d97706; border-color: color-mix(in srgb, #d97706 40%, transparent); }
.lbm-tag.is-bad { color: #dc2626; border-color: color-mix(in srgb, #dc2626 40%, transparent); }
.lbm-tag.is-info { color: var(--lbm-brand); border-color: color-mix(in srgb, var(--lbm-brand) 40%, transparent); }
.lbm-tag.is-muted { color: var(--lbm-muted); }

.lbm-score { display: inline-flex; align-items: center; gap: 8px; }
.lbm-bar { width: 84px; height: 6px; border-radius: 999px; background: var(--lbm-surface); overflow: hidden; display: inline-block; }
.lbm-bar-fill { display: block; height: 100%; border-radius: 999px; background: var(--lbm-brand); }
.lbm-bar-fill.is-ok { background: #16a34a; }
.lbm-bar-fill.is-warn { background: #d97706; }
.lbm-bar-fill.is-bad { background: #dc2626; }
.lbm-bar-fill.is-info { background: var(--lbm-brand); }
.lbm-score-value { font-size: 11px; color: var(--lbm-muted); min-width: 18px; }

.lbm-empty {
  padding: 26px;
  text-align: center;
  color: var(--lbm-muted);
  border: 1px dashed var(--lbm-border);
  border-radius: var(--lbm-radius-panel);
}

.lbm-overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(0, 0, 0, 0.34);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.lbm-overlay.is-drawer { justify-content: flex-end; padding: 0; }

.lbm-modal, .lbm-drawer {
  display: flex;
  flex-direction: column;
  max-height: 88vh;
  background: var(--lbm-panel-bg);
  color: inherit;
  border: 1px solid var(--lbm-border);
  border-radius: var(--lbm-radius-panel);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
  overflow: hidden;
}
.lbm-drawer { height: 100%; max-height: none; max-width: 94vw; border-radius: 0; border-top: 0; border-right: 0; border-bottom: 0; }

.lbm-modal-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--lbm-border);
}
.lbm-modal-head h3 { margin: 0; font-size: 15px; font-weight: 600; }
.lbm-modal-body { flex: 1; min-height: 0; overflow: auto; padding: 14px 16px; }
.lbm-modal-foot {
  flex: none;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--lbm-border);
}

.lbm-toast {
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

.lbm-dropzone {
  border: 1px dashed var(--lbm-border-strong);
  border-radius: var(--lbm-radius-panel);
  padding: 22px;
  text-align: center;
  color: var(--lbm-muted);
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease;
}
.lbm-dropzone:hover, .lbm-dropzone.is-active {
  border-color: var(--lbm-brand);
  color: inherit;
  background: var(--lbm-surface-soft);
}
.lbm-dropzone strong { display: block; font-size: 13px; color: inherit; margin-bottom: 3px; }

.lbm-list { list-style: none; margin: 0; padding: 0; }
.lbm-list-item { padding: 9px 0; border-top: 1px solid var(--lbm-border); }
.lbm-list-item:first-child { border-top: 0; }
.lbm-list-item-main { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }

.lbm-dim { color: var(--lbm-muted); }
.lbm-small { font-size: 11px; }
.lbm-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; }
.lbm-pre {
  white-space: pre-wrap;
  word-break: break-word;
  background: var(--lbm-surface-soft);
  border-radius: var(--lbm-radius);
  padding: 10px 12px;
  max-height: 320px;
  overflow: auto;
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
}

.lbm-timer { font-size: 26px; font-weight: 650; font-variant-numeric: tabular-nums; letter-spacing: 0.02em; }
.lbm-chips { display: flex; flex-direction: column; gap: 6px; }
.lbm-chip {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 6px 9px;
  border: 1px solid var(--lbm-border);
  border-radius: var(--lbm-radius);
  cursor: pointer;
  font-size: 12px;
}
.lbm-chip:hover { background: var(--lbm-surface-soft); }
.lbm-chip.is-asked { opacity: 0.55; text-decoration: line-through; }

.lbm-warning {
  border: 1px solid color-mix(in srgb, #d97706 45%, transparent);
  background: color-mix(in srgb, #d97706 12%, transparent);
  border-radius: var(--lbm-radius);
  padding: 8px 12px;
  margin-bottom: 12px;
  font-size: 12px;
}

.lbm-kanban { display: flex; gap: 12px; overflow-x: auto; padding-bottom: 8px; }
.lbm-kanban-col {
  flex: 0 0 220px;
  border: 1px solid var(--lbm-border);
  border-radius: var(--lbm-radius-panel);
  padding: 10px;
  min-height: 120px;
}
.lbm-kanban-col h4 { margin: 0 0 8px; font-size: 12px; font-weight: 600; display: flex; justify-content: space-between; }
.lbm-kanban-card {
  border: 1px solid var(--lbm-border);
  border-radius: var(--lbm-radius);
  padding: 8px 10px;
  margin-bottom: 8px;
  cursor: pointer;
}
.lbm-kanban-card:hover { background: var(--lbm-surface-soft); }

.lbm-funnel { display: flex; flex-direction: column; gap: 7px; }
.lbm-funnel-row { display: grid; grid-template-columns: 90px 1fr 42px; gap: 10px; align-items: center; }
.lbm-funnel-bar { height: 14px; border-radius: 999px; background: var(--lbm-surface); overflow: hidden; }
.lbm-funnel-fill { height: 100%; border-radius: 999px; background: var(--lbm-brand); }

.lbm-row-actions { display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
.lbm-inline { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.lbm-divider { height: 1px; background: var(--lbm-border); margin: 14px 0; }
.lbm-mt { margin-top: 12px; }

.lbm-tabs {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--lbm-border);
  border-radius: var(--lbm-radius);
  background: var(--lbm-surface-soft);
  flex-wrap: wrap;
}
.lbm-tab {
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
.lbm-tab:hover { background: var(--lbm-surface); }
.lbm-tab.is-active { background: var(--lbm-panel-bg); font-weight: 600; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12); }
.lbm-tab-count { font-size: 10px; color: var(--lbm-muted); }

.lbm-progress-input { display: inline-flex; align-items: center; gap: 3px; }
.lbm-progress-input .lbm-input { width: 56px; padding: 3px 5px; text-align: right; }
.lbm-progress-input span { font-size: 11px; color: var(--lbm-muted); }

.lbm-gantt-cell { min-width: 180px; }
.lbm-gantt-track {
  position: relative;
  height: 14px;
  border-radius: 999px;
  background: var(--lbm-surface);
  overflow: hidden;
}
.lbm-gantt-plan {
  position: absolute;
  top: 0;
  bottom: 0;
  border-radius: 999px;
  background: color-mix(in srgb, var(--lbm-brand) 35%, transparent);
}
.lbm-gantt-actual {
  position: absolute;
  top: 3px;
  bottom: 3px;
  border-radius: 999px;
  background: var(--lbm-brand);
  opacity: 0.85;
}
.lbm-gantt-label { display: flex; justify-content: space-between; font-size: 10px; color: var(--lbm-muted); margin-top: 2px; }

.lbm-kpi-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 12px; }
.lbm-alert {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--lbm-border);
  border-radius: var(--lbm-radius);
  margin-bottom: 8px;
}
.lbm-alert.is-high { border-color: color-mix(in srgb, #dc2626 45%, transparent); background: color-mix(in srgb, #dc2626 7%, transparent); }
.lbm-alert.is-medium { border-color: color-mix(in srgb, #d97706 45%, transparent); background: color-mix(in srgb, #d97706 7%, transparent); }
.lbm-alert.is-low { border-color: var(--lbm-border); }
.lbm-alert-title { font-weight: 600; font-size: 12px; }
.lbm-alert-detail { font-size: 11px; color: var(--lbm-muted); margin-top: 2px; }
.lbm-alert-date { font-size: 11px; color: var(--lbm-muted); white-space: nowrap; margin-left: auto; }

.lbm-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
.lbm-toolbar .lbm-input, .lbm-toolbar .lbm-select { width: auto; min-width: 120px; }
.lbm-muted { color: var(--lbm-muted); }
.lbm-nowrap { white-space: nowrap; }
.lbm-strong { font-weight: 600; }
.lbm-actions-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.lbm-percent { font-variant-numeric: tabular-nums; }
.lbm-gantt-legend { display: flex; gap: 12px; align-items: center; font-size: 11px; color: var(--lbm-muted); margin-bottom: 8px; }
.lbm-legend-dot { display: inline-block; width: 10px; height: 6px; border-radius: 999px; margin-right: 4px; }
.lbm-legend-dot.is-plan { background: color-mix(in srgb, var(--lbm-brand) 35%, transparent); }
.lbm-legend-dot.is-actual { background: var(--lbm-brand); }
.lbm-file-input { display: none; }
.lbm-mapping-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; }
.lbm-preview-table { max-height: 220px; overflow: auto; border: 1px solid var(--lbm-border); border-radius: var(--lbm-radius); margin-top: 8px; }
.lbm-preview-table table { min-width: 100%; }
.lbm-pre { white-space: pre-wrap; word-break: break-word; background: var(--lbm-surface-soft); border-radius: var(--lbm-radius); padding: 10px 12px; max-height: 320px; overflow: auto; margin: 0; font-size: 12px; line-height: 1.5; }

.lbm-hero {
  border-radius: var(--lbm-radius-panel);
  padding: 22px 24px;
  background: linear-gradient(135deg, #2f6fed 0%, #1f4fd1 55%, #183fb5 100%);
  color: #fff;
  box-shadow: 0 10px 28px rgba(31, 79, 209, 0.22);
}
.lbm-hero-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.lbm-hero-stat { text-align: center; }
.lbm-hero-value { font-size: 30px; font-weight: 700; line-height: 1.2; font-variant-numeric: tabular-nums; }
.lbm-hero-label { font-size: 12px; opacity: 0.82; margin-top: 4px; }
.lbm-hero-sub { font-size: 11px; opacity: 0.68; margin-top: 2px; }

.lbm-announce-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.lbm-announce-head h3 { margin: 0; font-size: 15px; font-weight: 650; }
.lbm-announce-empty { text-align: center; color: var(--lbm-muted); padding: 22px 0; font-size: 12px; }
.lbm-announce-item { padding: 8px 0; border-top: 1px solid var(--lbm-border); }
.lbm-announce-item:first-child { border-top: 0; }
.lbm-announce-title { font-weight: 600; font-size: 13px; display: flex; align-items: center; gap: 6px; }
.lbm-announce-content { font-size: 12px; color: var(--lbm-muted); margin-top: 3px; white-space: pre-wrap; }

.lbm-service-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 14px 10px; }
.lbm-service-tile {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  padding: 6px 4px;
  border-radius: var(--lbm-radius);
  cursor: pointer;
  position: relative;
}
.lbm-service-tile:hover { background: var(--lbm-surface-soft); }
.lbm-service-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  color: #fff;
  font-size: 19px;
  font-weight: 650;
  position: relative;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.14);
}
.lbm-service-icon.is-blue { background: linear-gradient(135deg, #4b8df8, #2f6fed); }
.lbm-service-icon.is-gray { background: linear-gradient(135deg, #7b8794, #55606c); }
.lbm-service-icon.is-orange { background: linear-gradient(135deg, #f7a23b, #e67e22); }
.lbm-service-icon.is-red { background: linear-gradient(135deg, #f0645a, #d9483f); }
.lbm-service-icon.is-green { background: linear-gradient(135deg, #3fbf8f, #1f9d72); }
.lbm-service-label { font-size: 12px; color: inherit; }
.lbm-service-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 999px;
  background: #e5484d;
  color: #fff;
  font-size: 10px;
  line-height: 17px;
  text-align: center;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
}

.lbm-manage-list { display: flex; flex-direction: column; gap: 8px; }
.lbm-manage-row {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 6px;
  border-radius: var(--lbm-radius);
  cursor: pointer;
  text-align: left;
  font: inherit;
}
.lbm-manage-row:hover { background: var(--lbm-surface-soft); }
.lbm-manage-icon {
  flex: none;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  color: #fff;
  font-size: 15px;
  font-weight: 650;
}
.lbm-manage-icon.is-red { background: linear-gradient(135deg, #f0645a, #d9483f); }
.lbm-manage-icon.is-orange { background: linear-gradient(135deg, #f7a23b, #e67e22); }
.lbm-manage-icon.is-blue { background: linear-gradient(135deg, #4b8df8, #2f6fed); }
.lbm-manage-icon.is-green { background: linear-gradient(135deg, #3fbf8f, #1f9d72); }
.lbm-manage-icon.is-gray { background: linear-gradient(135deg, #7b8794, #55606c); }
.lbm-manage-main { flex: 1; min-width: 0; }
.lbm-manage-title { font-size: 13px; font-weight: 600; }
.lbm-manage-desc { font-size: 11px; color: var(--lbm-muted); margin-top: 2px; }
.lbm-manage-arrow { color: var(--lbm-muted); font-size: 16px; }

.lbm-two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.lbm-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  border: 1px solid var(--lbm-border);
  white-space: nowrap;
}
.lbm-badge.is-ok { color: #16a34a; border-color: color-mix(in srgb, #16a34a 42%, transparent); background: color-mix(in srgb, #16a34a 8%, transparent); }
.lbm-badge.is-warn { color: #d97706; border-color: color-mix(in srgb, #d97706 42%, transparent); background: color-mix(in srgb, #d97706 8%, transparent); }
.lbm-badge.is-bad { color: #dc2626; border-color: color-mix(in srgb, #dc2626 42%, transparent); background: color-mix(in srgb, #dc2626 8%, transparent); }
.lbm-badge.is-muted { color: var(--lbm-muted); }
.lbm-labor-meta { font-size: 11px; color: var(--lbm-muted); margin-top: 2px; }
.lbm-check-row { display: flex; gap: 16px; flex-wrap: wrap; align-items: center; margin-bottom: 8px; }
.lbm-check-row label { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; }
.lbm-fieldset { border: 1px solid var(--lbm-border); border-radius: var(--lbm-radius); padding: 10px 12px; margin-bottom: 10px; }
.lbm-fieldset-title { font-size: 11px; font-weight: 600; color: var(--lbm-muted); margin-bottom: 8px; }

.lbm-health { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; }
.lbm-health-dot { width: 9px; height: 9px; border-radius: 999px; display: inline-block; }
.lbm-health-dot.is-good { background: #22c55e; box-shadow: 0 0 0 3px color-mix(in srgb, #22c55e 20%, transparent); }
.lbm-health-dot.is-watch { background: #f59e0b; box-shadow: 0 0 0 3px color-mix(in srgb, #f59e0b 20%, transparent); }
.lbm-health-dot.is-risk { background: #ef4444; box-shadow: 0 0 0 3px color-mix(in srgb, #ef4444 20%, transparent); }
.lbm-project-row { cursor: pointer; }
.lbm-project-row:hover { background: var(--lbm-surface-soft); }
.lbm-project-name { font-weight: 600; }
.lbm-project-meta { font-size: 11px; color: var(--lbm-muted); margin-top: 2px; }
.lbm-progress-line { display: flex; align-items: center; gap: 8px; }
.lbm-progress-line .lbm-bar { flex: 1; min-width: 60px; }
.lbm-kpi-mini { display: flex; flex-direction: column; gap: 2px; }
.lbm-kpi-mini-value { font-size: 16px; font-weight: 650; font-variant-numeric: tabular-nums; }
.lbm-kpi-mini-label { font-size: 11px; color: var(--lbm-muted); }
.lbm-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.lbm-timeline { position: relative; padding-left: 18px; }
.lbm-timeline::before { content: ''; position: absolute; left: 5px; top: 6px; bottom: 6px; width: 2px; background: var(--lbm-border); }
.lbm-timeline-item { position: relative; padding: 0 0 14px 0; }
.lbm-timeline-item:last-child { padding-bottom: 0; }
.lbm-timeline-dot { position: absolute; left: -17px; top: 4px; width: 10px; height: 10px; border-radius: 999px; background: var(--lbm-muted); border: 2px solid var(--lbm-panel-bg); box-shadow: 0 0 0 2px var(--lbm-border); }
.lbm-timeline-dot.is-done { background: #22c55e; box-shadow: 0 0 0 2px color-mix(in srgb, #22c55e 35%, transparent); }
.lbm-timeline-dot.is-in_progress { background: var(--lbm-brand); box-shadow: 0 0 0 2px color-mix(in srgb, var(--lbm-brand) 35%, transparent); }
.lbm-timeline-dot.is-overdue { background: #ef4444; box-shadow: 0 0 0 2px color-mix(in srgb, #ef4444 35%, transparent); }
.lbm-timeline-dot.is-upcoming { background: #94a3b8; }
.lbm-timeline-title { font-size: 13px; font-weight: 600; }
.lbm-timeline-meta { font-size: 11px; color: var(--lbm-muted); margin-top: 2px; }
.lbm-report-text { width: 100%; min-height: 360px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; line-height: 1.6; }
.lbm-report-history { display: flex; flex-direction: column; gap: 8px; }
.lbm-report-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 10px; border: 1px solid var(--lbm-border); border-radius: var(--lbm-radius); }
.lbm-project-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.lbm-project-header h2 { margin: 0; font-size: 18px; }
.lbm-project-header p { margin: 4px 0 0; color: var(--lbm-muted); font-size: 12px; }
.lbm-health-pill { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px; font-size: 12px; border: 1px solid var(--lbm-border); }
.lbm-health-pill.is-good { color: #16a34a; border-color: color-mix(in srgb, #16a34a 40%, transparent); background: color-mix(in srgb, #16a34a 8%, transparent); }
.lbm-health-pill.is-watch { color: #d97706; border-color: color-mix(in srgb, #d97706 40%, transparent); background: color-mix(in srgb, #d97706 8%, transparent); }
.lbm-health-pill.is-risk { color: #dc2626; border-color: color-mix(in srgb, #dc2626 40%, transparent); background: color-mix(in srgb, #dc2626 8%, transparent); }
.lbm-risk-score { font-variant-numeric: tabular-nums; font-weight: 600; }
.lbm-payment-node { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 7px 0; border-top: 1px solid var(--lbm-border); }
.lbm-payment-node:first-child { border-top: 0; }
.lbm-payment-name { font-size: 12px; font-weight: 550; }
.lbm-payment-meta { font-size: 11px; color: var(--lbm-muted); margin-top: 2px; }
.lbm-highlight { border-left: 3px solid #ef4444; padding-left: 10px; }
.lbm-guide { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 8px 12px; border: 1px dashed var(--lbm-border-strong); border-radius: var(--lbm-radius); margin-bottom: 12px; font-size: 12px; color: var(--lbm-muted); }
.lbm-guide strong { color: inherit; }
.lbm-guide-step { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; background: var(--lbm-surface); }

@media (max-width: 900px) {
  .lbm-grid-3 { grid-template-columns: 1fr; }
  .lbm-hero-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 8px; }
  .lbm-two-col { grid-template-columns: 1fr; }
}

@media (max-width: 900px) {
  .lbm-body { flex-direction: column; }
  .lbm-nav {
    width: auto;
    flex-direction: row;
    overflow-x: auto;
    border-right: 0;
    border-bottom: 1px solid var(--lbm-border);
  }
  .lbm-nav-item { white-space: nowrap; width: auto; }
  .lbm-nav-count { display: none; }
  .lbm-cols, .lbm-grid-2 { grid-template-columns: 1fr; }
  .lbm-content { padding: 14px 14px 36px; }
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