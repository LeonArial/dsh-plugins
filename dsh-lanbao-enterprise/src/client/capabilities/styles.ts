const STYLE_ID = 'lanbao-capabilities-styles'

const CSS = `
.lb-cap-root {
  --lb-cap-border: var(--dsw-alias-border-l1, rgba(120, 120, 120, 0.22));
  --lb-cap-border-strong: var(--dsw-alias-border-l2, rgba(120, 120, 120, 0.36));
  --lb-cap-surface: var(--dsw-alias-bg-layer-2, rgba(127, 127, 127, 0.08));
  --lb-cap-surface-soft: color-mix(in srgb, var(--lb-cap-surface) 55%, transparent);
  --lb-cap-muted: color-mix(in srgb, currentColor 60%, transparent);
  --lb-cap-brand: var(--dsw-alias-brand-primary, #0071e3);
  height: 100%;
  overflow: auto;
  padding: 28px 32px 56px;
  padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px));
  background: var(--dsw-alias-bg-base, transparent);
  color: inherit;
  font-size: 13px;
  line-height: 1.55;
}
.lb-cap-root *, .lb-cap-root *::before, .lb-cap-root *::after { box-sizing: border-box; }
.lb-cap-inner { width: 100%; max-width: 1240px; margin: 0 auto; }
.lb-cap-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 20px; flex-wrap: wrap; }
.lb-cap-head h1 { margin: 0; font-size: 24px; line-height: 1.2; letter-spacing: -0.02em; font-weight: 650; }
.lb-cap-head-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.lb-cap-sub { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; }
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
.lb-cap-empty-actions { display: flex; align-items: center; gap: 10px; }
.lb-cap-form { display: grid; gap: 12px; min-width: min(540px, 72vw); max-width: 620px; }
.lb-cap-field { display: grid; gap: 5px; }
.lb-cap-field > label { font-size: 12px; color: var(--lb-cap-muted); }
.lb-cap-field-inline { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.lb-cap-input { width: 100%; }
.lb-cap-textarea { width: 100%; min-height: 84px; resize: vertical; padding: 9px 11px; border-radius: 10px; border: 1px solid var(--lb-cap-border);
  background: transparent; color: inherit; font: inherit; line-height: 1.5; outline: none; }
.lb-cap-textarea:focus { border-color: var(--lb-cap-brand); }
.lb-cap-textarea.is-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
.lb-cap-form-error { padding: 8px 10px; border-radius: 8px; color: #b03a2e; background: color-mix(in srgb, #c0392b 9%, transparent); font-size: 12.5px; }
.lb-cap-modal-footer { display: flex; align-items: center; justify-content: flex-end; gap: 10px; }
.lb-cap-danger { color: #b03a2e; }
.lb-cap-toast { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 200; max-width: min(520px, 90vw);
  padding: 9px 16px; border-radius: 10px; background: #1f2328; color: #fff; font-size: 13px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, .22); }
@media (max-width: 720px) {
  .lb-cap-root { padding: 20px 16px 40px; padding-top: calc(20px + var(--dsh-frame-top-clearance, 0px)); }
  .lb-cap-row { align-items: stretch; flex-direction: column; }
  .lb-cap-row-actions { justify-content: flex-start; padding-left: 46px; }
  .lb-cap-form { min-width: 0; }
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