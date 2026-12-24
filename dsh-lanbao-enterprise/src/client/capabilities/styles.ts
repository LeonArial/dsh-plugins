const STYLE_ID = 'lanbao-capabilities-styles'

const CSS = `
.lb-cap-root,
.lb-cap-modal.lb-cap-modal {
  --lb-cap-border: var(--dsw-alias-border-l1, rgba(120, 120, 120, 0.22));
  --lb-cap-border-strong: var(--dsw-alias-border-l2, rgba(120, 120, 120, 0.36));
  --lb-cap-surface: var(--dsw-alias-bg-layer-2, rgba(127, 127, 127, 0.08));
  --lb-cap-surface-soft: color-mix(in srgb, var(--lb-cap-surface) 55%, transparent);
  --lb-cap-muted: color-mix(in srgb, currentColor 60%, transparent);
  --lb-cap-brand: var(--dsw-alias-brand-primary, #0071e3);
}
.lb-cap-root {
  height: 100%;
  overflow: auto;
  padding: 28px 32px 56px;
  padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px));
  background: var(--dsw-alias-bg-base, transparent);
  color: inherit;
  font-size: 13px;
  line-height: 1.55;
}
.lb-cap-root *, .lb-cap-root *::before, .lb-cap-root *::after,
.lb-cap-modal.lb-cap-modal *, .lb-cap-modal.lb-cap-modal *::before, .lb-cap-modal.lb-cap-modal *::after {
  box-sizing: border-box;
}
.lb-cap-inner { width: 100%; max-width: 1240px; margin: 0 auto; }
.lb-cap-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 20px; flex-wrap: wrap; }
.lb-cap-head h1 { margin: 0; font-size: 24px; line-height: 1.2; letter-spacing: -0.02em; font-weight: 650; }
.lb-cap-head-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.lb-cap-sub { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; }
.lb-cap-sub-actions { display: flex; align-items: center; gap: 8px; flex: none; flex-wrap: wrap; }
.lb-cap-tools { display: flex; align-items: center; gap: 10px; flex: 1; min-width: 220px; }
.lb-cap-search { flex: 1; max-width: 360px; }
.lb-cap-error { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; padding: 10px 14px; border-radius: 10px;
  border: 1px solid color-mix(in srgb, #c0392b 28%, transparent); background: color-mix(in srgb, #c0392b 8%, transparent); color: inherit; }
.lb-cap-error-actions { display: flex; align-items: center; gap: 8px; flex: none; }
.lb-cap-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
.lb-cap-card { display: flex; flex-direction: column; gap: 10px; min-width: 0; padding: 16px; border-radius: 14px; border: 1px solid var(--lb-cap-border);
  background: var(--lb-cap-surface-soft); transition: border-color .15s, background-color .15s; }
.lb-cap-card:hover { border-color: var(--lb-cap-border-strong); background: var(--lb-cap-surface); }
.lb-cap-card-top { display: flex; align-items: center; gap: 10px; min-width: 0; }
.lb-cap-mark { display: grid; place-items: center; flex: none; width: 34px; height: 34px; border-radius: 10px; background: var(--lb-cap-surface);
  color: inherit; font-size: 15px; font-weight: 650; }
.lb-cap-mark.is-skill { color: #0b6b95; background: color-mix(in srgb, #0b6b95 12%, transparent); }
.lb-cap-mark.is-mcp { color: #5b4bc4; background: color-mix(in srgb, #5b4bc4 12%, transparent); }
.lb-cap-card-name { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; font-weight: 600; }
.lb-cap-card-desc { margin: 0; min-height: 40px; color: var(--lb-cap-muted); font-size: 12.5px; line-height: 1.55;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.lb-cap-card-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; color: var(--lb-cap-muted); font-size: 12px; }
.lb-cap-card-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: auto; padding-top: 2px; }
.lb-cap-list { display: flex; flex-direction: column; gap: 10px; }
.lb-cap-row { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-radius: 14px; border: 1px solid var(--lb-cap-border); background: var(--lb-cap-surface-soft); }
.lb-cap-row-main { display: flex; align-items: flex-start; gap: 12px; flex: 1; min-width: 0; }
.lb-cap-row-text { min-width: 0; flex: 1; }
.lb-cap-row-title { display: flex; align-items: center; gap: 8px; min-width: 0; flex-wrap: wrap; font-size: 14px; font-weight: 600; }
.lb-cap-row-title span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.lb-cap-row-desc { margin: 2px 0 0; color: var(--lb-cap-muted); font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lb-cap-row-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 4px; color: var(--lb-cap-muted); font-size: 12px; }
.lb-cap-row-error { color: #b03a2e; }
.lb-cap-row-actions { display: flex; align-items: center; gap: 6px; flex: none; flex-wrap: wrap; justify-content: flex-end; }
.lb-cap-status { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--lb-cap-muted); white-space: nowrap; }
.lb-cap-dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; opacity: .65; flex: none; }
.lb-cap-status.is-ok { color: #1c7c54; }
.lb-cap-status.is-ok .lb-cap-dot { background: #1c7c54; opacity: 1; }
.lb-cap-status.is-warn { color: #9a6700; }
.lb-cap-status.is-warn .lb-cap-dot { background: #9a6700; opacity: 1; }
.lb-cap-status.is-bad { color: #b03a2e; }
.lb-cap-status.is-bad .lb-cap-dot { background: #b03a2e; opacity: 1; }
.lb-cap-empty { display: grid; place-items: center; gap: 12px; padding: 56px 16px; color: var(--lb-cap-muted); text-align: center; }
.lb-cap-empty-compact { padding: 24px 12px; }
.lb-cap-empty-actions { display: flex; align-items: center; gap: 10px; }
.lb-cap-modal.lb-cap-modal { width: min(620px, calc(100vw - 48px)); max-height: calc(100vh - 48px); }
.lb-cap-modal.lb-cap-modal.is-wide { width: min(780px, calc(100vw - 48px)); }
.lb-cap-form { display: grid; gap: 14px; min-width: 0; max-width: none; max-height: min(60vh, 700px); overflow-y: auto; overflow-x: hidden; padding-right: 4px; }
.lb-cap-field { display: grid; gap: 5px; min-width: 0; }
.lb-cap-field > label, .lb-cap-field > span { font-size: 12px; color: var(--lb-cap-muted); }
.lb-cap-field-inline { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
.lb-cap-form .lb-cap-input { display: flex; width: 100%; min-width: 0; height: 36px; border-radius: var(--dsw-radius-md, 10px);
  border: 1px solid var(--lb-cap-border); background: var(--dsw-alias-bg-layer-1, transparent); }
.lb-cap-form .lb-cap-input:focus-within { border-color: var(--lb-cap-brand); }
.lb-cap-form .lb-cap-input input { min-width: 0; font-size: 13px; }
.lb-cap-textarea { display: block; width: 100%; min-width: 0; min-height: 84px; resize: vertical; padding: 9px 11px; border-radius: 10px;
  border: 1px solid var(--lb-cap-border); background: var(--dsw-alias-bg-layer-1, transparent); color: inherit; font: inherit; line-height: 1.5; outline: none; }
.lb-cap-textarea::placeholder { color: var(--lb-cap-muted); }
.lb-cap-textarea:focus { border-color: var(--lb-cap-brand); }
.lb-cap-textarea.is-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
.lb-cap-form-error { padding: 8px 10px; border-radius: 8px; color: #b03a2e; background: color-mix(in srgb, #c0392b 9%, transparent); font-size: 12.5px; }
.lb-cap-modal-footer { display: flex; align-items: center; justify-content: flex-end; gap: 10px; }
.lb-cap-danger { color: #b03a2e; }
.lb-cap-toast { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 200; max-width: min(520px, 90vw);
  padding: 9px 16px; border-radius: 10px; background: #1f2328; color: #fff; font-size: 13px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, .22); }

/* 可点击卡片与行 */
.lb-cap-card.is-clickable, .lb-cap-row-main.is-clickable { cursor: pointer; }
.lb-cap-card.is-clickable:focus-visible { outline: 2px solid var(--lb-cap-brand); outline-offset: 2px; }

/* 详情视图 */
.lb-cap-detail { display: flex; flex-direction: column; gap: 14px; }
.lb-cap-detail-bar { display: flex; align-items: center; justify-content: space-between; min-height: 32px; }
.lb-cap-detail-grid { display: grid; grid-template-columns: minmax(0, 1fr) 288px; gap: 20px; align-items: start; }
.lb-cap-detail-main { min-width: 0; }
.lb-cap-detail-head { padding-bottom: 4px; }
.lb-cap-detail-badges { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.lb-cap-detail-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-top: 10px; }
.lb-cap-detail-title-row h1 { margin: 0; min-width: 0; font-size: 26px; line-height: 1.25; letter-spacing: -0.02em; font-weight: 650; overflow-wrap: anywhere; }
.lb-cap-detail-actions { display: flex; align-items: center; gap: 8px; flex: none; flex-wrap: wrap; justify-content: flex-end; }
.lb-cap-detail-actions-row { display: flex; align-items: center; gap: 6px; }
.lb-cap-detail-switch { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: var(--lb-cap-muted); white-space: nowrap; }
.lb-cap-detail-owner { display: inline-flex; align-items: center; gap: 8px; margin-top: 10px; padding: 3px 10px 3px 3px; border: 1px solid var(--lb-cap-border);
  border-radius: 999px; font-size: 12.5px; color: var(--lb-cap-muted); max-width: 100%; }
.lb-cap-detail-avatar { display: grid; place-items: center; flex: none; width: 22px; height: 22px; border-radius: 50%;
  background: color-mix(in srgb, var(--lb-cap-brand) 14%, transparent); color: var(--lb-cap-brand); font-size: 11px; font-weight: 600; }
.lb-cap-detail-desc { margin: 10px 0 0; color: var(--lb-cap-muted); font-size: 13.5px; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
.lb-cap-detail-tabs { margin-top: 18px; padding-bottom: 10px; border-bottom: 1px solid var(--lb-cap-border); }
.lb-cap-detail-body { margin-top: 16px; }
.lb-cap-detail-side { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.lb-cap-side-card { min-width: 0; padding: 10px; border-radius: 14px; border: 1px solid var(--lb-cap-border); background: var(--lb-cap-surface-soft); }
.lb-cap-side-card h2 { display: flex; align-items: center; gap: 7px; margin: 0 0 6px; padding: 4px 6px; font-size: 13px; font-weight: 600; }
.lb-cap-side-card h2 span { margin-left: auto; color: var(--lb-cap-muted); font-size: 12px; font-weight: 400; font-variant-numeric: tabular-nums; }
.lb-cap-file-list { list-style: none; margin: 0; padding: 0; max-height: 310px; overflow-y: auto; }
.lb-cap-file-item { display: flex; align-items: center; gap: 8px; width: 100%; padding: 6px 7px; border: 0; border-radius: 7px; background: transparent; color: inherit;
  font: inherit; font-size: 12px; text-align: left; cursor: pointer; }
.lb-cap-file-item:hover { background: var(--lb-cap-surface); }
.lb-cap-file-item.is-active { background: color-mix(in srgb, var(--lb-cap-brand) 11%, transparent); color: var(--lb-cap-brand); }
.lb-cap-file-item-path { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.lb-cap-file-item-size { flex: none; color: var(--lb-cap-muted); font-size: 11px; font-variant-numeric: tabular-nums; }
.lb-cap-file-item.is-active .lb-cap-file-item-size { color: inherit; opacity: .75; }
.lb-cap-info-list { margin: 0; padding: 0 6px 2px; }
.lb-cap-info-list > div { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 7px 0; border-top: 1px solid color-mix(in srgb, var(--lb-cap-border) 60%, transparent); font-size: 12.5px; }
.lb-cap-info-list > div:first-child { border-top: 0; }
.lb-cap-info-list > div.is-block { display: block; }
.lb-cap-info-list dt { flex: none; color: var(--lb-cap-muted); }
.lb-cap-info-list dd { margin: 0; min-width: 0; text-align: right; overflow-wrap: anywhere; }
.lb-cap-info-list > div.is-block dd { margin-top: 4px; text-align: left; white-space: pre-wrap; }
.lb-cap-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
.lb-cap-file-view { border: 1px solid var(--lb-cap-border); border-radius: 14px; overflow: hidden; background: var(--lb-cap-surface-soft); }
.lb-cap-file-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 9px 14px; border-bottom: 1px solid var(--lb-cap-border); font-size: 12px; }
.lb-cap-file-path { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.lb-cap-file-size { flex: none; color: var(--lb-cap-muted); font-variant-numeric: tabular-nums; }
.lb-cap-file-source { margin: 0; padding: 14px 16px; max-height: 620px; overflow: auto; font: 12px/1.65 ui-monospace, SFMono-Regular, Menlo, monospace; white-space: pre; tab-size: 2; }

/* Markdown 概览 */
.lb-cap-md-card { padding: 22px 26px; border: 1px solid var(--lb-cap-border); border-radius: 14px; background: var(--lb-cap-surface-soft); }
.lb-cap-md { color: inherit; font-size: 13.5px; line-height: 1.75; overflow-wrap: anywhere; }
.lb-cap-md > :first-child { margin-top: 0; }
.lb-cap-md > :last-child { margin-bottom: 0; }
.lb-cap-md h1 { margin: 0 0 16px; padding-bottom: 10px; border-bottom: 1px solid var(--lb-cap-border); font-size: 22px; line-height: 1.3; font-weight: 650; }
.lb-cap-md h2 { margin: 22px 0 10px; padding-bottom: 7px; border-bottom: 1px solid var(--lb-cap-border); font-size: 17px; line-height: 1.35; font-weight: 650; }
.lb-cap-md h3 { margin: 18px 0 8px; font-size: 15px; font-weight: 600; }
.lb-cap-md h4 { margin: 14px 0 6px; font-size: 14px; font-weight: 600; }
.lb-cap-md p { margin: 10px 0; }
.lb-cap-md ul, .lb-cap-md ol { margin: 10px 0; padding-left: 22px; }
.lb-cap-md li { margin: 4px 0; }
.lb-cap-md a { color: var(--lb-cap-brand); text-decoration: underline; text-underline-offset: 2px; }
.lb-cap-md code.lb-cap-md-inline-code { padding: 1px 5px; border-radius: 5px; background: var(--lb-cap-surface); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
.lb-cap-md-code { margin: 12px 0; padding: 12px 14px; border-radius: 10px; border: 1px solid var(--lb-cap-border); background: var(--lb-cap-surface);
  overflow-x: auto; font: 12px/1.6 ui-monospace, SFMono-Regular, Menlo, monospace; white-space: pre; }
.lb-cap-md-code code { font: inherit; }
.lb-cap-md blockquote { margin: 12px 0; padding: 8px 14px; border-left: 3px solid var(--lb-cap-border-strong); color: var(--lb-cap-muted); }
.lb-cap-md hr { margin: 18px 0; border: 0; border-top: 1px solid var(--lb-cap-border); }
.lb-cap-md-table-wrap { margin: 12px 0; overflow-x: auto; }
.lb-cap-md table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.lb-cap-md th, .lb-cap-md td { padding: 7px 10px; border: 1px solid var(--lb-cap-border); text-align: left; vertical-align: top; }
.lb-cap-md th { background: var(--lb-cap-surface); font-weight: 600; }
.lb-cap-md-task { list-style: none; display: flex; align-items: flex-start; gap: 8px; }
.lb-cap-md-check { flex: none; width: 13px; height: 13px; margin-top: 5px; border: 1px solid var(--lb-cap-border-strong); border-radius: 3px; }
.lb-cap-md-check.is-done { background: var(--lb-cap-brand); border-color: var(--lb-cap-brand); }

/* 编辑器布局 */
.lb-cap-section { display: grid; gap: 10px; min-width: 0; }
.lb-cap-section-title { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0; font-size: 12px; font-weight: 600;
  color: var(--lb-cap-muted); letter-spacing: 0.04em; }
.lb-cap-grid-2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; min-width: 0; }
.lb-cap-grid-2 > * { min-width: 0; }
.lb-cap-checks { display: flex; align-items: center; gap: 18px; flex-wrap: wrap; }
.lb-cap-check-row { display: flex; align-items: center; gap: 8px; }
.lb-cap-md-preview { min-height: 260px; max-height: 420px; overflow-y: auto; padding: 16px 18px; border: 1px solid var(--lb-cap-border); border-radius: 10px; background: var(--lb-cap-surface-soft); }
.lb-cap-file-editor { display: grid; gap: 10px; }
.lb-cap-file-card { display: grid; gap: 8px; padding: 10px; border: 1px solid var(--lb-cap-border); border-radius: 10px; background: var(--lb-cap-surface-soft); }
.lb-cap-file-card-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
.lb-cap-file-card-head .lb-cap-input { flex: 1; min-width: 0; }
.lb-cap-file-binary { padding: 8px 10px; border: 1px dashed var(--lb-cap-border-strong); border-radius: 8px; color: var(--lb-cap-muted); font-size: 12px; }
.lb-cap-file-editor { min-height: 0; }
.lb-cap-tree-card { max-height: 260px; overflow-y: auto; padding: 6px; border: 1px solid var(--lb-cap-border); border-radius: 10px; background: var(--lb-cap-surface-soft); }
.lb-cap-tree-list { list-style: none; margin: 0; padding: 0; }
.lb-cap-tree-row { display: flex; align-items: center; gap: 6px; min-width: 0; min-height: 26px; padding-right: 8px; border-radius: 6px; font-size: 12.5px; }
.lb-cap-tree-row:hover { background: var(--lb-cap-surface); }
.lb-cap-tree-dir-icon { display: inline-flex; align-items: center; flex: none; color: var(--lb-cap-muted); }
.lb-cap-tree-file-icon { flex: none; color: var(--lb-cap-muted); }
.lb-cap-tree-name { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lb-cap-tree-size { flex: none; color: var(--lb-cap-muted); font-size: 11px; font-variant-numeric: tabular-nums; }
.lb-cap-tree-row .lb-cap-tree-remove { width: 22px; min-width: 22px; height: 22px; padding: 0 !important; color: var(--lb-cap-muted); opacity: .75; }
.lb-cap-tree-row .lb-cap-tree-remove:hover { color: #b03a2e; background: color-mix(in srgb, #c0392b 10%, transparent); opacity: 1; }
.lb-cap-import-section { display: grid; gap: 10px; min-width: 0; }
.lb-cap-import-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 12px; font-weight: 600; color: var(--lb-cap-muted); }
.lb-cap-dropzone { display: flex; align-items: center; gap: 12px; min-width: 0; padding: 18px 16px; border: 1px dashed var(--lb-cap-border-strong);
  border-radius: 12px; background: var(--lb-cap-surface-soft); cursor: pointer; outline: none; transition: border-color .15s, background-color .15s; }
.lb-cap-dropzone:hover, .lb-cap-dropzone.is-over { border-color: var(--lb-cap-brand); background: color-mix(in srgb, var(--lb-cap-brand) 7%, transparent); }
.lb-cap-dropzone:focus-visible { outline: 2px solid var(--lb-cap-brand); outline-offset: 2px; }
.lb-cap-dropzone-icon { display: grid; place-items: center; flex: none; width: 40px; height: 40px; border-radius: 10px;
  background: var(--lb-cap-surface); color: var(--lb-cap-brand); }
.lb-cap-dropzone-text { display: grid; gap: 2px; min-width: 0; flex: 1; }
.lb-cap-dropzone-text strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13.5px; font-weight: 600; }
.lb-cap-dropzone-text span { color: var(--lb-cap-muted); font-size: 12px; }
.lb-cap-import-actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
.lb-cap-import-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px;
  border: 1px solid var(--lb-cap-border); border-radius: 10px; background: var(--lb-cap-surface-soft); min-width: 0; }
.lb-cap-import-text { min-width: 0; flex: 1; }
.lb-cap-import-text .lb-cap-row-title { flex-wrap: nowrap; }
.lb-cap-import-action { display: flex; align-items: center; justify-content: flex-end; flex: none; min-width: 64px; }
.lb-cap-import-list { display: grid; gap: 8px; align-content: start; max-height: 340px; overflow-y: auto; padding-right: 2px; }
.lb-cap-import-file { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12.5px; color: var(--lb-cap-muted); }
.lb-cap-kv { display: grid; gap: 8px; min-width: 0; }
.lb-cap-kv-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) auto; gap: 8px; align-items: center; min-width: 0; }
.lb-cap-kv-row > * { min-width: 0; }
.lb-cap-icon-btn { padding: 0 !important; width: 30px; min-width: 30px; justify-content: center; }
.lb-cap-warn { display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; border-radius: 10px; border: 1px solid color-mix(in srgb, #9a6700 30%, transparent);
  background: color-mix(in srgb, #9a6700 8%, transparent); font-size: 12.5px; color: inherit; }
.lb-cap-empty-actions { display: flex; align-items: center; gap: 10px; }
@media (max-width: 960px) {
  .lb-cap-detail-grid { grid-template-columns: minmax(0, 1fr); }
  .lb-cap-side-card:first-child { order: 2; }
}
@media (max-width: 720px) {
  .lb-cap-root { padding: 20px 16px 40px; padding-top: calc(20px + var(--dsh-frame-top-clearance, 0px)); }
  .lb-cap-row { align-items: stretch; flex-direction: column; }
  .lb-cap-row-actions { justify-content: flex-start; padding-left: 46px; }
  .lb-cap-form { min-width: 0; }
  .lb-cap-grid-2 { grid-template-columns: minmax(0, 1fr); }
  .lb-cap-detail-title-row { flex-direction: column; }
  .lb-cap-detail-actions { justify-content: flex-start; }
  .lb-cap-md-card { padding: 16px 16px; }
}
`

/** 注入页面样式，返回移除函数。 */
export function installCapabilitiesStyles(): () => void {
  if (typeof document === 'undefined') return () => {}
  if (document.getElementById(STYLE_ID)) return () => {}
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = CSS
  document.head.appendChild(style)
  return () => { style.remove() }
}