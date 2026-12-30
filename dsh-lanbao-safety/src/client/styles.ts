const STYLE_ID = 'lanbao-safety-styles'

const CSS = `
.lbs-root {
  --lbs-border: var(--dsw-alias-border-l1, rgba(120, 120, 120, 0.22));
  --lbs-border-strong: var(--dsw-alias-border-l2, rgba(120, 120, 120, 0.36));
  --lbs-surface: var(--dsw-alias-bg-layer-2, rgba(127, 127, 127, 0.09));
  --lbs-surface-soft: color-mix(in srgb, var(--lbs-surface) 55%, transparent);
  --lbs-brand: var(--dsw-alias-brand-primary, #0071e3);
  --lbs-radius: var(--dsw-radius-md, 8px);
  --lbs-radius-panel: var(--dsw-radius-panel, 16px);
  --lbs-muted: color-mix(in srgb, currentColor 62%, transparent);
  --lbs-panel-bg: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base, #ffffff));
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

.lbs-root *, .lbs-root *::before, .lbs-root *::after { box-sizing: border-box; }

.lbs-top {
  flex: none;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px 12px;
  border-bottom: 1px solid var(--lbs-border);
}

.lbs-top h1 {
  margin: 0;
  font-size: 21px;
  line-height: 1.2;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.lbs-top p {
  margin: 4px 0 0;
  color: var(--lbs-muted);
  font-size: 12px;
}

.lbs-top-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.lbs-body { flex: 1; min-height: 0; display: flex; }

.lbs-nav {
  flex: none;
  width: 196px;
  padding: 12px 10px;
  border-right: 1px solid var(--lbs-border);
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.lbs-nav-item {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px 10px;
  border-radius: var(--lbs-radius);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.lbs-nav-item:hover { background: var(--lbs-surface-soft); }
.lbs-nav-item.is-active { background: var(--lbs-surface); font-weight: 600; }
.lbs-nav-item svg { flex: none; opacity: 0.85; }
.lbs-nav-count { margin-left: auto; font-size: 11px; color: var(--lbs-muted); }

.lbs-content {
  flex: 1;
  min-width: 0;
  overflow: auto;
  padding: 18px 24px 48px;
}

.lbs-section { width: 100%; max-width: 1280px; margin: 0 auto; }

.lbs-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 14px;
}

.lbs-section-head h2 { margin: 0; font-size: 17px; font-weight: 650; }
.lbs-section-head p { margin: 3px 0 0; color: var(--lbs-muted); font-size: 12px; }
.lbs-section-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.lbs-card {
  border: 1px solid var(--lbs-border);
  border-radius: var(--lbs-radius-panel);
  padding: 14px 16px;
  background: transparent;
}

.lbs-card + .lbs-card { margin-top: 12px; }
.lbs-card.is-filled { background: var(--lbs-surface-soft); }
.lbs-card h3 { margin: 0 0 10px; font-size: 14px; font-weight: 600; }

.lbs-stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
}

.lbs-stat {
  border: 1px solid var(--lbs-border);
  border-radius: var(--lbs-radius-panel);
  padding: 12px 14px;
}

.lbs-stat-label { color: var(--lbs-muted); font-size: 12px; }
.lbs-stat-value { font-size: 24px; font-weight: 650; line-height: 1.25; margin-top: 2px; }
.lbs-stat-hint { color: var(--lbs-muted); font-size: 11px; margin-top: 2px; }

.lbs-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.lbs-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14px; }

.lbs-table { width: 100%; border-collapse: collapse; }
.lbs-table th {
  text-align: left;
  font-size: 11px;
  font-weight: 600;
  color: var(--lbs-muted);
  padding: 6px 8px;
  border-bottom: 1px solid var(--lbs-border);
  white-space: nowrap;
}
.lbs-table td {
  padding: 9px 8px;
  border-bottom: 1px solid var(--lbs-border);
  vertical-align: middle;
}
.lbs-table tr:last-child td { border-bottom: 0; }
.lbs-table tbody tr:hover { background: var(--lbs-surface-soft); }
.lbs-table .lbs-cell-main { font-weight: 550; }

.lbs-btn {
  appearance: none;
  border: 1px solid var(--lbs-border);
  background: transparent;
  color: inherit;
  border-radius: var(--lbs-radius);
  padding: 5px 11px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease, color 120ms ease;
  white-space: nowrap;
}
.lbs-btn:hover:not(:disabled) { border-color: var(--lbs-border-strong); background: var(--lbs-surface-soft); }
.lbs-btn:disabled { opacity: 0.5; cursor: default; }
.lbs-btn-primary { border-color: var(--lbs-brand); background: var(--lbs-brand); color: #fff; }
.lbs-btn-primary:hover:not(:disabled) { background: var(--lbs-brand); opacity: 0.9; }
.lbs-btn-danger { color: #dc2626; border-color: color-mix(in srgb, #dc2626 40%, var(--lbs-border)); }
.lbs-btn-danger:hover:not(:disabled) { background: color-mix(in srgb, #dc2626 10%, transparent); }
.lbs-btn-small { padding: 3px 8px; font-size: 11px; }
.lbs-btn-link { border: 0; background: transparent; color: var(--lbs-brand); padding: 0 2px; font: inherit; font-size: 12px; cursor: pointer; }
.lbs-icon-btn {
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 6px;
}
.lbs-icon-btn:hover { background: var(--lbs-surface); }

.lbs-input, .lbs-textarea, .lbs-select {
  width: 100%;
  border: 1px solid var(--lbs-border);
  background: transparent;
  color: inherit;
  border-radius: var(--lbs-radius);
  padding: 6px 9px;
  font: inherit;
  font-size: 12px;
}
.lbs-input:focus, .lbs-textarea:focus, .lbs-select:focus {
  outline: none;
  border-color: var(--lbs-brand);
}
.lbs-textarea { min-height: 84px; resize: vertical; line-height: 1.5; }
.lbs-input[type="number"] { width: 72px; }

.lbs-field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 11px; }
.lbs-field-label { font-size: 11px; color: var(--lbs-muted); }
.lbs-field-hint { font-size: 10px; color: var(--lbs-muted); }

.lbs-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid var(--lbs-border);
  font-size: 11px;
  white-space: nowrap;
}
.lbs-tag.is-ok { color: #16a34a; border-color: color-mix(in srgb, #16a34a 40%, transparent); }
.lbs-tag.is-warn { color: #d97706; border-color: color-mix(in srgb, #d97706 40%, transparent); }
.lbs-tag.is-bad { color: #dc2626; border-color: color-mix(in srgb, #dc2626 40%, transparent); }
.lbs-tag.is-info { color: var(--lbs-brand); border-color: color-mix(in srgb, var(--lbs-brand) 40%, transparent); }
.lbs-tag.is-muted { color: var(--lbs-muted); }

.lbs-score { display: inline-flex; align-items: center; gap: 8px; }
.lbs-bar { width: 84px; height: 6px; border-radius: 999px; background: var(--lbs-surface); overflow: hidden; display: inline-block; }
.lbs-bar-fill { display: block; height: 100%; border-radius: 999px; background: var(--lbs-brand); }
.lbs-bar-fill.is-ok { background: #16a34a; }
.lbs-bar-fill.is-warn { background: #d97706; }
.lbs-bar-fill.is-bad { background: #dc2626; }
.lbs-bar-fill.is-info { background: var(--lbs-brand); }
.lbs-score-value { font-size: 11px; color: var(--lbs-muted); min-width: 18px; }

.lbs-empty {
  padding: 26px;
  text-align: center;
  color: var(--lbs-muted);
  border: 1px dashed var(--lbs-border);
  border-radius: var(--lbs-radius-panel);
}

.lbs-overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(0, 0, 0, 0.34);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.lbs-overlay.is-drawer { justify-content: flex-end; padding: 0; }

.lbs-modal, .lbs-drawer {
  display: flex;
  flex-direction: column;
  max-height: 88vh;
  background: var(--lbs-panel-bg);
  color: inherit;
  border: 1px solid var(--lbs-border);
  border-radius: var(--lbs-radius-panel);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
  overflow: hidden;
}
.lbs-drawer { height: 100%; max-height: none; max-width: 94vw; border-radius: 0; border-top: 0; border-right: 0; border-bottom: 0; }

.lbs-modal-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--lbs-border);
}
.lbs-modal-head h3 { margin: 0; font-size: 15px; font-weight: 600; }
.lbs-modal-body { flex: 1; min-height: 0; overflow: auto; padding: 14px 16px; }
.lbs-modal-foot {
  flex: none;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--lbs-border);
}

.lbs-toast {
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

.lbs-dropzone {
  border: 1px dashed var(--lbs-border-strong);
  border-radius: var(--lbs-radius-panel);
  padding: 22px;
  text-align: center;
  color: var(--lbs-muted);
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease;
}
.lbs-dropzone:hover, .lbs-dropzone.is-active {
  border-color: var(--lbs-brand);
  color: inherit;
  background: var(--lbs-surface-soft);
}
.lbs-dropzone strong { display: block; font-size: 13px; color: inherit; margin-bottom: 3px; }

.lbs-list { list-style: none; margin: 0; padding: 0; }
.lbs-list-item { padding: 9px 0; border-top: 1px solid var(--lbs-border); }
.lbs-list-item:first-child { border-top: 0; }
.lbs-list-item-main { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }

.lbs-dim { color: var(--lbs-muted); }
.lbs-small { font-size: 11px; }
.lbs-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; }
.lbs-pre {
  white-space: pre-wrap;
  word-break: break-word;
  background: var(--lbs-surface-soft);
  border-radius: var(--lbs-radius);
  padding: 10px 12px;
  max-height: 320px;
  overflow: auto;
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
}

.lbs-timer { font-size: 26px; font-weight: 650; font-variant-numeric: tabular-nums; letter-spacing: 0.02em; }
.lbs-chips { display: flex; flex-direction: column; gap: 6px; }
.lbs-chip {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 6px 9px;
  border: 1px solid var(--lbs-border);
  border-radius: var(--lbs-radius);
  cursor: pointer;
  font-size: 12px;
}
.lbs-chip:hover { background: var(--lbs-surface-soft); }
.lbs-chip.is-asked { opacity: 0.55; text-decoration: line-through; }

.lbs-warning {
  border: 1px solid color-mix(in srgb, #d97706 45%, transparent);
  background: color-mix(in srgb, #d97706 12%, transparent);
  border-radius: var(--lbs-radius);
  padding: 8px 12px;
  margin-bottom: 12px;
  font-size: 12px;
}

.lbs-kanban { display: flex; gap: 12px; overflow-x: auto; padding-bottom: 8px; }
.lbs-kanban-col {
  flex: 0 0 220px;
  border: 1px solid var(--lbs-border);
  border-radius: var(--lbs-radius-panel);
  padding: 10px;
  min-height: 120px;
}
.lbs-kanban-col h4 { margin: 0 0 8px; font-size: 12px; font-weight: 600; display: flex; justify-content: space-between; }
.lbs-kanban-card {
  border: 1px solid var(--lbs-border);
  border-radius: var(--lbs-radius);
  padding: 8px 10px;
  margin-bottom: 8px;
  cursor: pointer;
}
.lbs-kanban-card:hover { background: var(--lbs-surface-soft); }

.lbs-funnel { display: flex; flex-direction: column; gap: 7px; }
.lbs-funnel-row { display: grid; grid-template-columns: 90px 1fr 42px; gap: 10px; align-items: center; }
.lbs-funnel-bar { height: 14px; border-radius: 999px; background: var(--lbs-surface); overflow: hidden; }
.lbs-funnel-fill { height: 100%; border-radius: 999px; background: var(--lbs-brand); }

.lbs-row-actions { display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
.lbs-inline { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.lbs-divider { height: 1px; background: var(--lbs-border); margin: 14px 0; }
.lbs-mt { margin-top: 12px; }

.lbs-tabs {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--lbs-border);
  border-radius: var(--lbs-radius);
  background: var(--lbs-surface-soft);
  flex-wrap: wrap;
}
.lbs-tab {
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
.lbs-tab:hover { background: var(--lbs-surface); }
.lbs-tab.is-active { background: var(--lbs-panel-bg); font-weight: 600; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12); }
.lbs-tab-count { font-size: 10px; color: var(--lbs-muted); }

.lbs-progress-input { display: inline-flex; align-items: center; gap: 3px; }
.lbs-progress-input .lbs-input { width: 56px; padding: 3px 5px; text-align: right; }
.lbs-progress-input span { font-size: 11px; color: var(--lbs-muted); }

.lbs-gantt-cell { min-width: 180px; }
.lbs-gantt-track {
  position: relative;
  height: 14px;
  border-radius: 999px;
  background: var(--lbs-surface);
  overflow: hidden;
}
.lbs-gantt-plan {
  position: absolute;
  top: 0;
  bottom: 0;
  border-radius: 999px;
  background: color-mix(in srgb, var(--lbs-brand) 35%, transparent);
}
.lbs-gantt-actual {
  position: absolute;
  top: 3px;
  bottom: 3px;
  border-radius: 999px;
  background: var(--lbs-brand);
  opacity: 0.85;
}
.lbs-gantt-label { display: flex; justify-content: space-between; font-size: 10px; color: var(--lbs-muted); margin-top: 2px; }

.lbs-kpi-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 12px; }
.lbs-alert {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--lbs-border);
  border-radius: var(--lbs-radius);
  margin-bottom: 8px;
}
.lbs-alert.is-high { border-color: color-mix(in srgb, #dc2626 45%, transparent); background: color-mix(in srgb, #dc2626 7%, transparent); }
.lbs-alert.is-medium { border-color: color-mix(in srgb, #d97706 45%, transparent); background: color-mix(in srgb, #d97706 7%, transparent); }
.lbs-alert.is-low { border-color: var(--lbs-border); }
.lbs-alert-title { font-weight: 600; font-size: 12px; }
.lbs-alert-detail { font-size: 11px; color: var(--lbs-muted); margin-top: 2px; }
.lbs-alert-date { font-size: 11px; color: var(--lbs-muted); white-space: nowrap; margin-left: auto; }

.lbs-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
.lbs-toolbar .lbs-input, .lbs-toolbar .lbs-select { width: auto; min-width: 120px; }
.lbs-muted { color: var(--lbs-muted); }
.lbs-nowrap { white-space: nowrap; }
.lbs-strong { font-weight: 600; }
.lbs-actions-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.lbs-percent { font-variant-numeric: tabular-nums; }
.lbs-gantt-legend { display: flex; gap: 12px; align-items: center; font-size: 11px; color: var(--lbs-muted); margin-bottom: 8px; }
.lbs-legend-dot { display: inline-block; width: 10px; height: 6px; border-radius: 999px; margin-right: 4px; }
.lbs-legend-dot.is-plan { background: color-mix(in srgb, var(--lbs-brand) 35%, transparent); }
.lbs-legend-dot.is-actual { background: var(--lbs-brand); }
.lbs-file-input { display: none; }
.lbs-mapping-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; }
.lbs-preview-table { max-height: 220px; overflow: auto; border: 1px solid var(--lbs-border); border-radius: var(--lbs-radius); margin-top: 8px; }
.lbs-preview-table table { min-width: 100%; }
.lbs-pre { white-space: pre-wrap; word-break: break-word; background: var(--lbs-surface-soft); border-radius: var(--lbs-radius); padding: 10px 12px; max-height: 320px; overflow: auto; margin: 0; font-size: 12px; line-height: 1.5; }

.lbs-hero {
  border-radius: var(--lbs-radius-panel);
  padding: 22px 24px;
  background: linear-gradient(135deg, #2f6fed 0%, #1f4fd1 55%, #183fb5 100%);
  color: #fff;
  box-shadow: 0 10px 28px rgba(31, 79, 209, 0.22);
}
.lbs-hero-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.lbs-hero-stat { text-align: center; }
.lbs-hero-value { font-size: 30px; font-weight: 700; line-height: 1.2; font-variant-numeric: tabular-nums; }
.lbs-hero-label { font-size: 12px; opacity: 0.82; margin-top: 4px; }
.lbs-hero-sub { font-size: 11px; opacity: 0.68; margin-top: 2px; }

.lbs-announce-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.lbs-announce-head h3 { margin: 0; font-size: 15px; font-weight: 650; }
.lbs-announce-empty { text-align: center; color: var(--lbs-muted); padding: 22px 0; font-size: 12px; }
.lbs-announce-item { padding: 8px 0; border-top: 1px solid var(--lbs-border); }
.lbs-announce-item:first-child { border-top: 0; }
.lbs-announce-title { font-weight: 600; font-size: 13px; display: flex; align-items: center; gap: 6px; }
.lbs-announce-content { font-size: 12px; color: var(--lbs-muted); margin-top: 3px; white-space: pre-wrap; }

.lbs-service-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 14px 10px; }
.lbs-service-tile {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  padding: 6px 4px;
  border-radius: var(--lbs-radius);
  cursor: pointer;
  position: relative;
}
.lbs-service-tile:hover { background: var(--lbs-surface-soft); }
.lbs-service-icon {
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
.lbs-service-icon.is-blue { background: linear-gradient(135deg, #4b8df8, #2f6fed); }
.lbs-service-icon.is-gray { background: linear-gradient(135deg, #7b8794, #55606c); }
.lbs-service-icon.is-orange { background: linear-gradient(135deg, #f7a23b, #e67e22); }
.lbs-service-icon.is-red { background: linear-gradient(135deg, #f0645a, #d9483f); }
.lbs-service-icon.is-green { background: linear-gradient(135deg, #3fbf8f, #1f9d72); }
.lbs-service-label { font-size: 12px; color: inherit; }
.lbs-service-badge {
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

.lbs-manage-list { display: flex; flex-direction: column; gap: 8px; }
.lbs-manage-row {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 6px;
  border-radius: var(--lbs-radius);
  cursor: pointer;
  text-align: left;
  font: inherit;
}
.lbs-manage-row:hover { background: var(--lbs-surface-soft); }
.lbs-manage-icon {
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
.lbs-manage-icon.is-red { background: linear-gradient(135deg, #f0645a, #d9483f); }
.lbs-manage-icon.is-orange { background: linear-gradient(135deg, #f7a23b, #e67e22); }
.lbs-manage-icon.is-blue { background: linear-gradient(135deg, #4b8df8, #2f6fed); }
.lbs-manage-icon.is-green { background: linear-gradient(135deg, #3fbf8f, #1f9d72); }
.lbs-manage-icon.is-gray { background: linear-gradient(135deg, #7b8794, #55606c); }
.lbs-manage-main { flex: 1; min-width: 0; }
.lbs-manage-title { font-size: 13px; font-weight: 600; }
.lbs-manage-desc { font-size: 11px; color: var(--lbs-muted); margin-top: 2px; }
.lbs-manage-arrow { color: var(--lbs-muted); font-size: 16px; }

.lbs-two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.lbs-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  border: 1px solid var(--lbs-border);
  white-space: nowrap;
}
.lbs-badge.is-ok { color: #16a34a; border-color: color-mix(in srgb, #16a34a 42%, transparent); background: color-mix(in srgb, #16a34a 8%, transparent); }
.lbs-badge.is-warn { color: #d97706; border-color: color-mix(in srgb, #d97706 42%, transparent); background: color-mix(in srgb, #d97706 8%, transparent); }
.lbs-badge.is-bad { color: #dc2626; border-color: color-mix(in srgb, #dc2626 42%, transparent); background: color-mix(in srgb, #dc2626 8%, transparent); }
.lbs-badge.is-muted { color: var(--lbs-muted); }
.lbs-labor-meta { font-size: 11px; color: var(--lbs-muted); margin-top: 2px; }
.lbs-check-row { display: flex; gap: 16px; flex-wrap: wrap; align-items: center; margin-bottom: 8px; }
.lbs-check-row label { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; }
.lbs-fieldset { border: 1px solid var(--lbs-border); border-radius: var(--lbs-radius); padding: 10px 12px; margin-bottom: 10px; }
.lbs-fieldset-title { font-size: 11px; font-weight: 600; color: var(--lbs-muted); margin-bottom: 8px; }

@media (max-width: 900px) {
  .lbs-hero-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 8px; }
  .lbs-two-col { grid-template-columns: 1fr; }
}

@media (max-width: 900px) {
  .lbs-body { flex-direction: column; }
  .lbs-nav {
    width: auto;
    flex-direction: row;
    overflow-x: auto;
    border-right: 0;
    border-bottom: 1px solid var(--lbs-border);
  }
  .lbs-nav-item { white-space: nowrap; width: auto; }
  .lbs-nav-count { display: none; }
  .lbs-cols, .lbs-grid-2 { grid-template-columns: 1fr; }
  .lbs-content { padding: 14px 14px 36px; }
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