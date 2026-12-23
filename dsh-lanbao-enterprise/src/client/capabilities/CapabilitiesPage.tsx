/**
 * 技能·连接器面板：广场（AI Portal 的 SkillHub / MCP 目录）与本地管理。
 * 所有安装和管理状态仅保存在本机；本地新建与编辑直接注册到 dsh。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import {
  Button,
  Checkbox,
  IconEditOutlineRegular,
  IconPlusOutlineRegular,
  IconRefreshOutlineRegular,
  IconSearchOutlineRegular,
  IconTrashOutlineRegular,
  Input,
  Modal,
  SegmentedControl,
  Switch,
  Tag,
} from '@deepseek-ai/dsh-client-ui-primitives'
import {
  CapabilityApiError,
  createMcp,
  createSkill,
  deleteMcp,
  deleteSkill,
  fetchMcpCatalog,
  fetchMcps,
  fetchSkillCatalog,
  fetchSkillDetail,
  fetchSkills,
  installMcp,
  installSkill,
  setMcpEnabled,
  setSkillEnabled,
  testMcp,
  updateMcp,
  updateSkill,
  type CatalogMcp,
  type CatalogSkill,
  type McpInput,
  type McpStatus,
  type StoredMcp,
  type StoredSkill,
} from './api.ts'
import { installCapabilitiesStyles } from './styles.ts'
import { useEnterpriseSession } from '../useEnterpriseSession.ts'

type TopTab = 'skills' | 'connectors'
type SubTab = 'plaza' | 'installed'

interface SkillFormState {
  mode: 'create' | 'edit'
  name: string
  description: string
  instructions: string
  busy: boolean
  error: string | null
}

interface McpFormState {
  mode: 'create' | 'edit'
  serverName?: string
  identifier: string
  displayName: string
  description: string
  transport: 'streamable-http' | 'stdio'
  url: string
  headersText: string
  command: string
  argsText: string
  envText: string
  cwd: string
  confirmed: boolean
  busy: boolean
  error: string | null
}

function firstChar(value: string): string {
  const trimmed = value.trim()
  return trimmed.length > 0 ? Array.from(trimmed)[0] ?? '·' : '·'
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function parseLines(text: string, separator: ':' | '='): { ok: true; value: Record<string, string> } | { ok: false; error: string } {
  const value: Record<string, string> = {}
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const index = line.indexOf(separator)
    if (index <= 0) {
      return { ok: false, error: `格式不正确：${line}` }
    }
    const key = line.slice(0, index).trim()
    const content = line.slice(index + 1).trim()
    if (!key) return { ok: false, error: `缺少名称：${line}` }
    value[key] = content
  }
  return { ok: true, value }
}

function mapLines(value: Record<string, string> | undefined, separator: ':' | '='): string {
  return Object.entries(value ?? {}).map(([key, content]) => `${key}${separator === ':' ? ': ' : '='}${content}`).join('\n')
}

function statusView(status: McpStatus): { label: string; className: string } {
  switch (status.state) {
    case 'connected':
      return {
        label: typeof status.toolCount === 'number' ? `已连接 · ${status.toolCount} 个工具` : '已连接',
        className: 'is-ok',
      }
    case 'connecting':
      return { label: '连接中', className: 'is-warn' }
    case 'reconnecting':
      return { label: '重连中', className: 'is-warn' }
    case 'waiting-credentials':
      return { label: '缺少凭据', className: 'is-bad' }
    case 'waiting-authorization':
      return { label: '等待授权', className: 'is-warn' }
    case 'failed':
      return { label: '连接失败', className: 'is-bad' }
    case 'closed':
      return { label: '已断开', className: 'is-bad' }
    case 'disabled':
      return { label: '已停用', className: '' }
    case 'unavailable':
      return { label: 'MCP 不可用', className: 'is-bad' }
    default:
      return { label: '等待连接', className: '' }
  }
}

export function CapabilitiesPage(_props: PropsRuntime<'main'>) {
  const session = useEnterpriseSession()
  const [tab, setTab] = useState<TopTab>('skills')
  const [sub, setSub] = useState<SubTab>('plaza')
  const [query, setQuery] = useState('')
  const [skills, setSkills] = useState<StoredSkill[]>([])
  const [mcps, setMcps] = useState<StoredMcp[]>([])
  const [skillCatalog, setSkillCatalog] = useState<CatalogSkill[]>([])
  const [mcpCatalog, setMcpCatalog] = useState<CatalogMcp[]>([])
  const [installedLoading, setInstalledLoading] = useState(true)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [catalogErrorCode, setCatalogErrorCode] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [skillForm, setSkillForm] = useState<SkillFormState | null>(null)
  const [mcpForm, setMcpForm] = useState<McpFormState | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    const removeStyles = installCapabilitiesStyles()
    return () => {
      alive.current = false
      removeStyles()
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    }
  }, [])

  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => {
      if (alive.current) setToast(null)
      toastTimer.current = null
    }, 4000)
  }, [])

  const loadInstalled = useCallback(async () => {
    try {
      const [nextSkills, nextMcps] = await Promise.all([fetchSkills(), fetchMcps()])
      if (!alive.current) return
      setSkills(nextSkills)
      setMcps(nextMcps)
    } catch (error) {
      if (alive.current) showToast(errorText(error))
    } finally {
      if (alive.current) setInstalledLoading(false)
    }
  }, [showToast])

  const loadCatalog = useCallback(async () => {
    if (!alive.current) return
    setCatalogLoading(true)
    setCatalogError(null)
    setCatalogErrorCode(null)
    try {
      const [nextSkills, nextMcps] = await Promise.all([fetchSkillCatalog(), fetchMcpCatalog()])
      if (!alive.current) return
      setSkillCatalog(nextSkills)
      setMcpCatalog(nextMcps)
    } catch (error) {
      if (!alive.current) return
      setCatalogError(errorText(error))
      setCatalogErrorCode(error instanceof CapabilityApiError ? error.code ?? null : null)
    } finally {
      if (alive.current) setCatalogLoading(false)
    }
  }, [])

  const refreshAll = useCallback(async () => {
    await Promise.all([loadInstalled(), loadCatalog()])
  }, [loadInstalled, loadCatalog])

  useEffect(() => {
    void loadInstalled()
    void loadCatalog()
  }, [loadInstalled, loadCatalog])

  // 登录态变化后重新拉取广场目录。
  useEffect(() => {
    if (session.status.loggedIn) void loadCatalog()
  }, [session.status.loggedIn, loadCatalog])

  // 连接状态来自 mcpManager，停留在连接器页时定时刷新。
  useEffect(() => {
    if (tab !== 'connectors') return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return
      void fetchMcps().then((next) => {
        if (alive.current) setMcps(next)
      }).catch(() => {})
    }, 3000)
    return () => { window.clearInterval(timer) }
  }, [tab])

  const runAction = useCallback(async (key: string, action: () => Promise<unknown>, successText?: string) => {
    setBusyKey(key)
    try {
      await action()
      if (successText) showToast(successText)
      await Promise.all([loadInstalled(), loadCatalog()])
      return true
    } catch (error) {
      showToast(errorText(error))
      return false
    } finally {
      if (alive.current) setBusyKey(null)
    }
  }, [loadInstalled, loadCatalog, showToast])

  const visibleSkills = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return skillCatalog
    return skillCatalog.filter((item) =>
      `${item.name} ${item.slug} ${item.description}`.toLowerCase().includes(keyword))
  }, [skillCatalog, query])

  const visibleMcps = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return mcpCatalog
    return mcpCatalog.filter((item) =>
      `${item.name} ${item.id} ${item.description} ${item.provider}`.toLowerCase().includes(keyword))
  }, [mcpCatalog, query])

  const visibleInstalledSkills = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return skills
    return skills.filter((item) =>
      `${item.name} ${item.displayName} ${item.description}`.toLowerCase().includes(keyword))
  }, [skills, query])

  const visibleInstalledMcps = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return mcps
    return mcps.filter((item) =>
      `${item.serverName} ${item.displayName} ${item.description}`.toLowerCase().includes(keyword))
  }, [mcps, query])

  async function handleInstallSkill(item: CatalogSkill): Promise<void> {
    await runAction(
      `skill:${item.slug}`,
      () => installSkill({
        slug: item.slug,
        namespace: item.namespace,
        name: item.name,
        description: item.description,
        version: item.version,
      }),
      `已安装「${item.name}」`,
    )
  }

  async function handleInstallMcp(item: CatalogMcp): Promise<void> {
    await runAction(
      `mcp:${item.id}`,
      () => installMcp({
        gatewayId: item.id,
        name: item.name,
        description: item.description,
        provider: item.provider,
      }),
      `已安装「${item.name}」`,
    )
  }

  async function handleToggleSkill(skill: StoredSkill, enabled: boolean): Promise<void> {
    await runAction(
      `skill-toggle:${skill.name}`,
      () => setSkillEnabled(skill.name, enabled),
      enabled ? '已启用' : '已停用',
    )
  }

  async function handleDeleteSkill(skill: StoredSkill): Promise<void> {
    if (!window.confirm(`删除技能「${skill.displayName || skill.name}」？本机保存的技能文件会一并删除。`)) return
    await runAction(`skill-delete:${skill.name}`, () => deleteSkill(skill.name), '已删除')
  }

  async function handleToggleMcp(entry: StoredMcp, enabled: boolean): Promise<void> {
    await runAction(
      `mcp-toggle:${entry.serverName}`,
      () => setMcpEnabled(entry.serverName, enabled),
      enabled ? '已启用' : '已停用',
    )
  }

  async function handleDeleteMcp(entry: StoredMcp): Promise<void> {
    if (!window.confirm(`删除连接器「${entry.displayName || entry.serverName}」？只会从本机移除。`)) return
    await runAction(`mcp-delete:${entry.serverName}`, () => deleteMcp(entry.serverName), '已删除')
  }

  async function handleTestMcp(entry: StoredMcp): Promise<void> {
    setBusyKey(`mcp-test:${entry.serverName}`)
    try {
      const result = await testMcp(entry.serverName)
      if (result.ok) {
        showToast(result.toolNames.length > 0
          ? `连接成功，发现 ${result.toolNames.length} 个工具`
          : '连接成功，服务器未提供工具')
      } else {
        showToast(`连接失败：${result.message}`)
      }
      await loadInstalled()
    } catch (error) {
      showToast(errorText(error))
    } finally {
      if (alive.current) setBusyKey(null)
    }
  }

  async function openEditSkill(name: string): Promise<void> {
    try {
      const detail = await fetchSkillDetail(name)
      setSkillForm({
        mode: 'edit',
        name: detail.name,
        description: detail.description,
        instructions: detail.instructions,
        busy: false,
        error: null,
      })
    } catch (error) {
      showToast(errorText(error))
    }
  }

  function openEditMcp(entry: StoredMcp): void {
    setMcpForm({
      mode: 'edit',
      serverName: entry.serverName,
      identifier: '',
      displayName: entry.displayName,
      description: entry.description,
      transport: entry.transport,
      url: entry.url ?? '',
      headersText: mapLines(entry.headers, ':'),
      command: entry.command ?? '',
      argsText: (entry.args ?? []).join('\n'),
      envText: mapLines(entry.env, '='),
      cwd: entry.cwd ?? '',
      confirmed: entry.transport !== 'stdio',
      busy: false,
      error: null,
    })
  }

  async function submitSkillForm(): Promise<void> {
    if (!skillForm || skillForm.busy) return
    const name = skillForm.name.trim()
    const description = skillForm.description.trim()
    if (!name || !description) {
      setSkillForm({ ...skillForm, error: '请填写名称和描述' })
      return
    }
    const key = skillForm.mode === 'create' ? 'skill-create' : `skill-edit:${skillForm.name}`
    setSkillForm({ ...skillForm, busy: true, error: null })
    setBusyKey(key)
    try {
      if (skillForm.mode === 'create') {
        await createSkill({ name, description, instructions: skillForm.instructions })
        showToast('技能已创建')
      } else {
        await updateSkill({ name: skillForm.name, description, instructions: skillForm.instructions })
        showToast('技能已保存')
      }
      setSkillForm(null)
      await Promise.all([loadInstalled(), loadCatalog()])
    } catch (error) {
      setSkillForm((current) => current === null ? null : { ...current, busy: false, error: errorText(error) })
    } finally {
      if (alive.current) setBusyKey(null)
    }
  }

  async function submitMcpForm(): Promise<void> {
    if (!mcpForm || mcpForm.busy) return
    const displayName = mcpForm.displayName.trim()
    if (!displayName) {
      setMcpForm({ ...mcpForm, error: '请填写名称' })
      return
    }
    let input: McpInput
    if (mcpForm.transport === 'stdio') {
      if (!mcpForm.command.trim()) {
        setMcpForm({ ...mcpForm, error: '请填写启动命令' })
        return
      }
      if (!mcpForm.confirmed) {
        setMcpForm({ ...mcpForm, error: '请确认本地命令会以当前用户权限运行' })
        return
      }
      const env = parseLines(mcpForm.envText, '=')
      if (!env.ok) {
        setMcpForm({ ...mcpForm, error: env.error })
        return
      }
      input = {
        displayName,
        description: mcpForm.description.trim(),
        transport: 'stdio',
        command: mcpForm.command.trim(),
        args: mcpForm.argsText.split('\n').map((line) => line.trim()).filter(Boolean),
        env: env.value,
        cwd: mcpForm.cwd.trim(),
      }
    } else {
      const url = mcpForm.url.trim()
      if (!url) {
        setMcpForm({ ...mcpForm, error: '请填写地址' })
        return
      }
      const headers = parseLines(mcpForm.headersText, ':')
      if (!headers.ok) {
        setMcpForm({ ...mcpForm, error: headers.error })
        return
      }
      input = {
        displayName,
        description: mcpForm.description.trim(),
        transport: 'streamable-http',
        url,
        headers: headers.value,
      }
    }
    const key = mcpForm.mode === 'create' ? 'mcp-create' : `mcp-edit:${mcpForm.serverName}`
    setMcpForm({ ...mcpForm, busy: true, error: null })
    setBusyKey(key)
    try {
      if (mcpForm.mode === 'create') {
        await createMcp({ ...input, identifier: mcpForm.identifier.trim() || undefined })
        showToast('连接器已创建')
      } else {
        await updateMcp(mcpForm.serverName ?? '', input)
        showToast('连接器已保存')
      }
      setMcpForm(null)
      await Promise.all([loadInstalled(), loadCatalog()])
    } catch (error) {
      setMcpForm((current) => current === null ? null : { ...current, busy: false, error: errorText(error) })
    } finally {
      if (alive.current) setBusyKey(null)
    }
  }

  const catalogNeedsLogin = !session.status.loggedIn
    || catalogErrorCode === 'not_authenticated'
    || catalogErrorCode === 'portal_auth_expired'
  const showLoginButton = !session.initializing && catalogNeedsLogin

  function renderSkillPlaza() {
    if (catalogLoading) return <div className="lb-cap-empty">正在加载…</div>
    if (visibleSkills.length === 0) {
      return <div className="lb-cap-empty">{skillCatalog.length === 0 ? '广场暂无技能' : '没有匹配的技能'}</div>
    }
    return (
      <div className="lb-cap-grid">
        {visibleSkills.map((item) => {
          const busy = busyKey === `skill:${item.slug}`
          return (
            <article className="lb-cap-card" key={`${item.namespace}:${item.slug}`}>
              <div className="lb-cap-card-top">
                <span className="lb-cap-mark is-skill" aria-hidden="true">{firstChar(item.name)}</span>
                <span className="lb-cap-card-name" title={item.name}>{item.name}</span>
              </div>
              <p className="lb-cap-card-desc" title={item.description}>{item.description}</p>
              <div className="lb-cap-card-meta">
                {item.version ? <Tag tone="outline">v{item.version}</Tag> : null}
                {item.downloadCount > 0 ? <span>{item.downloadCount} 次下载</span> : null}
              </div>
              <div className="lb-cap-card-foot">
                <span />
                {item.installed
                  ? <Tag tone="success">已安装</Tag>
                  : (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={busyKey !== null}
                      onClick={() => { void handleInstallSkill(item) }}
                    >
                      {busy ? '安装中…' : '安装'}
                    </Button>
                  )}
              </div>
            </article>
          )
        })}
      </div>
    )
  }

  function renderSkillInstalled() {
    if (installedLoading) return <div className="lb-cap-empty">正在加载…</div>
    if (visibleInstalledSkills.length === 0) {
      return (
        <div className="lb-cap-empty">
          {skills.length === 0 ? '还没有安装技能' : '没有匹配的技能'}
          {skills.length === 0 && (
            <div className="lb-cap-empty-actions">
              <Button variant="primary" size="md" icon={<IconPlusOutlineRegular size={16} />} onClick={() => {
                setSkillForm({ mode: 'create', name: '', description: '', instructions: '', busy: false, error: null })
              }}>新建技能</Button>
            </div>
          )}
        </div>
      )
    }
    return (
      <div className="lb-cap-list">
        {visibleInstalledSkills.map((skill) => (
          <div className="lb-cap-row" key={skill.name}>
            <div className="lb-cap-row-main">
              <span className="lb-cap-mark is-skill" aria-hidden="true">{firstChar(skill.displayName || skill.name)}</span>
              <div className="lb-cap-row-text">
                <div className="lb-cap-row-title">
                  <span title={skill.displayName || skill.name}>{skill.displayName || skill.name}</span>
                  <Tag tone={skill.source === 'hub' ? 'info' : 'neutral'}>{skill.source === 'hub' ? '广场' : '本地'}</Tag>
                  {!skill.enabled && <Tag tone="neutral">已停用</Tag>}
                </div>
                <p className="lb-cap-row-desc" title={skill.displayDescription || skill.description}>{skill.displayDescription || skill.description}</p>
                <div className="lb-cap-row-meta">
                  <span>{skill.name}</span>
                  {skill.version ? <span>v{skill.version}</span> : null}
                </div>
              </div>
            </div>
            <div className="lb-cap-row-actions">
              <Switch
                checked={skill.enabled}
                onChange={(next) => { void handleToggleSkill(skill, next) }}
                label={`${skill.enabled ? '停用' : '启用'} ${skill.displayName || skill.name}`}
                disabled={busyKey !== null}
              />
              <Button
                variant="ghost"
                size="sm"
                icon={<IconEditOutlineRegular size={14} />}
                disabled={busyKey !== null}
                onClick={() => { void openEditSkill(skill.name) }}
              >
                编辑
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="lb-cap-danger"
                icon={<IconTrashOutlineRegular size={14} />}
                disabled={busyKey !== null}
                onClick={() => { void handleDeleteSkill(skill) }}
              >
                删除
              </Button>
            </div>
          </div>
        ))}
      </div>
    )
  }

  function renderMcpPlaza() {
    if (catalogLoading) return <div className="lb-cap-empty">正在加载…</div>
    if (visibleMcps.length === 0) {
      return <div className="lb-cap-empty">{mcpCatalog.length === 0 ? '广场暂无连接器' : '没有匹配的连接器'}</div>
    }
    return (
      <div className="lb-cap-grid">
        {visibleMcps.map((item) => {
          const busy = busyKey === `mcp:${item.id}`
          return (
            <article className="lb-cap-card" key={item.id}>
              <div className="lb-cap-card-top">
                <span className="lb-cap-mark is-mcp" aria-hidden="true">{firstChar(item.name)}</span>
                <span className="lb-cap-card-name" title={item.name}>{item.name}</span>
              </div>
              <p className="lb-cap-card-desc" title={item.description}>{item.description}</p>
              <div className="lb-cap-card-meta">
                {item.provider ? <Tag tone="outline">{item.provider}</Tag> : null}
                {!item.supported ? <Tag tone="neutral">仅网页端</Tag> : null}
              </div>
              <div className="lb-cap-card-foot">
                <span />
                {item.installed
                  ? <Tag tone="success">已安装</Tag>
                  : (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!item.supported || busyKey !== null}
                      title={item.supported ? undefined : '沙箱插件暂不支持在桌面端安装'}
                      onClick={() => { void handleInstallMcp(item) }}
                    >
                      {busy ? '安装中…' : '安装'}
                    </Button>
                  )}
              </div>
            </article>
          )
        })}
      </div>
    )
  }

  function renderMcpInstalled() {
    if (installedLoading) return <div className="lb-cap-empty">正在加载…</div>
    if (visibleInstalledMcps.length === 0) {
      return (
        <div className="lb-cap-empty">
          {mcps.length === 0 ? '还没有连接器' : '没有匹配的连接器'}
          {mcps.length === 0 && (
            <div className="lb-cap-empty-actions">
              <Button variant="primary" size="md" icon={<IconPlusOutlineRegular size={16} />} onClick={() => {
                setMcpForm({
                  mode: 'create',
                  identifier: '',
                  displayName: '',
                  description: '',
                  transport: 'streamable-http',
                  url: '',
                  headersText: '',
                  command: '',
                  argsText: '',
                  envText: '',
                  cwd: '',
                  confirmed: false,
                  busy: false,
                  error: null,
                })
              }}>新建连接器</Button>
            </div>
          )}
        </div>
      )
    }
    return (
      <div className="lb-cap-list">
        {visibleInstalledMcps.map((entry) => {
          const status = statusView(entry.status)
          const testing = busyKey === `mcp-test:${entry.serverName}`
          const address = entry.transport === 'stdio'
            ? [entry.command, ...(entry.args ?? [])].filter(Boolean).join(' ')
            : entry.url || (entry.source === 'gateway' ? '蓝宝 MCP 网关' : '')
          const lastError = typeof entry.status.lastError === 'string' ? entry.status.lastError : ''
          return (
            <div className="lb-cap-row" key={entry.serverName}>
              <div className="lb-cap-row-main">
                <span className="lb-cap-mark is-mcp" aria-hidden="true">{firstChar(entry.displayName || entry.serverName)}</span>
                <div className="lb-cap-row-text">
                  <div className="lb-cap-row-title">
                    <span title={entry.displayName || entry.serverName}>{entry.displayName || entry.serverName}</span>
                    <Tag tone={entry.source === 'gateway' ? 'info' : 'neutral'}>{entry.source === 'gateway' ? '广场' : '本地'}</Tag>
                    <span className={`lb-cap-status ${status.className}`} title={lastError || undefined}>
                      <span className="lb-cap-dot" aria-hidden="true" />
                      {status.label}
                    </span>
                  </div>
                  <p className="lb-cap-row-desc" title={entry.description}>{entry.description}</p>
                  <div className="lb-cap-row-meta">
                    <span>{entry.serverName}</span>
                    {address ? <span title={address}>{address.length > 72 ? `${address.slice(0, 72)}…` : address}</span> : null}
                  </div>
                  {lastError && (entry.status.state === 'failed' || entry.status.state === 'reconnecting'
                    || entry.status.state === 'waiting-credentials') ? (
                      <div className="lb-cap-row-meta lb-cap-row-error" title={lastError}>{lastError}</div>
                    ) : null}
                </div>
              </div>
              <div className="lb-cap-row-actions">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!entry.enabled || busyKey !== null}
                  onClick={() => { void handleTestMcp(entry) }}
                >
                  {testing ? '测试中…' : '测试'}
                </Button>
                <Switch
                  checked={entry.enabled}
                  onChange={(next) => { void handleToggleMcp(entry, next) }}
                  label={`${entry.enabled ? '停用' : '启用'} ${entry.displayName || entry.serverName}`}
                  disabled={busyKey !== null}
                />
                {entry.source === 'local' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<IconEditOutlineRegular size={14} />}
                    disabled={busyKey !== null}
                    onClick={() => { openEditMcp(entry) }}
                  >
                    编辑
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="lb-cap-danger"
                  icon={<IconTrashOutlineRegular size={14} />}
                  disabled={busyKey !== null}
                  onClick={() => { void handleDeleteMcp(entry) }}
                >
                  删除
                </Button>
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div className="lb-cap-root">
      <div className="lb-cap-inner">
        <header className="lb-cap-head">
          <h1>技能·连接器</h1>
          <div className="lb-cap-head-actions">
            <SegmentedControl
              id="lb-cap-kind"
              value={tab}
              options={[
                { value: 'skills', label: '技能' },
                { value: 'connectors', label: '连接器' },
              ]}
              onChange={(next) => { setTab(next); setQuery('') }}
              label="类型"
            />
            <Button
              variant="outline"
              size="md"
              icon={<IconRefreshOutlineRegular size={16} />}
              onClick={() => { void refreshAll() }}
              disabled={busyKey !== null || catalogLoading}
            >
              刷新
            </Button>
          </div>
        </header>

        <div className="lb-cap-sub">
          <SegmentedControl
            id="lb-cap-view"
            value={sub}
            options={[
              { value: 'plaza', label: '广场' },
              { value: 'installed', label: '已安装' },
            ]}
            onChange={(next) => { setSub(next); setQuery('') }}
            label="视图"
          />
          <div className="lb-cap-tools">
            <Input
              className="lb-cap-search"
              icon={<IconSearchOutlineRegular size={16} />}
              value={query}
              onChange={(event) => { setQuery(event.target.value) }}
              placeholder={tab === 'skills' ? '搜索技能' : '搜索连接器'}
              aria-label="搜索"
            />
          </div>
          {sub === 'installed' && (
            <Button
              variant="primary"
              size="md"
              icon={<IconPlusOutlineRegular size={16} />}
              disabled={busyKey !== null}
              onClick={() => {
                if (tab === 'skills') {
                  setSkillForm({ mode: 'create', name: '', description: '', instructions: '', busy: false, error: null })
                } else {
                  setMcpForm({
                    mode: 'create',
                    identifier: '',
                    displayName: '',
                    description: '',
                    transport: 'streamable-http',
                    url: '',
                    headersText: '',
                    command: '',
                    argsText: '',
                    envText: '',
                    cwd: '',
                    confirmed: false,
                    busy: false,
                    error: null,
                  })
                }
              }}
            >
              {tab === 'skills' ? '新建技能' : '新建连接器'}
            </Button>
          )}
        </div>

        {sub === 'plaza' && catalogError !== null && (
          <div className="lb-cap-error" role="alert">
            <span>{catalogError}</span>
            <div className="lb-cap-error-actions">
              {showLoginButton && (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={session.busy}
                  onClick={() => { void session.login() }}
                >
                  {session.busy ? '登录中…' : '登录企业账号'}
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => { void loadCatalog() }}>重试</Button>
            </div>
          </div>
        )}

        {tab === 'skills'
          ? (sub === 'plaza' ? renderSkillPlaza() : renderSkillInstalled())
          : (sub === 'plaza' ? renderMcpPlaza() : renderMcpInstalled())}
      </div>

      {skillForm !== null && (
        <Modal
          open
          onClose={() => { if (!skillForm.busy) setSkillForm(null) }}
          title={skillForm.mode === 'create' ? '新建技能' : '编辑技能'}
          closeLabel="关闭"
          footer={(
            <div className="lb-cap-modal-footer">
              <Button variant="ghost" size="md" disabled={skillForm.busy} onClick={() => { setSkillForm(null) }}>取消</Button>
              <Button variant="primary" size="md" disabled={skillForm.busy} onClick={() => { void submitSkillForm() }}>
                {skillForm.busy ? '保存中…' : skillForm.mode === 'create' ? '创建' : '保存'}
              </Button>
            </div>
          )}
        >
          <div className="lb-cap-form">
            {skillForm.error && <div className="lb-cap-form-error" role="alert">{skillForm.error}</div>}
            <div className="lb-cap-field">
              <label htmlFor="lb-cap-skill-name">名称</label>
              <Input
                id="lb-cap-skill-name"
                className="lb-cap-input"
                value={skillForm.name}
                disabled={skillForm.busy || skillForm.mode === 'edit'}
                placeholder="weekly-report"
                onChange={(event) => { setSkillForm({ ...skillForm, name: event.target.value }) }}
              />
            </div>
            <div className="lb-cap-field">
              <label htmlFor="lb-cap-skill-desc">描述</label>
              <textarea
                id="lb-cap-skill-desc"
                className="lb-cap-textarea"
                rows={3}
                value={skillForm.description}
                disabled={skillForm.busy}
                placeholder="说明这个技能做什么、什么时候使用"
                onChange={(event) => { setSkillForm({ ...skillForm, description: event.target.value }) }}
              />
            </div>
            <div className="lb-cap-field">
              <label htmlFor="lb-cap-skill-content">指令</label>
              <textarea
                id="lb-cap-skill-content"
                className="lb-cap-textarea"
                rows={12}
                value={skillForm.instructions}
                disabled={skillForm.busy}
                placeholder="Markdown 指令内容"
                onChange={(event) => { setSkillForm({ ...skillForm, instructions: event.target.value }) }}
              />
            </div>
          </div>
        </Modal>
      )}

      {mcpForm !== null && (
        <Modal
          open
          onClose={() => { if (!mcpForm.busy) setMcpForm(null) }}
          title={mcpForm.mode === 'create' ? '新建连接器' : '编辑连接器'}
          closeLabel="关闭"
          footer={(
            <div className="lb-cap-modal-footer">
              <Button variant="ghost" size="md" disabled={mcpForm.busy} onClick={() => { setMcpForm(null) }}>取消</Button>
              <Button variant="primary" size="md" disabled={mcpForm.busy} onClick={() => { void submitMcpForm() }}>
                {mcpForm.busy ? '保存中…' : mcpForm.mode === 'create' ? '创建' : '保存'}
              </Button>
            </div>
          )}
        >
          <div className="lb-cap-form">
            {mcpForm.error && <div className="lb-cap-form-error" role="alert">{mcpForm.error}</div>}
            <div className="lb-cap-field">
              <label htmlFor="lb-cap-mcp-name">名称</label>
              <Input
                id="lb-cap-mcp-name"
                className="lb-cap-input"
                value={mcpForm.displayName}
                disabled={mcpForm.busy}
                placeholder="我的连接器"
                onChange={(event) => { setMcpForm({ ...mcpForm, displayName: event.target.value }) }}
              />
            </div>
            <div className="lb-cap-field">
              <label htmlFor="lb-cap-mcp-desc">描述</label>
              <Input
                id="lb-cap-mcp-desc"
                className="lb-cap-input"
                value={mcpForm.description}
                disabled={mcpForm.busy}
                placeholder="可选"
                onChange={(event) => { setMcpForm({ ...mcpForm, description: event.target.value }) }}
              />
            </div>
            {mcpForm.mode === 'create' && (
              <div className="lb-cap-field">
                <label htmlFor="lb-cap-mcp-id">标识</label>
                <Input
                  id="lb-cap-mcp-id"
                  className="lb-cap-input"
                  value={mcpForm.identifier}
                  disabled={mcpForm.busy}
                  placeholder="可选，用于工具名，例如 weather"
                  onChange={(event) => { setMcpForm({ ...mcpForm, identifier: event.target.value }) }}
                />
              </div>
            )}
            <div className="lb-cap-field">
              <span>类型</span>
              <div className="lb-cap-field-inline">
                <SegmentedControl
                  id="lb-cap-mcp-transport"
                  value={mcpForm.transport}
                  options={[
                    { value: 'streamable-http', label: '远程 HTTP' },
                    { value: 'stdio', label: '本地命令' },
                  ]}
                  onChange={(next) => { setMcpForm({ ...mcpForm, transport: next, error: null }) }}
                  label="连接类型"
                  disabled={mcpForm.busy}
                />
              </div>
            </div>
            {mcpForm.transport === 'streamable-http' ? (
              <>
                <div className="lb-cap-field">
                  <label htmlFor="lb-cap-mcp-url">地址</label>
                  <Input
                    id="lb-cap-mcp-url"
                    className="lb-cap-input"
                    value={mcpForm.url}
                    disabled={mcpForm.busy}
                    placeholder="https://example.com/mcp"
                    onChange={(event) => { setMcpForm({ ...mcpForm, url: event.target.value }) }}
                  />
                </div>
                <div className="lb-cap-field">
                  <label htmlFor="lb-cap-mcp-headers">请求头</label>
                  <textarea
                    id="lb-cap-mcp-headers"
                    className="lb-cap-textarea is-code"
                    rows={3}
                    value={mcpForm.headersText}
                    disabled={mcpForm.busy}
                    placeholder="每行 Key: Value"
                    onChange={(event) => { setMcpForm({ ...mcpForm, headersText: event.target.value }) }}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="lb-cap-field">
                  <label htmlFor="lb-cap-mcp-command">命令</label>
                  <Input
                    id="lb-cap-mcp-command"
                    className="lb-cap-input"
                    value={mcpForm.command}
                    disabled={mcpForm.busy}
                    placeholder="npx"
                    onChange={(event) => { setMcpForm({ ...mcpForm, command: event.target.value }) }}
                  />
                </div>
                <div className="lb-cap-field">
                  <label htmlFor="lb-cap-mcp-args">参数</label>
                  <textarea
                    id="lb-cap-mcp-args"
                    className="lb-cap-textarea is-code"
                    rows={3}
                    value={mcpForm.argsText}
                    disabled={mcpForm.busy}
                    placeholder="每行一个参数"
                    onChange={(event) => { setMcpForm({ ...mcpForm, argsText: event.target.value }) }}
                  />
                </div>
                <div className="lb-cap-field">
                  <label htmlFor="lb-cap-mcp-env">环境变量</label>
                  <textarea
                    id="lb-cap-mcp-env"
                    className="lb-cap-textarea is-code"
                    rows={3}
                    value={mcpForm.envText}
                    disabled={mcpForm.busy}
                    placeholder="KEY=VALUE"
                    onChange={(event) => { setMcpForm({ ...mcpForm, envText: event.target.value }) }}
                  />
                </div>
                <div className="lb-cap-field">
                  <label htmlFor="lb-cap-mcp-cwd">工作目录</label>
                  <Input
                    id="lb-cap-mcp-cwd"
                    className="lb-cap-input"
                    value={mcpForm.cwd}
                    disabled={mcpForm.busy}
                    placeholder="可选"
                    onChange={(event) => { setMcpForm({ ...mcpForm, cwd: event.target.value }) }}
                  />
                </div>
                <div className="lb-cap-field">
                  <Checkbox
                    checked={mcpForm.confirmed}
                    disabled={mcpForm.busy}
                    onChange={(next) => { setMcpForm({ ...mcpForm, confirmed: next }) }}
                    label="我确认：该命令会在本机以当前用户权限运行"
                  />
                </div>
              </>
            )}
          </div>
        </Modal>
      )}

      {toast !== null && <div className="lb-cap-toast" role="status">{toast}</div>}
    </div>
  )
}