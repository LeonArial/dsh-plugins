const STYLE_ID = 'lanbao-opensky-styles'

const CSS = `
.lbos-root {
  --lbos-border: var(--dsw-alias-border-l1, rgba(120, 120, 120, 0.22));
  --lbos-border-strong: var(--dsw-alias-border-l2, rgba(120, 120, 120, 0.36));
  --lbos-surface: var(--dsw-alias-bg-layer-2, rgba(127, 127, 127, 0.09));
  --lbos-surface-soft: color-mix(in srgb, var(--lbos-surface) 55%, transparent);
  --lbos-brand: var(--dsw-alias-brand-primary, #4f46e5);
  --lbos-radius: var(--dsw-radius-md, 8px);
  --lbos-radius-panel: var(--dsw-radius-panel, 16px);
  --lbos-muted: color-mix(in srgb, currentColor 62%, transparent);
  --lbos-faint: color-mix(in srgb, currentColor 42%, transparent);
  --lbos-ok: #16a34a;
  --lbos-warn: #d97706;
  --lbos-bad: #dc2626;
  --lbos-info: #2563eb;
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

.lbos-root *, .lbos-root *::before, .lbos-root *::after { box-sizing: border-box; }

.lbos-top {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 24px 10px;
  flex-wrap: wrap;
}

.lbos-title-wrap { display: flex; align-items: center; gap: 12px; min-width: 0; }
.lbos-mark { flex: none; display: flex; border-radius: 11px; box-shadow: 0 4px 14px rgba(79, 70, 229, 0.22); }
.lbos-title-wrap h1 {
  margin: 0;
  font-size: 20px;
  line-height: 1.2;
  font-weight: 650;
  letter-spacing: -0.02em;
}
.lbos-title-wrap p {
  margin: 3px 0 0;
  color: var(--lbos-muted);
  font-size: 12px;
}

.lbos-top-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.lbos-pill {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 1px solid var(--lbos-border);
  border-radius: 999px;
  padding: 4px 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 11px;
  line-height: 1.4;
  white-space: nowrap;
}
button.lbos-pill { cursor: pointer; }
button.lbos-pill:hover { background: var(--lbos-surface-soft); }
.lbos-pill::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.65;
}
.lbos-pill.is-ok { color: var(--lbos-ok); border-color: rgba(22, 163, 74, 0.35); background: rgba(22, 163, 74, 0.08); }
.lbos-pill.is-warn { color: var(--lbos-warn); border-color: rgba(217, 119, 6, 0.35); background: rgba(217, 119, 6, 0.08); }
.lbos-pill.is-bad { color: var(--lbos-bad); border-color: rgba(220, 38, 38, 0.32); background: rgba(220, 38, 38, 0.07); }
.lbos-pill.is-info { color: var(--lbos-info); border-color: rgba(37, 99, 235, 0.32); background: rgba(37, 99, 235, 0.07); }
.lbos-pill.is-muted { color: var(--lbos-muted); }

.lbos-tabs {
  flex: none;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 24px;
  border-bottom: 1px solid var(--lbos-border);
}

.lbos-tab {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--lbos-muted);
  font: inherit;
  font-weight: 550;
  padding: 9px 12px 10px;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.lbos-tab:hover { color: inherit; }
.lbos-tab.is-active { color: inherit; border-bottom-color: var(--lbos-brand); }

.lbos-main { flex: 1; min-height: 0; overflow: auto; padding: 18px 24px 48px; }
.lbos-view { width: 100%; max-width: 1320px; margin: 0 auto; }

.lbos-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}
.lbos-section-head h2 { margin: 0; font-size: 17px; font-weight: 650; }
.lbos-section-head p { margin: 3px 0 0; color: var(--lbos-muted); font-size: 12px; max-width: 760px; }
.lbos-section-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.lbos-muted { color: var(--lbos-muted); }
.lbos-faint { color: var(--lbos-faint); }
.lbos-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11.5px; }

.lbos-grid-console {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 292px;
  gap: 16px;
  align-items: start;
}

.lbos-card {
  border: 1px solid var(--lbos-border);
  border-radius: var(--lbos-radius-panel);
  padding: 14px 16px;
  background: transparent;
}
.lbos-card.is-filled { background: var(--lbos-surface-soft); }
.lbos-card + .lbos-card { margin-top: 12px; }
.lbos-card h3 { margin: 0 0 8px; font-size: 13.5px; font-weight: 620; }

.lbos-callout {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  border: 1px solid rgba(217, 119, 6, 0.35);
  background: rgba(217, 119, 6, 0.08);
  border-radius: var(--lbos-radius-panel);
  padding: 12px 14px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}
.lbos-callout.is-bad { border-color: rgba(220, 38, 38, 0.32); background: rgba(220, 38, 38, 0.07); }
.lbos-callout.is-info { border-color: rgba(37, 99, 235, 0.28); background: rgba(37, 99, 235, 0.06); }
.lbos-callout-title { font-weight: 600; margin-bottom: 2px; }
.lbos-callout-text { color: var(--lbos-muted); font-size: 12px; }

.lbos-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid var(--lbos-border);
  border-radius: var(--lbos-radius);
  background: transparent;
  color: inherit;
  padding: 7px 13px;
  font: inherit;
  font-weight: 550;
  line-height: 1.35;
  cursor: pointer;
  white-space: nowrap;
}
.lbos-btn:hover:not(:disabled) { background: var(--lbos-surface-soft); }
.lbos-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.lbos-btn-primary { background: var(--lbos-brand); border-color: transparent; color: #fff; }
.lbos-btn-primary:hover:not(:disabled) { background: color-mix(in srgb, var(--lbos-brand) 88%, #000); }
.lbos-btn-danger { color: var(--lbos-bad); border-color: rgba(220, 38, 38, 0.34); }
.lbos-btn-danger:hover:not(:disabled) { background: rgba(220, 38, 38, 0.08); }
.lbos-btn-ghost { border-color: transparent; color: var(--lbos-muted); }
.lbos-btn-ghost:hover:not(:disabled) { color: inherit; }
.lbos-btn-sm { padding: 4px 9px; font-size: 11.5px; }
.lbos-btn-icon { padding: 6px; width: 28px; height: 28px; }

.lbos-console {
  border: 1px solid var(--lbos-border);
  border-radius: var(--lbos-radius-panel);
  background: transparent;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.lbos-chat {
  min-height: 360px;
  max-height: calc(100vh - 330px);
  overflow: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.lbos-welcome {
  margin: auto;
  max-width: 560px;
  text-align: center;
  padding: 28px 12px 18px;
}
.lbos-welcome-mark {
  display: inline-flex;
  padding: 5px;
  border-radius: 16px;
  background: var(--lbos-surface-soft);
  margin-bottom: 10px;
}
.lbos-welcome h3 { margin: 0 0 6px; font-size: 16px; font-weight: 650; }
.lbos-welcome > p { margin: 0 auto 18px; color: var(--lbos-muted); font-size: 12.5px; max-width: 440px; }
.lbos-welcome-steps {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  text-align: left;
}
.lbos-welcome-step {
  border: 1px solid var(--lbos-border);
  border-radius: var(--lbos-radius);
  padding: 10px 11px;
  background: var(--lbos-surface-soft);
}
.lbos-welcome-step b { display: block; font-size: 12px; margin-bottom: 3px; }
.lbos-welcome-step span { color: var(--lbos-muted); font-size: 11.5px; line-height: 1.5; }

.lbos-msg-user { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; }
.lbos-msg-user-bubble {
  max-width: 82%;
  background: color-mix(in srgb, var(--lbos-brand) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--lbos-brand) 25%, transparent);
  border-radius: 12px 12px 4px 12px;
  padding: 8px 12px;
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.55;
}
.lbos-msg-time { color: var(--lbos-faint); font-size: 10.5px; }

.lbos-job {
  border: 1px solid var(--lbos-border);
  border-radius: 12px;
  padding: 11px 13px;
  background: var(--lbos-surface-soft);
}
.lbos-job-head { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; flex-wrap: wrap; }
.lbos-job-role { font-weight: 620; font-size: 12.5px; }
.lbos-job-status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border-radius: 999px;
  padding: 1px 8px;
  font-size: 10.5px;
  font-weight: 550;
  border: 1px solid var(--lbos-border);
  color: var(--lbos-muted);
}
.lbos-job-status.is-running { color: var(--lbos-info); border-color: rgba(37, 99, 235, 0.3); background: rgba(37, 99, 235, 0.07); }
.lbos-job-status.is-done { color: var(--lbos-ok); border-color: rgba(22, 163, 74, 0.32); background: rgba(22, 163, 74, 0.07); }
.lbos-job-status.is-error { color: var(--lbos-bad); border-color: rgba(220, 38, 38, 0.32); background: rgba(220, 38, 38, 0.07); }
.lbos-job-status.is-cancelled { color: var(--lbos-warn); border-color: rgba(217, 119, 6, 0.32); background: rgba(217, 119, 6, 0.07); }
.lbos-spinner {
  width: 10px;
  height: 10px;
  border: 1.5px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  display: inline-block;
  animation: lbos-spin 0.8s linear infinite;
}
@keyframes lbos-spin { to { transform: rotate(360deg); } }
.lbos-job-meta { margin-left: auto; color: var(--lbos-faint); font-size: 10.5px; }

.lbos-timeline { display: flex; flex-direction: column; gap: 4px; margin: 4px 0 2px; }
.lbos-event {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: 12px;
  color: var(--lbos-muted);
  line-height: 1.5;
}
.lbos-event-dot {
  flex: none;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  margin-top: 6px;
  background: var(--lbos-faint);
}
.lbos-event.is-status .lbos-event-text { font-style: italic; }
.lbos-event.is-action .lbos-event-dot { background: var(--lbos-brand); }
.lbos-event.is-mark .lbos-event-dot { background: var(--lbos-warn); }
.lbos-event.is-approval .lbos-event-dot { background: var(--lbos-info); }
.lbos-event-text { min-width: 0; word-break: break-word; }
.lbos-event-action-chip {
  display: inline-block;
  border: 1px solid var(--lbos-border);
  border-radius: 5px;
  padding: 0 5px;
  margin: 0 2px 0 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 10.5px;
  color: inherit;
  background: var(--lbos-surface);
}

.lbos-answer {
  margin-top: 8px;
  border-top: 1px solid var(--lbos-border);
  padding-top: 9px;
}
.lbos-answer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.lbos-answer-label { font-size: 11px; font-weight: 600; color: var(--lbos-muted); letter-spacing: 0.02em; }
.lbos-answer-text {
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 13px;
  line-height: 1.65;
}

.lbos-error-box {
  margin-top: 8px;
  border: 1px solid rgba(220, 38, 38, 0.3);
  background: rgba(220, 38, 38, 0.06);
  border-radius: var(--lbos-radius);
  padding: 9px 11px;
}
.lbos-error-title { color: var(--lbos-bad); font-weight: 620; font-size: 12px; margin-bottom: 2px; }
.lbos-error-detail { font-size: 12px; color: inherit; white-space: pre-wrap; word-break: break-word; }

.lbos-approval {
  margin-top: 10px;
  border: 1px solid rgba(217, 119, 6, 0.42);
  background: rgba(217, 119, 6, 0.07);
  border-radius: 10px;
  padding: 11px 12px;
}
.lbos-approval-head { display: flex; align-items: center; gap: 7px; margin-bottom: 6px; font-weight: 620; color: var(--lbos-warn); }
.lbos-approval-steps { display: flex; flex-direction: column; gap: 5px; margin: 7px 0; }
.lbos-approval-step { display: flex; align-items: flex-start; gap: 7px; font-size: 12px; line-height: 1.5; }
.lbos-approval-action {
  flex: none;
  border: 1px solid rgba(217, 119, 6, 0.4);
  border-radius: 5px;
  padding: 0 5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 10.5px;
  color: var(--lbos-warn);
  background: rgba(217, 119, 6, 0.08);
}
.lbos-approval-summary { min-width: 0; word-break: break-word; }
.lbos-approval-note { font-size: 11.5px; color: var(--lbos-muted); margin: 7px 0 9px; line-height: 1.55; }
.lbos-approval-actions { display: flex; align-items: center; gap: 8px; }

.lbos-composer {
  border-top: 1px solid var(--lbos-border);
  padding: 11px 13px 12px;
  background: transparent;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.lbos-composer-box { display: flex; align-items: flex-end; gap: 8px; }
.lbos-textarea {
  flex: 1;
  min-width: 0;
  resize: vertical;
  min-height: 62px;
  max-height: 180px;
  border: 1px solid var(--lbos-border);
  border-radius: var(--lbos-radius);
  background: var(--lbos-surface-soft);
  color: inherit;
  font: inherit;
  line-height: 1.55;
  padding: 9px 11px;
  outline: none;
}
.lbos-textarea:focus { border-color: color-mix(in srgb, var(--lbos-brand) 60%, transparent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--lbos-brand) 12%, transparent); }
.lbos-textarea::placeholder { color: var(--lbos-faint); }
.lbos-send-btn { height: 36px; padding: 0 15px; }
.lbos-composer-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.lbos-composer-hint { color: var(--lbos-faint); font-size: 11px; }
.lbos-check { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; color: var(--lbos-muted); cursor: pointer; user-select: none; }
.lbos-check input { margin: 0; accent-color: var(--lbos-brand); }

.lbos-side { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.lbos-side-card {
  border: 1px solid var(--lbos-border);
  border-radius: var(--lbos-radius-panel);
  padding: 13px 14px;
  background: transparent;
}
.lbos-side-card h3 { margin: 0 0 9px; font-size: 12.5px; font-weight: 630; }
.lbos-status-list { display: flex; flex-direction: column; gap: 7px; }
.lbos-status-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 9px; font-size: 11.5px; }
.lbos-status-row > span:first-child { color: var(--lbos-muted); flex: none; }
.lbos-status-row > span:last-child { text-align: right; min-width: 0; word-break: break-word; }
.lbos-quick-list { display: flex; flex-direction: column; gap: 5px; }
.lbos-quick-btn {
  appearance: none;
  border: 1px solid var(--lbos-border);
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  padding: 7px 9px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  text-align: left;
  cursor: pointer;
  width: 100%;
}
.lbos-quick-btn:hover:not(:disabled) { background: var(--lbos-surface-soft); border-color: var(--lbos-border-strong); }
.lbos-quick-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.lbos-quick-btn code { color: var(--lbos-faint); font-size: 10px; white-space: nowrap; }
.lbos-side-note { color: var(--lbos-muted); font-size: 11px; line-height: 1.55; margin: 7px 0 0; }
.lbos-chip-list { display: flex; flex-direction: column; gap: 5px; }
.lbos-chip {
  appearance: none;
  border: 1px dashed var(--lbos-border);
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 11.5px;
  text-align: left;
  padding: 6px 8px;
  cursor: pointer;
  line-height: 1.45;
}
.lbos-chip:hover { background: var(--lbos-surface-soft); border-style: solid; }

.lbos-empty { padding: 24px; text-align: center; color: var(--lbos-muted); font-size: 12.5px; }
.lbos-loading { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 60px 20px; color: var(--lbos-muted); }
.lbos-loading .lbos-spinner { width: 14px; height: 14px; }

/* 设置页 */
.lbos-settings-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(300px, 0.75fr);
  gap: 16px;
  align-items: start;
}
.lbos-form { display: flex; flex-direction: column; gap: 13px; }
.lbos-form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.lbos-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.lbos-field-label { font-size: 12px; font-weight: 600; }
.lbos-field-hint { font-size: 11px; color: var(--lbos-muted); line-height: 1.5; }
.lbos-input, .lbos-select {
  width: 100%;
  border: 1px solid var(--lbos-border);
  border-radius: var(--lbos-radius);
  background: var(--lbos-surface-soft);
  color: inherit;
  font: inherit;
  padding: 7px 9px;
  line-height: 1.45;
  outline: none;
}
.lbos-input:focus, .lbos-select:focus {
  border-color: color-mix(in srgb, var(--lbos-brand) 60%, transparent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--lbos-brand) 12%, transparent);
}
.lbos-input::placeholder { color: var(--lbos-faint); }
.lbos-form-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.lbos-key-state { font-size: 11px; color: var(--lbos-muted); }
.lbos-key-state b { color: var(--lbos-ok); font-weight: 600; }

.lbos-perm-list { display: flex; flex-direction: column; gap: 10px; }
.lbos-perm-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.lbos-perm-info { min-width: 0; }
.lbos-perm-name { font-weight: 600; font-size: 12.5px; }
.lbos-perm-desc { color: var(--lbos-muted); font-size: 11.5px; line-height: 1.45; margin-top: 1px; }
.lbos-badge { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 600; border-radius: 999px; padding: 2px 8px; border: 1px solid var(--lbos-border); white-space: nowrap; }
.lbos-badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.lbos-badge.is-ok { color: var(--lbos-ok); border-color: rgba(22, 163, 74, 0.32); background: rgba(22, 163, 74, 0.08); }
.lbos-badge.is-warn { color: var(--lbos-warn); border-color: rgba(217, 119, 6, 0.32); background: rgba(217, 119, 6, 0.08); }
.lbos-badge.is-bad { color: var(--lbos-bad); border-color: rgba(220, 38, 38, 0.32); background: rgba(220, 38, 38, 0.07); }
.lbos-badge.is-muted { color: var(--lbos-muted); }
.lbos-code {
  display: block;
  border: 1px solid var(--lbos-border);
  border-radius: var(--lbos-radius);
  background: var(--lbos-surface-soft);
  padding: 8px 10px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  word-break: break-all;
  line-height: 1.55;
}
.lbos-code.inline {
  display: inline;
  padding: 1px 4px;
  border-radius: 4px;
  word-break: normal;
}
.lbos-detail-list { display: flex; flex-direction: column; gap: 8px; }
.lbos-detail-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; font-size: 12px; }
.lbos-detail-row > span:first-child { color: var(--lbos-muted); flex: none; }
.lbos-detail-row > span:last-child { text-align: right; min-width: 0; word-break: break-word; }

/* 使用说明 */
.lbos-guide-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; align-items: start; }
.lbos-guide-card {
  border: 1px solid var(--lbos-border);
  border-radius: var(--lbos-radius-panel);
  padding: 15px 16px;
}
.lbos-guide-card h3 { margin: 0 0 8px; font-size: 14px; font-weight: 630; display: flex; align-items: center; gap: 7px; }
.lbos-guide-card p { margin: 0 0 8px; color: var(--lbos-muted); font-size: 12.5px; line-height: 1.65; }
.lbos-guide-list { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 5px; font-size: 12.5px; line-height: 1.6; }
.lbos-guide-list li::marker { color: var(--lbos-muted); }
.lbos-guide-list code, .lbos-guide-card code.lbos-code.inline { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; background: var(--lbos-surface); border-radius: 4px; padding: 1px 4px; }
.lbos-links { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
.lbos-tag-list { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 2px; }
.lbos-tag {
  display: inline-flex;
  border: 1px solid var(--lbos-border);
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 11px;
  color: var(--lbos-muted);
}
.lbos-tag.is-bad { color: var(--lbos-bad); border-color: rgba(220, 38, 38, 0.28); }
.lbos-tag.is-ok { color: var(--lbos-ok); border-color: rgba(22, 163, 74, 0.3); }

.lbos-toast {
  position: fixed;
  left: 50%;
  bottom: 26px;
  transform: translateX(-50%);
  z-index: 60;
  max-width: min(520px, calc(100vw - 40px));
  padding: 9px 14px;
  border-radius: 10px;
  background: #1f2937;
  color: #fff;
  font-size: 12.5px;
  line-height: 1.5;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.23);
  white-space: pre-wrap;
  word-break: break-word;
}

@media (max-width: 1040px) {
  .lbos-grid-console { grid-template-columns: 1fr; }
  .lbos-side { display: grid; grid-template-columns: 1fr 1fr; align-items: start; }
  .lbos-side-card:first-child { grid-column: 1 / -1; }
  .lbos-settings-grid { grid-template-columns: 1fr; }
}

@media (max-width: 760px) {
  .lbos-top { padding: 12px 16px 8px; }
  .lbos-tabs { padding: 0 16px; }
  .lbos-main { padding: 14px 16px 40px; }
  .lbos-side { grid-template-columns: 1fr; }
  .lbos-guide-grid { grid-template-columns: 1fr; }
  .lbos-welcome-steps { grid-template-columns: 1fr; }
  .lbos-form-row { grid-template-columns: 1fr; }
}
`

export function installStyles(): () => void {
  const existing = document.getElementById(STYLE_ID)
  if (existing) return () => {}
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = CSS
  document.head.appendChild(style)
  return () => {
    style.remove()
  }
}