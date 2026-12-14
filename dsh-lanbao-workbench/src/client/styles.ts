const STYLE_ID = 'lanbao-workbench-styles'

const CSS = `
.lbw-root {
  --lbw-border: var(--dsw-alias-border-l1, rgba(120, 120, 120, 0.22));
  --lbw-border-strong: var(--dsw-alias-border-l2, rgba(120, 120, 120, 0.36));
  --lbw-surface: var(--dsw-alias-bg-layer-2, rgba(127, 127, 127, 0.09));
  --lbw-surface-soft: color-mix(in srgb, var(--lbw-surface) 55%, transparent);
  --lbw-brand: var(--dsw-alias-brand-primary, #0071e3);
  --lbw-radius: var(--dsw-radius-md, 8px);
  --lbw-radius-panel: var(--dsw-radius-panel, 16px);
  height: 100%;
  overflow: auto;
  padding: 28px 32px 56px;
  padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px));
  background: var(--dsw-alias-bg-base, transparent);
  color: inherit;
  font-size: 13px;
  line-height: 1.55;
}

.lbw-root *,
.lbw-root *::before,
.lbw-root *::after {
  box-sizing: border-box;
}

.lbw-header,
.lbw-pending,
.lbw-catalog,
.lbw-footer {
  width: 100%;
  max-width: 1240px;
  margin-left: auto;
  margin-right: auto;
}

.lbw-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 18px;
}

.lbw-header h1 {
  margin: 0;
  font-size: 24px;
  line-height: 1.2;
  letter-spacing: -0.02em;
  font-weight: 650;
}

.lbw-header p {
  margin: 6px 0 0;
  color: color-mix(in srgb, currentColor 62%, transparent);
  font-size: 13px;
}

.lbw-header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.lbw-connection {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: color-mix(in srgb, currentColor 66%, transparent);
}

.lbw-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  display: inline-block;
  background: currentColor;
  opacity: 0.45;
}

.lbw-connection.is-on .lbw-dot { background: #22c55e; opacity: 1; }
.lbw-connection.is-off .lbw-dot { background: #f59e0b; opacity: 1; }

.lbw-dot-ok { background: #22c55e; opacity: 1; }
.lbw-dot-warn { background: #f59e0b; opacity: 1; }
.lbw-dot-down { background: #ef4444; opacity: 1; }
.lbw-dot-loading { background: #94a3b8; opacity: 1; }

.lbw-btn {
  appearance: none;
  border: 1px solid var(--lbw-border);
  background: transparent;
  color: inherit;
  border-radius: var(--lbw-radius);
  padding: 6px 12px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease, color 120ms ease;
}

.lbw-btn:hover:not(:disabled) {
  border-color: var(--lbw-border-strong);
  background: var(--lbw-surface-soft);
}

.lbw-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.lbw-btn-primary {
  border-color: var(--lbw-brand);
  background: var(--lbw-brand);
  color: #fff;
}

.lbw-btn-primary:hover:not(:disabled) {
  background: var(--lbw-brand);
  border-color: var(--lbw-brand);
  filter: brightness(1.06);
}

.lbw-btn-ghost {
  border-color: var(--lbw-border);
}

.lbw-btn-small {
  padding: 4px 10px;
  font-size: 12px;
}

.lbw-link {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--lbw-brand);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  padding: 0;
}

.lbw-pending {
  border: 1px solid var(--lbw-border);
  border-radius: var(--lbw-radius-panel);
  background: var(--lbw-surface-soft);
  padding: 16px 18px 14px;
  margin-bottom: 22px;
}

.lbw-pending-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.lbw-pending-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.lbw-pending-title h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 650;
}

.lbw-count {
  min-width: 22px;
  height: 20px;
  padding: 0 7px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--lbw-brand);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
}

.lbw-count-empty {
  background: var(--lbw-surface);
  color: color-mix(in srgb, currentColor 60%, transparent);
}

.lbw-status-label {
  font-size: 12px;
  color: color-mix(in srgb, currentColor 58%, transparent);
}

.lbw-pending-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}


.lbw-placeholder {
  padding: 22px 4px 10px;
  color: color-mix(in srgb, currentColor 58%, transparent);
  font-size: 13px;
}

.lbw-guide {
  margin-top: 12px;
  padding: 14px 16px;
  border: 1px dashed var(--lbw-border-strong);
  border-radius: var(--lbw-radius);
  background: var(--lbw-surface-soft);
}

.lbw-guide-title {
  font-weight: 650;
  font-size: 13px;
  margin-bottom: 6px;
}

.lbw-guide p {
  margin: 0 0 10px;
  color: color-mix(in srgb, currentColor 74%, transparent);
  font-size: 12.5px;
}

.lbw-guide code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--lbw-surface);
}

.lbw-steps {
  margin: 0 0 10px;
  padding-left: 18px;
  color: color-mix(in srgb, currentColor 74%, transparent);
  font-size: 12.5px;
}

.lbw-steps li { margin: 2px 0; }

.lbw-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.lbw-inline-error {
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: var(--lbw-radius);
  background: color-mix(in srgb, #ef4444 10%, transparent);
  border: 1px solid color-mix(in srgb, #ef4444 30%, transparent);
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
}

.lbw-todo-list {
  list-style: none;
  margin: 10px 0 0;
  padding: 0;
}

.lbw-todo-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 9px 2px;
  border-top: 1px solid var(--lbw-border);
}

.lbw-todo-item:first-child { border-top: 0; }

.lbw-todo-main { min-width: 0; flex: 1; }

.lbw-todo-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.lbw-todo-title {
  font-size: 13px;
  font-weight: 550;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lbw-todo-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 2px;
  color: color-mix(in srgb, currentColor 58%, transparent);
  font-size: 11.5px;
}

.lbw-todo-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.lbw-todo-state,
.lbw-todo-attach {
  padding: 0 6px;
  border-radius: 999px;
  background: var(--lbw-surface);
}

.lbw-todo-node {
  max-width: 340px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lbw-pairing {
  margin: 10px 0;
  padding: 10px 12px;
  border: 1px solid var(--lbw-border);
  border-radius: var(--lbw-radius);
  background: var(--dsw-alias-bg-base, transparent);
}

.lbw-pairing-row {
  display: grid;
  grid-template-columns: 68px minmax(0, 1fr);
  gap: 8px;
  align-items: start;
  margin-bottom: 4px;
  font-size: 11.5px;
}

.lbw-pairing-row > span {
  color: color-mix(in srgb, currentColor 55%, transparent);
}

.lbw-pairing code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  word-break: break-all;
  background: var(--lbw-surface);
  border-radius: 4px;
  padding: 2px 5px;
}

.lbw-pairing .lbw-btn { margin-top: 4px; }

.lbw-more-hint,
.lbw-footnote {
  margin-top: 8px;
  color: color-mix(in srgb, currentColor 55%, transparent);
  font-size: 11.5px;
}

.lbw-catalog {
  border: 1px solid var(--lbw-border);
  border-radius: var(--lbw-radius-panel);
  background: var(--lbw-surface-soft);
  overflow: hidden;
}

.lbw-catalog-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 14px 16px;
  border-bottom: 1px solid var(--lbw-border);
}

.lbw-tabs {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}

.lbw-tab {
  appearance: none;
  border: 1px solid transparent;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  padding: 5px 11px;
  border-radius: 999px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  opacity: 0.7;
}

.lbw-tab:hover { opacity: 1; background: var(--lbw-surface); }

.lbw-tab.is-active {
  opacity: 1;
  background: var(--lbw-brand);
  color: #fff;
}

.lbw-tab-count {
  font-size: 11px;
  padding: 0 6px;
  border-radius: 999px;
  background: color-mix(in srgb, currentColor 14%, transparent);
}

.lbw-tab.is-active .lbw-tab-count {
  background: rgba(255, 255, 255, 0.22);
}

.lbw-catalog-tools {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}

.lbw-search {
  width: 260px;
  max-width: 100%;
  padding: 7px 10px;
  border: 1px solid var(--lbw-border);
  border-radius: var(--lbw-radius);
  background: var(--dsw-alias-bg-base, transparent);
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  outline: none;
}

.lbw-search:focus {
  border-color: var(--lbw-brand);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--lbw-brand) 16%, transparent);
}

.lbw-catalog-body {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  min-height: 420px;
}

.lbw-categories {
  border-right: 1px solid var(--lbw-border);
  padding: 10px 8px;
  overflow: auto;
  max-height: 660px;
}

.lbw-category {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  border-radius: var(--lbw-radius);
  cursor: pointer;
  text-align: left;
  opacity: 0.78;
}

.lbw-category:hover { background: var(--lbw-surface); opacity: 1; }

.lbw-category.is-active {
  background: color-mix(in srgb, var(--lbw-brand) 12%, transparent);
  color: var(--lbw-brand);
  opacity: 1;
  font-weight: 600;
}

.lbw-category-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lbw-category-count {
  font-size: 11px;
  opacity: 0.6;
}

.lbw-results {
  padding: 14px 16px 18px;
  min-width: 0;
}

.lbw-recent {
  margin-bottom: 12px;
  padding-bottom: 10px;
  border-bottom: 1px dashed var(--lbw-border);
}

.lbw-recent-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  color: color-mix(in srgb, currentColor 58%, transparent);
  margin-bottom: 6px;
}

.lbw-recent-list {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.lbw-recent-chip {
  appearance: none;
  border: 1px solid var(--lbw-border);
  background: var(--lbw-surface);
  color: inherit;
  font: inherit;
  font-size: 11.5px;
  padding: 3px 9px;
  border-radius: 999px;
  cursor: pointer;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lbw-recent-chip:hover { border-color: var(--lbw-brand); color: var(--lbw-brand); }

.lbw-result-count {
  font-size: 11.5px;
  color: color-mix(in srgb, currentColor 55%, transparent);
  margin-bottom: 10px;
}

.lbw-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
  gap: 10px;
}

.lbw-card {
  border: 1px solid var(--lbw-border);
  border-radius: var(--lbw-radius);
  background: var(--dsw-alias-bg-base, transparent);
  padding: 12px 13px 10px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: 132px;
  transition: border-color 120ms ease, transform 120ms ease, background-color 120ms ease;
}

.lbw-card:hover {
  border-color: color-mix(in srgb, var(--lbw-brand) 45%, var(--lbw-border));
  background: color-mix(in srgb, var(--lbw-brand) 4%, var(--dsw-alias-bg-base, transparent));
}

.lbw-card:focus-visible {
  outline: 2px solid var(--lbw-brand);
  outline-offset: 1px;
}

.lbw-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lbw-system-chip {
  display: inline-flex;
  align-items: center;
  border: 1px solid currentColor;
  border-radius: 999px;
  padding: 0 7px;
  font-size: 10.5px;
  line-height: 17px;
  opacity: 0.9;
}

.lbw-kind {
  font-size: 10.5px;
  color: color-mix(in srgb, currentColor 52%, transparent);
}

.lbw-card-title {
  margin: 2px 0 0;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.lbw-card-path {
  font-size: 11px;
  color: color-mix(in srgb, currentColor 50%, transparent);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lbw-card-desc {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: color-mix(in srgb, currentColor 62%, transparent);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.lbw-card-foot {
  margin-top: auto;
  padding-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lbw-card-tag {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
  color: color-mix(in srgb, currentColor 48%, transparent);
  max-width: 130px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lbw-card-actions {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.lbw-empty {
  padding: 48px 12px;
  text-align: center;
  color: color-mix(in srgb, currentColor 55%, transparent);
  font-size: 12.5px;
}

.lbw-empty-title {
  font-size: 14px;
  font-weight: 600;
  color: inherit;
  margin-bottom: 4px;
}

.lbw-footer {
  margin-top: 14px;
  text-align: center;
  font-size: 11px;
  color: color-mix(in srgb, currentColor 48%, transparent);
}

.lbw-toast {
  position: fixed;
  left: 50%;
  bottom: 26px;
  transform: translateX(-50%);
  z-index: 40;
  background: rgba(20, 20, 20, 0.92);
  color: #fff;
  border-radius: 999px;
  padding: 8px 16px;
  font-size: 12px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
  max-width: min(560px, calc(100vw - 48px));
}


.lbw-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(15, 23, 42, 0.48);
  backdrop-filter: blur(2px);
}

.lbw-modal {
  width: min(820px, 100%);
  max-height: min(84vh, 760px);
  display: flex;
  flex-direction: column;
  background: var(--dsw-alias-bg-base, #fff);
  border: 1px solid var(--lbw-border-strong);
  border-radius: var(--lbw-radius-panel);
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.3);
  overflow: hidden;
}

.lbw-modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 18px;
  border-bottom: 1px solid var(--lbw-border);
}

.lbw-modal-head h2 {
  margin: 0 0 6px;
  font-size: 16px;
}

.lbw-wizard-steps {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 11px;
  color: color-mix(in srgb, currentColor 52%, transparent);
}

.lbw-wizard-step.is-current {
  color: var(--lbw-brand);
  font-weight: 650;
}

.lbw-wizard-step.is-done {
  color: inherit;
  opacity: 0.82;
}

.lbw-modal-body {
  padding: 16px 18px;
  overflow: auto;
  min-height: 280px;
}

.lbw-modal-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 18px;
  border-top: 1px solid var(--lbw-border);
}

.lbw-wizard-systems {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.lbw-wizard-system {
  appearance: none;
  text-align: left;
  border: 1px solid var(--lbw-border);
  background: var(--lbw-surface-soft);
  color: inherit;
  border-radius: var(--lbw-radius);
  padding: 14px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font: inherit;
}

.lbw-wizard-system:hover {
  border-color: var(--lbw-brand);
  background: color-mix(in srgb, var(--lbw-brand) 6%, transparent);
}

.lbw-wizard-system-dot {
  width: 8px;
  height: 8px;
  border-radius: 99px;
  display: inline-block;
}

.lbw-wizard-system-name {
  font-weight: 650;
  font-size: 14px;
}

.lbw-wizard-system-count {
  font-size: 12px;
  color: color-mix(in srgb, currentColor 62%, transparent);
}

.lbw-wizard-system-desc {
  font-size: 11px;
  color: color-mix(in srgb, currentColor 50%, transparent);
}

.lbw-wizard-subtitle {
  font-size: 12px;
  color: color-mix(in srgb, currentColor 60%, transparent);
  margin-bottom: 10px;
}

.lbw-wizard-categories {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.lbw-wizard-category {
  appearance: none;
  border: 1px solid var(--lbw-border);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  padding: 8px 10px;
  border-radius: var(--lbw-radius);
  display: flex;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  text-align: left;
}

.lbw-wizard-category:hover {
  border-color: var(--lbw-brand);
  color: var(--lbw-brand);
}

.lbw-wizard-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}

.lbw-wizard-toolbar .lbw-search {
  width: 280px;
}

.lbw-wizard-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lbw-wizard-item {
  width: 100%;
  appearance: none;
  border: 1px solid transparent;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  border-radius: var(--lbw-radius);
  padding: 8px 10px;
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
}

.lbw-wizard-item:hover {
  background: var(--lbw-surface);
  border-color: var(--lbw-border);
}

.lbw-wizard-item-main {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.lbw-wizard-item-name {
  font-weight: 600;
  font-size: 12.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lbw-wizard-item-path,
.lbw-wizard-item-desc {
  font-size: 11px;
  color: color-mix(in srgb, currentColor 55%, transparent);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lbw-wizard-item-kind {
  font-size: 10.5px;
  color: color-mix(in srgb, currentColor 50%, transparent);
  flex-shrink: 0;
}

.lbw-wizard-confirm {
  max-width: 620px;
}

.lbw-wizard-confirm-title {
  font-size: 16px;
  font-weight: 650;
  margin-bottom: 10px;
}

.lbw-wizard-confirm dl {
  margin: 0;
  display: grid;
  gap: 6px;
}

.lbw-wizard-confirm dl > div {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
  gap: 10px;
  font-size: 12px;
}

.lbw-wizard-confirm dt {
  color: color-mix(in srgb, currentColor 55%, transparent);
}

.lbw-wizard-confirm dd {
  margin: 0;
}

.lbw-wizard-confirm code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  background: var(--lbw-surface);
  border-radius: 4px;
  padding: 1px 4px;
}

.lbw-wizard-note {
  margin-top: 14px;
  font-size: 11.5px;
  color: color-mix(in srgb, currentColor 55%, transparent);
}

@media (max-width: 720px) {
  .lbw-modal-backdrop { padding: 12px; }
  .lbw-wizard-systems,
  .lbw-wizard-categories { grid-template-columns: 1fr; }
  .lbw-wizard-toolbar .lbw-search { width: 100%; }
}

@media (max-width: 920px) {
  .lbw-root { padding: 20px 16px 40px; }
  .lbw-header { align-items: flex-start; flex-direction: column; }
  .lbw-catalog-body { grid-template-columns: 1fr; }
  .lbw-categories {
    display: flex;
    gap: 6px;
    overflow-x: auto;
    border-right: 0;
    border-bottom: 1px solid var(--lbw-border);
    max-height: none;
    padding: 8px 10px;
  }
  .lbw-category {
    width: auto;
    white-space: nowrap;
    padding: 5px 10px !important;
  }
  .lbw-category-count { margin-left: 4px; }
  .lbw-search { width: 100%; }
  .lbw-catalog-tools { width: 100%; }
  .lbw-grid { grid-template-columns: 1fr; }
}
`

export function installStyles(): () => void {
  const existing = document.getElementById(STYLE_ID)
  if (existing !== null) return () => {}

  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = CSS
  document.head.append(style)

  return () => {
    style.remove()
  }
}