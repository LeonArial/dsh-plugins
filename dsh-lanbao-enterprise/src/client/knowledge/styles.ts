const STYLE_ID = 'lanbao-knowledge-styles'

const CSS = `
.lb-kb-root {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 24px 28px 28px;
  padding-top: calc(24px + var(--dsh-frame-top-clearance, 0px));
  background: var(--dsw-alias-bg-base, transparent);
  color: inherit;
  font-size: 13px;
  line-height: 1.55;
}
.lb-kb-root *, .lb-kb-root *::before, .lb-kb-root *::after { box-sizing: border-box; }
.lb-kb-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 16px; flex-wrap: wrap; }
.lb-kb-header h1 { margin: 0; font-size: 22px; line-height: 1.2; letter-spacing: -0.02em; font-weight: 650; }
.lb-kb-header-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.lb-kb-body { flex: 1; min-height: 0; display: grid; grid-template-columns: 260px minmax(0, 1fr); gap: 14px; }
.lb-kb-sidebar, .lb-kb-main {
  min-height: 0; min-width: 0; overflow: auto; border-radius: 14px; border: 1px solid var(--lb-cap-border);
  background: var(--lb-cap-surface-soft);
}
.lb-kb-sidebar { padding: 10px 8px; }
.lb-kb-main { display: flex; flex-direction: column; overflow: hidden; }
.lb-kb-section-title {
  display: flex; align-items: center; gap: 6px; padding: 6px 8px 4px; font-size: 11.5px; font-weight: 600;
  color: var(--lb-cap-muted); letter-spacing: .02em;
}
.lb-kb-tree-node { display: flex; align-items: center; gap: 2px; min-height: 30px; border-radius: 8px; }
.lb-kb-tree-node:hover { background: var(--lb-cap-surface); }
.lb-kb-tree-node.is-active { background: color-mix(in srgb, var(--lb-cap-brand) 12%, transparent); color: var(--lb-cap-brand); }
.lb-kb-tree-toggle {
  display: grid; place-items: center; flex: none; width: 20px; height: 26px; padding: 0; border: 0;
  background: transparent; color: inherit; opacity: .7; cursor: pointer;
}
.lb-kb-tree-toggle:hover { opacity: 1; }
.lb-kb-tree-label {
  display: flex; align-items: center; gap: 5px; flex: 1; min-width: 0; padding: 4px 6px 4px 0; border: 0;
  background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer;
}
.lb-kb-tree-label span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lb-kb-tree-label .lb-kb-tree-name { flex: 1; min-width: 0; }
.lb-kb-tree-status { flex: none; font-size: 11px; color: var(--lb-cap-muted); }
.lb-kb-tree-remove {
  display: grid; place-items: center; flex: none; width: 24px; height: 24px; margin-right: 4px; padding: 0;
  border: 0; border-radius: 6px; background: transparent; color: var(--lb-cap-muted); cursor: pointer; opacity: 0;
}
.lb-kb-tree-node:hover .lb-kb-tree-remove { opacity: .8; }
.lb-kb-tree-remove:hover { opacity: 1 !important; color: #b03a2e; background: color-mix(in srgb, #c0392b 10%, transparent); }
.lb-kb-toolbar {
  display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid var(--lb-cap-border);
  flex-wrap: wrap; flex: none;
}
.lb-kb-toolbar-title { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; }
.lb-kb-toolbar-title strong { font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lb-kb-toolbar-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.lb-kb-search { width: 220px; }
.lb-kb-file-list { flex: 1; min-height: 0; overflow: auto; padding: 4px 8px 12px; }
.lb-kb-file-row {
  display: flex; align-items: center; gap: 10px; padding: 9px 8px; border-radius: 10px; border-bottom: 1px solid color-mix(in srgb, var(--lb-cap-border) 55%, transparent);
}
.lb-kb-file-row:hover { background: var(--lb-cap-surface); }
.lb-kb-file-icon { display: grid; place-items: center; flex: none; width: 28px; height: 28px; border-radius: 8px; background: var(--lb-cap-surface); color: var(--lb-cap-muted); }
.lb-kb-file-main { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; padding: 0; border: 0; background: transparent; color: inherit; text-align: left; cursor: pointer; font: inherit; }
.lb-kb-file-text { min-width: 0; flex: 1; }
.lb-kb-file-name { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 550; }
.lb-kb-file-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 2px; color: var(--lb-cap-muted); font-size: 11.5px; }
.lb-kb-file-actions { display: flex; align-items: center; gap: 2px; flex: none; }
.lb-kb-pager { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 14px; border-top: 1px solid var(--lb-cap-border); color: var(--lb-cap-muted); font-size: 12px; flex: none; }
.lb-kb-pager-actions { display: flex; align-items: center; gap: 6px; }
.lb-kb-upload-status { padding: 6px 14px; border-bottom: 1px solid var(--lb-cap-border); color: var(--lb-cap-muted); font-size: 12px; flex: none; }
.lb-kb-select {
  width: 100%; min-width: 0; height: 36px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--lb-cap-border);
  background: var(--dsw-alias-bg-layer-1, transparent); color: inherit; font: inherit; outline: none;
}
.lb-kb-select:focus { border-color: var(--lb-cap-brand); }
.lb-kb-row-actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
.lb-kb-detail-grid { display: grid; gap: 8px; }
.lb-kb-detail-row { display: flex; gap: 10px; padding: 5px 0; border-bottom: 1px solid color-mix(in srgb, var(--lb-cap-border) 45%, transparent); }
.lb-kb-detail-row span:first-child { flex: none; width: 84px; color: var(--lb-cap-muted); font-size: 12px; }
.lb-kb-detail-row span:last-child { min-width: 0; flex: 1; overflow-wrap: anywhere; }
.lb-kb-chunk-list { display: grid; gap: 8px; max-height: 320px; overflow: auto; }
.lb-kb-chunk { padding: 8px 10px; border-radius: 10px; border: 1px solid var(--lb-cap-border); background: var(--lb-cap-surface-soft); white-space: pre-wrap; overflow-wrap: anywhere; font-size: 12.5px; }
.lb-kb-chunk-head { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; color: var(--lb-cap-muted); font-size: 11.5px; }
.lb-kb-perm-list { display: grid; gap: 6px; max-height: 240px; overflow: auto; }
.lb-kb-perm-row { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--lb-cap-border); }
.lb-kb-perm-row .lb-kb-perm-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lb-kb-files-preview { max-height: 320px; overflow: auto; border-radius: 10px; border: 1px solid var(--lb-cap-border); padding: 10px 12px; background: var(--lb-cap-surface-soft); }
.lb-kb-files-preview pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; font-size: 12.5px; }
.lb-kb-doc-editor { min-height: 260px; }
.lb-kb-share-code { padding: 8px 10px; border-radius: 8px; background: var(--lb-cap-surface); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; overflow-wrap: anywhere; }
.lb-kb-picker { display: grid; gap: 8px; }
.lb-kb-picker-tree { max-height: 280px; overflow: auto; border: 1px solid var(--lb-cap-border); border-radius: 10px; padding: 6px; }
.lb-kb-picker-node { display: flex; align-items: center; gap: 4px; min-height: 28px; border-radius: 7px; }
.lb-kb-picker-node:hover { background: var(--lb-cap-surface); }
.lb-kb-picker-node.is-selected { background: color-mix(in srgb, var(--lb-cap-brand) 12%, transparent); color: var(--lb-cap-brand); }
.lb-kb-picker-node button { display: flex; align-items: center; gap: 5px; flex: 1; min-width: 0; padding: 3px 6px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.lb-kb-picker-toggle { display: grid; place-items: center; width: 20px; height: 24px; border: 0; background: transparent; color: inherit; cursor: pointer; opacity: .65; }
.lb-kb-muted { color: var(--lb-cap-muted); }
.lb-kb-login { display: grid; place-items: center; gap: 12px; flex: 1; text-align: center; color: var(--lb-cap-muted); }
@media (max-width: 820px) {
  .lb-kb-body { grid-template-columns: 1fr; grid-template-rows: minmax(120px, 220px) minmax(0, 1fr); }
}
`

export function installKnowledgeStyles(): () => void {
  const existing = document.getElementById(STYLE_ID)
  if (existing) return () => {}
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = CSS
  document.head.append(style)
  return () => { style.remove() }
}
