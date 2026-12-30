import type { Dispatch, SetStateAction } from 'react'
import type { ProviderId, SettingsDraft, StateResponse } from './types.ts'
import { PROVIDER_META } from './types.ts'

const PROVIDER_ORDER: ProviderId[] = ['auto', 'openrouter', 'vercel', 'custom', 'ollama', 'chatgpt']

export interface SettingsPanelProps {
  state: StateResponse
  draft: SettingsDraft
  setDraft: Dispatch<SetStateAction<SettingsDraft>>
  saving: boolean
  installing: boolean
  onSave: () => void
  onRefresh: () => void
  onInstallRuntime: () => void
  onOpenPane: (pane: 'accessibility' | 'screen' | 'microphone') => void
  onOpenApp: (settings?: boolean) => void
  onOpenUrl: (target: 'github' | 'releases' | 'readme' | 'license') => void
  onOpenFolder: (target: 'runtime' | 'data') => void
}

function PermissionBadge({ value }: { value: boolean | null }) {
  if (value === true) return <span className="lbos-badge is-ok">已授权</span>
  if (value === false) return <span className="lbos-badge is-bad">未授权</span>
  return <span className="lbos-badge is-muted">未检测</span>
}

export function SettingsPanel({
  state,
  draft,
  setDraft,
  saving,
  installing,
  onSave,
  onRefresh,
  onInstallRuntime,
  onOpenPane,
  onOpenApp,
  onOpenUrl,
  onOpenFolder,
}: SettingsPanelProps) {
  const meta = PROVIDER_META[draft.provider]
  const runtime = state.runtime
  const permissions = state.permissions
  const app = state.app
  const isDarwin = permissions.platform === 'darwin'
  const keySlot = meta.keySlot
  const keyStatus = keySlot && state.settings.keys[keySlot]
  const providerDescription = meta.description

  function update(patch: Partial<SettingsDraft>): void {
    setDraft(prev => ({ ...prev, ...patch }))
  }

  function changeProvider(value: ProviderId): void {
    update({ provider: value, apiKey: '', clearKey: false })
  }

  return (
    <div className="lbos-view">
      <div className="lbos-section-head">
        <div>
          <h2>模型与权限</h2>
          <p>配置 OpenSky 使用的视觉模型、运行时位置与系统权限。API Key 只保存在本机，浏览器不会读取已保存的 Key。</p>
        </div>
        <div className="lbos-section-actions">
          <button type="button" className="lbos-btn lbos-btn-sm" onClick={onRefresh}>重新检测</button>
        </div>
      </div>

      <div className="lbos-settings-grid">
        <form
          className="lbos-form"
          onSubmit={(event) => {
            event.preventDefault()
            onSave()
          }}
        >
          <section className="lbos-card">
            <h3>模型服务</h3>
            <div className="lbos-form">
              <label className="lbos-field">
                <span className="lbos-field-label">Provider</span>
                <select
                  className="lbos-select"
                  value={draft.provider}
                  onChange={event => changeProvider(event.target.value as ProviderId)}
                >
                  {PROVIDER_ORDER.map(id => (
                    <option key={id} value={id}>{PROVIDER_META[id].label}</option>
                  ))}
                </select>
                <span className="lbos-field-hint">{providerDescription}</span>
                <span className="lbos-field-hint">
                  对应环境变量：<span className="lbos-mono">{meta.env}</span>
                </span>
              </label>

              {draft.provider !== 'auto' ? (
                <label className="lbos-field">
                  <span className="lbos-field-label">模型 ID</span>
                  <input
                    className="lbos-input"
                    type="text"
                    value={draft.model}
                    onChange={event => update({ model: event.target.value })}
                    placeholder={meta.modelPlaceholder}
                    spellCheck={false}
                    autoComplete="off"
                  />
                  <span className="lbos-field-hint">
                    {draft.provider === 'custom'
                      ? '自定义网关必填，OpenSky 会把模型 ID 原样发给网关。'
                      : draft.provider === 'ollama' && !draft.model.trim()
                        ? `留空使用默认 ${meta.defaultModel}；本地需先拉取该模型。`
                        : '留空使用该服务的默认模型；需选择支持截图理解的视觉模型。'}
                  </span>
                </label>
              ) : null}

              {draft.provider === 'custom' ? (
                <label className="lbos-field">
                  <span className="lbos-field-label">Base URL</span>
                  <input
                    className="lbos-input"
                    type="url"
                    value={draft.customBaseUrl}
                    onChange={event => update({ customBaseUrl: event.target.value })}
                    placeholder="https://gateway.example.com/v1"
                    spellCheck={false}
                    autoComplete="off"
                  />
                  <span className="lbos-field-hint">
                    对应 <span className="lbos-mono">OPENSKY_CUSTOM_BASE_URL</span>。若留空但环境变量里已设置，也会自动使用环境变量。
                  </span>
                </label>
              ) : null}

              {keySlot ? (
                <label className="lbos-field">
                  <span className="lbos-field-label">API Key</span>
                  <input
                    className="lbos-input"
                    type="password"
                    value={draft.apiKey}
                    onChange={event => update({ apiKey: event.target.value })}
                    placeholder={
                      draft.clearKey
                        ? '保存后将清除已保存的 Key'
                        : keyStatus?.saved
                          ? '已保存（留空保持不变）'
                          : keyStatus?.env
                            ? '环境变量已提供（留空沿用）'
                            : '粘贴 API Key'
                    }
                    disabled={draft.clearKey}
                    spellCheck={false}
                    autoComplete="new-password"
                  />
                  <span className="lbos-key-state">
                    {keyStatus?.saved ? <b>已保存到本机</b> : '未保存 API Key'}
                    {' · '}
                    {keyStatus?.env ? '环境变量已提供' : '环境变量未提供'}
                    {draft.provider === 'custom' ? ' · Key 可选，视网关要求' : ''}
                  </span>
                  {keyStatus?.saved ? (
                    <label className="lbos-check" style={{ marginTop: 2 }}>
                      <input
                        type="checkbox"
                        checked={draft.clearKey}
                        onChange={event => update({ clearKey: event.target.checked, apiKey: event.target.checked ? '' : draft.apiKey })}
                      />
                      清除本机已保存的 Key
                    </label>
                  ) : null}
                  <span className="lbos-field-hint">
                    Key 以明文保存在本机 <span className="lbos-mono">~/.dsh/lanbao-opensky/data.json</span>（权限 0600），仅用于启动 OpenSky 子进程。
                  </span>
                </label>
              ) : (
                <div className="lbos-field-hint">
                  {draft.provider === 'auto'
                    ? '自动检测不读取已保存的 Key；如需在蓝宝内保存 Key，请选择具体 Provider。'
                    : '当前 Provider 不需要 API Key。'}
                </div>
              )}
            </div>
          </section>

          <section className="lbos-card">
            <h3>OpenSky 运行时</h3>
            <div className="lbos-detail-list" style={{ marginBottom: 10 }}>
              <div className="lbos-detail-row">
                <span>状态</span>
                <span>
                  {runtime.ready
                    ? <span className="lbos-badge is-ok">已就绪{runtime.version ? ` · v${runtime.version}` : ''}</span>
                    : <span className="lbos-badge is-bad">未就绪</span>}
                </span>
              </div>
              <div className="lbos-detail-row">
                <span>当前路径</span>
                <span className="lbos-mono">{runtime.path}</span>
              </div>
              {!runtime.ready && runtime.missing.length > 0 ? (
                <div className="lbos-detail-row">
                  <span>缺少文件</span>
                  <span className="lbos-mono">{runtime.missing.join('、')}</span>
                </div>
              ) : null}
            </div>
            {!runtime.ready ? (
              <div className="lbos-callout is-warn" style={{ marginBottom: 10 }}>
                <div>
                  <div className="lbos-callout-title">运行时还没装好</div>
                  <div className="lbos-callout-text">
                    一键安装会从 GitHub 下载 OpenSky 源码并执行 npm 生产依赖安装，需要网络和本机 Node/npm（推荐 Node 22+），首次可能耗时 1–3 分钟。
                  </div>
                </div>
                <button type="button" className="lbos-btn lbos-btn-primary" disabled={installing} onClick={onInstallRuntime}>
                  {installing ? '安装中…' : '下载并安装运行时'}
                </button>
              </div>
            ) : null}
            <label className="lbos-field">
              <span className="lbos-field-label">运行时目录</span>
              <input
                className="lbos-input"
                type="text"
                value={draft.runtimePath}
                onChange={event => update({ runtimePath: event.target.value })}
                placeholder="留空使用 ~/.dsh/lanbao-opensky/runtime"
                spellCheck={false}
                autoComplete="off"
              />
              <span className="lbos-field-hint">
                可留空使用默认目录，也可指向已克隆并安装生产依赖的 OpenSky 仓库目录（需包含 app/headless/cli.js 和 node_modules/koffi）。
              </span>
            </label>
            <div className="lbos-form-actions" style={{ marginTop: 8 }}>
              <button type="button" className="lbos-btn lbos-btn-sm" onClick={onRefresh}>重新检测运行时</button>
              {runtime.ready ? (
                <button type="button" className="lbos-btn lbos-btn-ghost lbos-btn-sm" disabled={installing} onClick={onInstallRuntime}>
                  {installing ? '修复中…' : '修复运行时依赖'}
                </button>
              ) : null}
              <button type="button" className="lbos-btn lbos-btn-ghost lbos-btn-sm" onClick={() => onOpenFolder('runtime')}>
                打开运行时目录
              </button>
            </div>
          </section>

          <div className="lbos-form-actions">
            <button type="submit" className="lbos-btn lbos-btn-primary" disabled={saving}>
              {saving ? '保存中…' : '保存设置'}
            </button>
            <button type="button" className="lbos-btn" disabled={saving} onClick={onRefresh}>恢复为已保存</button>
            <span className="lbos-field-hint">保存后新的请求立即生效，无需重启蓝宝。</span>
          </div>
        </form>

        <div className="lbos-side">
          <section className="lbos-side-card">
            <h3>系统权限{isDarwin ? '（macOS）' : ''}</h3>
            {isDarwin ? (
              <>
                <div className="lbos-perm-list">
                  <div className="lbos-perm-row">
                    <div className="lbos-perm-info">
                      <div className="lbos-perm-name">辅助功能 Accessibility</div>
                      <div className="lbos-perm-desc">模型点击、滚动、键入等桌面输入需要此权限。</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <PermissionBadge value={permissions.accessibility} />
                      <button type="button" className="lbos-btn lbos-btn-sm" onClick={() => onOpenPane('accessibility')}>去设置</button>
                    </div>
                  </div>
                  <div className="lbos-perm-row">
                    <div className="lbos-perm-info">
                      <div className="lbos-perm-name">屏幕录制 Screen Recording</div>
                      <div className="lbos-perm-desc">模型需要截取当前主屏来理解画面；审批时也需要校验目标区域。</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <PermissionBadge value={permissions.screenRecording} />
                      <button type="button" className="lbos-btn lbos-btn-sm" onClick={() => onOpenPane('screen')}>去设置</button>
                    </div>
                  </div>
                </div>
                <p className="lbos-side-note">
                  本地命令（如打开下载文件夹、向下滚动）不依赖模型；屏幕截图需要「屏幕录制」，点击操作需要「辅助功能」。授权后如仍显示未授权，请重启蓝宝再检测。
                </p>
                <div className="lbos-form-actions" style={{ marginTop: 8 }}>
                  <button type="button" className="lbos-btn lbos-btn-sm" onClick={onRefresh}>重新检测权限</button>
                </div>
                {permissions.note ? <p className="lbos-side-note">{permissions.note}</p> : null}
              </>
            ) : (
              <p className="lbos-side-note">
                当前系统为 {permissions.platform}。{permissions.note || 'OpenSky 需要的桌面权限请按系统提示授予。'}
              </p>
            )}
          </section>

          <section className="lbos-side-card">
            <h3>OpenSky 官方桌面端</h3>
            <div className="lbos-detail-list" style={{ marginBottom: 10 }}>
              <div className="lbos-detail-row">
                <span>状态</span>
                <span>
                  {app.installed
                    ? <span className="lbos-badge is-ok">已安装{app.version ? ` · v${app.version}` : ''}</span>
                    : <span className="lbos-badge is-muted">未安装</span>}
                </span>
              </div>
              {app.installed ? (
                <div className="lbos-detail-row">
                  <span>路径</span>
                  <span className="lbos-mono">{app.path}</span>
                </div>
              ) : null}
            </div>
            <p className="lbos-side-note" style={{ marginTop: 0, marginBottom: 10 }}>
              桌面端提供语音、悬浮条、工作流、录屏、编号控件等完整交互；它的模型 Key 在 OpenSky 自己的设置中配置，与本插件的文本控制台分开。
            </p>
            <div className="lbos-form-actions">
              {app.installed ? (
                <>
                  <button type="button" className="lbos-btn lbos-btn-primary lbos-btn-sm" onClick={() => onOpenApp(false)}>启动桌面端</button>
                  <button type="button" className="lbos-btn lbos-btn-sm" onClick={() => onOpenApp(true)}>打开桌面端设置</button>
                </>
              ) : (
                <button type="button" className="lbos-btn lbos-btn-primary lbos-btn-sm" onClick={() => onOpenUrl('releases')}>打开下载页</button>
              )}
              <button type="button" className="lbos-btn lbos-btn-ghost lbos-btn-sm" onClick={() => onOpenUrl('github')}>GitHub</button>
            </div>
          </section>

          <section className="lbos-side-card">
            <h3>本机数据与安全</h3>
            <div className="lbos-detail-list">
              <div className="lbos-detail-row">
                <span>数据目录</span>
                <span className="lbos-mono">~/.dsh/lanbao-opensky/</span>
              </div>
              <div className="lbos-detail-row">
                <span>配置文件</span>
                <span className="lbos-mono">data.json（0600）</span>
              </div>
            </div>
            <p className="lbos-side-note">
              模型请求会把当前主屏截图发送给你选择的 Provider；本地命令不会上传截图。对敏感页面请先切换或关闭。
            </p>
            <div className="lbos-form-actions" style={{ marginTop: 8 }}>
              <button type="button" className="lbos-btn lbos-btn-sm" onClick={() => onOpenFolder('data')}>打开数据目录</button>
              <button type="button" className="lbos-btn lbos-btn-ghost lbos-btn-sm" onClick={() => onOpenUrl('license')}>MIT 许可证</button>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}