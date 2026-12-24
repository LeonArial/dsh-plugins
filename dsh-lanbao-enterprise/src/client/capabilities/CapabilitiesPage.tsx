/**
 * 技能·连接器面板：广场（SkillHub / MCP 目录）与本地管理。
 * 技能支持 SkillHub 风格详情、文件预览与结构化新建/编辑；连接器支持本地新建与状态管理。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import {
  Button,
  Checkbox,
  IconDownloadOutlineRegular,
  IconEditOutlineRegular,
  IconPlusOutlineRegular,
  IconRefreshOutlineRegular,
  IconSearchOutlineRegular,
  IconSparkleRegular,
  IconTrashOutlineRegular,
  IconUploadOutlineRegular,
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
  importScannedMcp,
  importScannedSkill,
  importSkillZip,
  installMcp,
  installSkill,
  scanAgentSkills,
  scanLocalMcps,
  setMcpEnabled,
  setSkillEnabled,
  testMcp,
  updateMcp,
  updateSkill,
  type CatalogMcp,
  type CatalogSkill,
  type ExtraSkillFile,
  type McpInput,
  type McpStatus,
  type ScannedAgentSkill,
  type ScannedMcpServer,
  type StoredMcp,
  type StoredSkill,
} from './api.ts'
import { KeyValueEditor, type KeyValueRow } from './KeyValueEditor.tsx'
import { MarkdownView } from './Markdown.tsx'
import { SkillDetailView, type SkillDetailTarget } from './SkillDetailView.tsx'
import { installCapabilitiesStyles } from './styles.ts'
import { useEnterpriseSession } from '../useEnterpriseSession.ts'

type TopTab = 'skills' | 'connectors'
type SubTab = 'plaza' | 'installed'

const SKILL_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const SKILL_TEMPLATE = `## 适用场景
-

## 工作流程
1.

## 输出要求
-

## 注意事项
-
`

interface SkillEditorFile extends ExtraSkillFile {
  binary?: boolean
  size?: number
}

interface SkillFormState {
  mode: 'create' | 'edit'
  source?: 'hub' | 'local'
  name: string
  description: string
  whenToUse: string
  instructions: string
  modelInvocable: boolean
  userInvocable: boolean
  files: SkillEditorFile[]
  tab: 'edit' | 'preview'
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
  headerRows: KeyValueRow[]
  command: string
  argsText: string
  envRows: KeyValueRow[]
  cwd: string
  confirmed: boolean
  busy: boolean
  error: string | null
}

function firstChar(value: string): string {
  const trimmed = value.trim()
  return trimmed.length > 0 ? Array.from(trimmed)[0] ?? '·' : '·'
}

const TEXT_FILE_EXTENSIONS = new Set([
  '.md', '.mdx', '.txt', '.py', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.json',
  '.yaml', '.yml', '.toml', '.ini', '.cfg', '.conf', '.sh', '.bash', '.zsh', '.html',
  '.htm', '.css', '.scss', '.xml', '.csv', '.sql', '.env', '.svg',
])

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function formatBytes(size: number): string {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`
  if (size >= 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${size} B`
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return btoa(binary)
}

function isTextFile(file: File): boolean {
  if (file.type.startsWith('text/')) return true
  if (['application/json', 'application/xml', 'application/javascript', 'application/x-yaml', 'application/yaml'].includes(file.type)) {
    return true
  }
  const lowered = file.name.toLowerCase()
  const dot = lowered.lastIndexOf('.')
  return dot >= 0 && TEXT_FILE_EXTENSIONS.has(lowered.slice(dot))
}

function recordToRows(map?: Record<string, string>): KeyValueRow[] {
  return Object.entries(map ?? {}).map(([key, value]) => ({ key, value }))
}

function rowsToRecord(rows: KeyValueRow[], label: string): { ok: true; value: Record<string, string> } | { ok: false; error: string } {
  const value: Record<string, string> = {}
  for (const row of rows) {
    const key = row.key.trim()
    const content = row.value.trim()
    if (!key) {
      if (content) return { ok: false, error: `${label}缺少名称` }
      continue
    }
    value[key] = content
  }
  return { ok: true, value }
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
  const [sub, setSub] = useState<SubTab>('installed')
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
  const [detailTarget, setDetailTarget] = useState<SkillDetailTarget | null>(null)
  const [skillForm, setSkillForm] = useState<SkillFormState | null>(null)
  const [mcpForm, setMcpForm] = useState<McpFormState | null>(null)
  const [skillImportOpen, setSkillImportOpen] = useState(false)
  const [skillImportMode, setSkillImportMode] = useState<'zip' | 'scan'>('zip')
  const [zipDragOver, setZipDragOver] = useState(false)
  const [zipFile, setZipFile] = useState<File | null>(null)
  const [agentScanItems, setAgentScanItems] = useState<ScannedAgentSkill[]>([])
  const [agentScanLoading, setAgentScanLoading] = useState(false)
  const [agentScanError, setAgentScanError] = useState<string | null>(null)
  const [mcpImportOpen, setMcpImportOpen] = useState(false)
  const [mcpScanItems, setMcpScanItems] = useState<ScannedMcpServer[]>([])
  const [mcpScanLoading, setMcpScanLoading] = useState(false)
  const [mcpScanError, setMcpScanError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const zipInputRef = useRef<HTMLInputElement>(null)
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

  useEffect(() => {
    if (session.status.loggedIn) void loadCatalog()
  }, [session.status.loggedIn, loadCatalog])

  useEffect(() => {
    if (tab !== 'connectors' || detailTarget !== null) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return
      void fetchMcps().then((next) => {
        if (alive.current) setMcps(next)
      }).catch(() => {})
    }, 3000)
    return () => { window.clearInterval(timer) }
  }, [tab, detailTarget])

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
    const ok = await runAction(`skill-delete:${skill.name}`, () => deleteSkill(skill.name), '已删除')
    if (ok && detailTarget?.kind === 'installed' && detailTarget.name === skill.name) {
      setDetailTarget(null)
    }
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
      const contentMap = new Map((detail.extraFiles ?? []).map((file) => [file.path, file.content ?? '']))
      const files: SkillEditorFile[] = (detail.files ?? [])
        .filter((file) => file.path.toLowerCase() !== 'skill.md')
        .map((file) => {
          const content = contentMap.get(file.path)
          if (content !== undefined) return { path: file.path, content }
          return { path: file.path, keep: true, binary: true, size: file.size }
        })
      setSkillForm({
        mode: 'edit',
        source: detail.source,
        name: detail.name,
        description: detail.description,
        whenToUse: detail.whenToUse ?? '',
        instructions: detail.instructions,
        modelInvocable: detail.modelInvocable !== false,
        userInvocable: detail.userInvocable !== false,
        files,
        tab: 'edit',
        busy: false,
        error: null,
      })
    } catch (error) {
      showToast(errorText(error))
    }
  }

  function openCreateSkill(): void {
    setSkillForm({
      mode: 'create',
      source: 'local',
      name: '',
      description: '',
      whenToUse: '',
      instructions: '',
      modelInvocable: true,
      userInvocable: true,
      files: [],
      tab: 'edit',
      busy: false,
      error: null,
    })
  }

  function openCreateMcp(): void {
    setMcpForm({
      mode: 'create',
      identifier: '',
      displayName: '',
      description: '',
      transport: 'streamable-http',
      url: '',
      headerRows: [],
      command: '',
      argsText: '',
      envRows: [],
      cwd: '',
      confirmed: false,
      busy: false,
      error: null,
    })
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
      headerRows: recordToRows(entry.headers),
      command: entry.command ?? '',
      argsText: (entry.args ?? []).join('\n'),
      envRows: recordToRows(entry.env),
      cwd: entry.cwd ?? '',
      confirmed: entry.transport !== 'stdio',
      busy: false,
      error: null,
    })
  }

  async function handlePickSkillFiles(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (files.length === 0) return
    const picked: SkillEditorFile[] = []
    let validationError: string | null = null
    for (const file of files) {
      const path = file.name
      if (!path || path.startsWith('.')) {
        validationError = `不支持的文件名：${path || '空文件名'}`
        break
      }
      if (path.toLowerCase() === 'skill.md') {
        validationError = 'SKILL.md 由上方指令内容编辑，不能作为附加文件添加'
        break
      }
      if (isTextFile(file)) {
        if (file.size > 512 * 1024) {
          validationError = `文件内容超过 512KB：${path}`
          break
        }
        picked.push({ path, content: await file.text() })
      } else {
        if (file.size > 10 * 1024 * 1024) {
          validationError = `文件超过 10MB 上限：${path}`
          break
        }
        picked.push({
          path,
          base64: arrayBufferToBase64(await file.arrayBuffer()),
          binary: true,
          size: file.size,
        })
      }
    }
    setSkillForm((current) => {
      if (current === null) return null
      if (validationError) return { ...current, error: validationError }
      const map = new Map(current.files.map((file) => [file.path, file]))
      for (const file of picked) map.set(file.path, file)
      return { ...current, files: [...map.values()], error: null }
    })
  }

  async function handleImportZip(): Promise<void> {
    if (!zipFile) return
    setBusyKey('skill-import-zip')
    try {
      const base64 = arrayBufferToBase64(await zipFile.arrayBuffer())
      await importSkillZip(base64)
      showToast(`已导入「${zipFile.name}」`)
      setZipFile(null)
      setSkillImportOpen(false)
      await Promise.all([loadInstalled(), loadCatalog()])
    } catch (error) {
      showToast(errorText(error))
    } finally {
      if (alive.current) setBusyKey(null)
    }
  }

  async function loadAgentScan(): Promise<void> {
    setAgentScanLoading(true)
    setAgentScanError(null)
    try {
      const items = await scanAgentSkills()
      if (alive.current) setAgentScanItems(items)
    } catch (error) {
      if (alive.current) setAgentScanError(errorText(error))
    } finally {
      if (alive.current) setAgentScanLoading(false)
    }
  }

  async function handleImportScannedSkill(item: ScannedAgentSkill): Promise<void> {
    setBusyKey(`skill-scan:${item.id}`)
    try {
      await importScannedSkill(item.id)
      showToast(`已导入「${item.displayName || item.name}」`)
      await Promise.all([loadInstalled(), loadCatalog()])
      await loadAgentScan()
    } catch (error) {
      showToast(errorText(error))
    } finally {
      if (alive.current) setBusyKey(null)
    }
  }

  async function loadMcpScan(): Promise<void> {
    setMcpScanLoading(true)
    setMcpScanError(null)
    try {
      const items = await scanLocalMcps()
      if (alive.current) setMcpScanItems(items)
    } catch (error) {
      if (alive.current) setMcpScanError(errorText(error))
    } finally {
      if (alive.current) setMcpScanLoading(false)
    }
  }

  async function handleImportScannedMcp(item: ScannedMcpServer): Promise<void> {
    setBusyKey(`mcp-scan:${item.id}`)
    try {
      await importScannedMcp(item.id)
      showToast(`已导入「${item.name}」`)
      await Promise.all([loadInstalled(), loadCatalog()])
      await loadMcpScan()
    } catch (error) {
      showToast(errorText(error))
    } finally {
      if (alive.current) setBusyKey(null)
    }
  }

  async function submitSkillForm(): Promise<void> {
    if (!skillForm || skillForm.busy) return
    const name = skillForm.name.trim()
    const description = skillForm.description.trim()
    const instructions = skillForm.instructions.trim()
    if (skillForm.mode === 'create' && !SKILL_NAME_RE.test(name)) {
      setSkillForm({ ...skillForm, error: '名称只能使用小写字母、数字和连字符，且不能以连字符开头或结尾' })
      return
    }
    if (!description) {
      setSkillForm({ ...skillForm, error: '请填写描述' })
      return
    }
    if (!instructions) {
      setSkillForm({ ...skillForm, error: '请填写指令内容' })
      return
    }
    for (const file of skillForm.files) {
      if (!file.path.trim()) {
        setSkillForm({ ...skillForm, error: '附加文件路径不能为空' })
        return
      }
    }
    const key = skillForm.mode === 'create' ? 'skill-create' : `skill-edit:${skillForm.name}`
    setSkillForm({ ...skillForm, busy: true, error: null })
    setBusyKey(key)
    try {
      const payload = {
        name: skillForm.mode === 'create' ? name : skillForm.name,
        description,
        instructions,
        whenToUse: skillForm.whenToUse.trim() || undefined,
        modelInvocable: skillForm.modelInvocable,
        userInvocable: skillForm.userInvocable,
        files: skillForm.files.map((file) => {
          if (file.keep) return { path: file.path.trim(), keep: true }
          if (typeof file.base64 === 'string') return { path: file.path.trim(), base64: file.base64 }
          return { path: file.path.trim(), content: file.content ?? '' }
        }),
      }
      if (skillForm.mode === 'create') {
        await createSkill(payload)
        showToast('技能已创建')
      } else {
        await updateSkill(payload)
        showToast('技能已保存')
        if (detailTarget?.kind === 'installed' && detailTarget.name === skillForm.name) {
          setDetailTarget({ kind: 'installed', name: skillForm.name })
        }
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
      const env = rowsToRecord(mcpForm.envRows, '环境变量')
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
      const headers = rowsToRecord(mcpForm.headerRows, '请求头')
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
        await createMcp({
          ...input,
          identifier: mcpForm.identifier.trim() || undefined,
        })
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
          const openDetail = () => {
            setDetailTarget({ kind: 'hub', slug: item.slug, namespace: item.namespace, catalog: item })
          }
          return (
            <article
              className="lb-cap-card is-clickable"
              key={`${item.namespace}:${item.slug}`}
              onClick={openDetail}
            >
              <div className="lb-cap-card-top">
                <span className="lb-cap-mark is-skill" aria-hidden="true">{firstChar(item.name)}</span>
                <span className="lb-cap-card-name" title={item.name}>{item.name}</span>
              </div>
              <p className="lb-cap-card-desc" title={item.description}>{item.description}</p>
              <div className="lb-cap-card-meta">
                {item.version ? <Tag tone="outline">v{item.version}</Tag> : null}
              </div>
              <div className="lb-cap-card-foot">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(event) => {
                    event.stopPropagation()
                    openDetail()
                  }}
                >
                  详情
                </Button>
                {item.installed
                  ? <Tag tone="success">已安装</Tag>
                  : (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={busyKey !== null}
                      onClick={(event) => {
                        event.stopPropagation()
                        void handleInstallSkill(item)
                      }}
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
              <Button variant="primary" size="md" icon={<IconPlusOutlineRegular size={16} />} onClick={openCreateSkill}>
                新建技能
              </Button>
            </div>
          )}
        </div>
      )
    }
    return (
      <div className="lb-cap-list">
        {visibleInstalledSkills.map((skill) => (
          <div className="lb-cap-row" key={skill.name}>
            <div
              className="lb-cap-row-main is-clickable"
              role="button"
              tabIndex={0}
              aria-label={`查看 ${skill.displayName || skill.name} 详情`}
              onClick={() => { setDetailTarget({ kind: 'installed', name: skill.name }) }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  setDetailTarget({ kind: 'installed', name: skill.name })
                }
              }}
            >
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
              <Button variant="primary" size="md" icon={<IconPlusOutlineRegular size={16} />} onClick={openCreateMcp}>
                新建连接器
              </Button>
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

  const skillModal = skillForm === null ? null : (
    <Modal
      open
      onClose={() => { if (!skillForm.busy) setSkillForm(null) }}
      title={skillForm.mode === 'create' ? '新建技能' : '编辑技能'}
      closeLabel="关闭"
      className="lb-cap-modal is-wide"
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
        <div className="lb-cap-section-title">
          <span>{skillForm.name || '新技能'}</span>
          <SegmentedControl
            id="lb-cap-skill-editor"
            value={skillForm.tab}
            options={[
              { value: 'edit', label: '编辑' },
              { value: 'preview', label: '预览' },
            ]}
            onChange={(next) => { setSkillForm({ ...skillForm, tab: next }) }}
            label="编辑视图"
            disabled={skillForm.busy}
          />
        </div>

        {skillForm.tab === 'preview' ? (
          <div className="lb-cap-md-preview">
            {skillForm.description ? <p className="lb-cap-detail-desc">{skillForm.description}</p> : null}
            <MarkdownView source={skillForm.instructions || '暂无指令内容'} />
          </div>
        ) : (
          <>
            <section className="lb-cap-section">
              <h3 className="lb-cap-section-title">基本信息</h3>
              <div className="lb-cap-field">
                <label htmlFor="lb-cap-skill-name">名称</label>
                <Input
                  id="lb-cap-skill-name"
                  className="lb-cap-input"
                  value={skillForm.name}
                  disabled={skillForm.busy || skillForm.mode === 'edit'}
                  placeholder="例如 weekly-report（小写字母、数字和连字符）"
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
                <label htmlFor="lb-cap-skill-when">何时使用</label>
                <textarea
                  id="lb-cap-skill-when"
                  className="lb-cap-textarea"
                  rows={2}
                  value={skillForm.whenToUse}
                  disabled={skillForm.busy}
                  placeholder="可选，补充触发场景或路由提示"
                  onChange={(event) => { setSkillForm({ ...skillForm, whenToUse: event.target.value }) }}
                />
              </div>
            </section>

            <section className="lb-cap-section">
              <h3 className="lb-cap-section-title">调用方式</h3>
              <div className="lb-cap-checks">
                <Checkbox
                  checked={skillForm.modelInvocable}
                  disabled={skillForm.busy}
                  onChange={(next) => { setSkillForm({ ...skillForm, modelInvocable: next }) }}
                  label="允许模型自动调用"
                />
                <Checkbox
                  checked={skillForm.userInvocable}
                  disabled={skillForm.busy}
                  onChange={(next) => { setSkillForm({ ...skillForm, userInvocable: next }) }}
                  label="允许用户通过 / 调用"
                />
              </div>
            </section>

            <section className="lb-cap-section">
              <h3 className="lb-cap-section-title">
                <label htmlFor="lb-cap-skill-content">指令</label>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<IconSparkleRegular size={14} />}
                  disabled={skillForm.busy}
                  onClick={() => {
                    setSkillForm({
                      ...skillForm,
                      instructions: skillForm.instructions.trim()
                        ? `${skillForm.instructions.trimEnd()}\n\n${SKILL_TEMPLATE}`
                        : SKILL_TEMPLATE,
                    })
                  }}
                >
                  插入模板
                </Button>
              </h3>
              <textarea
                id="lb-cap-skill-content"
                className="lb-cap-textarea is-code"
                rows={12}
                value={skillForm.instructions}
                disabled={skillForm.busy}
                placeholder="Markdown 指令内容"
                onChange={(event) => { setSkillForm({ ...skillForm, instructions: event.target.value }) }}
              />
            </section>

            <section className="lb-cap-section">
              <h3 className="lb-cap-section-title">
                <span>附加文件</span>
                <Button
                  variant="outline"
                  size="sm"
                  icon={<IconUploadOutlineRegular size={14} />}
                  disabled={skillForm.busy}
                  onClick={() => { fileInputRef.current?.click() }}
                >
                  选择文件
                </Button>
              </h3>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                hidden
                onChange={(event) => { void handlePickSkillFiles(event) }}
              />
              {skillForm.files.length === 0 ? (
                <div className="lb-cap-row-meta">选择 references、scripts、图片等资源文件加入技能</div>
              ) : (
                <div className="lb-cap-file-editor">
                  {skillForm.files.map((file, index) => (
                    <div className="lb-cap-file-card" key={index}>
                      <div className="lb-cap-file-card-head">
                        <Input
                          className="lb-cap-input"
                          value={file.path}
                          disabled={skillForm.busy || (file.binary === true && file.keep === true)}
                          placeholder="文件路径，例如 references/guide.md"
                          aria-label={`附加文件路径 ${index + 1}`}
                          onChange={(event) => {
                            const files = skillForm.files.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, path: event.target.value } : item)
                            setSkillForm({ ...skillForm, files })
                          }}
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          className="lb-cap-icon-btn lb-cap-danger"
                          icon={<IconTrashOutlineRegular size={14} />}
                          aria-label={`删除附加文件 ${index + 1}`}
                          disabled={skillForm.busy}
                          onClick={() => {
                            setSkillForm({
                              ...skillForm,
                              files: skillForm.files.filter((_, itemIndex) => itemIndex !== index),
                            })
                          }}
                        />
                      </div>
                      {file.binary ? (
                        <div className="lb-cap-file-binary">
                          二进制文件{typeof file.size === 'number' ? ` · ${formatBytes(file.size)}` : ''}
                        </div>
                      ) : (
                        <textarea
                          className="lb-cap-textarea is-code"
                          rows={5}
                          value={file.content ?? ''}
                          disabled={skillForm.busy}
                          placeholder="文件内容"
                          aria-label={`附加文件内容 ${index + 1}`}
                          onChange={(event) => {
                            const files = skillForm.files.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, content: event.target.value } : item)
                            setSkillForm({ ...skillForm, files })
                          }}
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </Modal>
  )

  const mcpModal = mcpForm === null ? null : (
    <Modal
      open
      onClose={() => { if (!mcpForm.busy) setMcpForm(null) }}
      title={mcpForm.mode === 'create' ? '新建连接器' : '编辑连接器'}
      closeLabel="关闭"
      className="lb-cap-modal"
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

        <section className="lb-cap-section">
          <h3 className="lb-cap-section-title">基本信息</h3>
          <div className="lb-cap-grid-2">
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
          </div>
          <div className="lb-cap-field">
            <label htmlFor="lb-cap-mcp-desc">描述</label>
            <Input
              id="lb-cap-mcp-desc"
              className="lb-cap-input"
              value={mcpForm.description}
              disabled={mcpForm.busy}
              placeholder="可选，说明这个连接器的用途"
              onChange={(event) => { setMcpForm({ ...mcpForm, description: event.target.value }) }}
            />
          </div>
        </section>

        <section className="lb-cap-section">
          <h3 className="lb-cap-section-title">连接类型</h3>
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
        </section>

        {mcpForm.transport === 'streamable-http' ? (
          <section className="lb-cap-section">
            <h3 className="lb-cap-section-title">连接参数</h3>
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
              <span>请求头</span>
              <KeyValueEditor
                rows={mcpForm.headerRows}
                onChange={(rows) => { setMcpForm({ ...mcpForm, headerRows: rows }) }}
                keyPlaceholder="Header"
                valuePlaceholder="Value"
                addLabel="添加请求头"
                disabled={mcpForm.busy}
              />
            </div>
          </section>
        ) : (
          <section className="lb-cap-section">
            <h3 className="lb-cap-section-title">启动配置</h3>
            <div className="lb-cap-grid-2">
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
              <span>环境变量</span>
              <KeyValueEditor
                rows={mcpForm.envRows}
                onChange={(rows) => { setMcpForm({ ...mcpForm, envRows: rows }) }}
                keyPlaceholder="变量名"
                valuePlaceholder="值"
                addLabel="添加环境变量"
                disabled={mcpForm.busy}
              />
            </div>
            <div className="lb-cap-warn">
              <Checkbox
                checked={mcpForm.confirmed}
                disabled={mcpForm.busy}
                onChange={(next) => { setMcpForm({ ...mcpForm, confirmed: next }) }}
                label="我确认：该命令会在本机以当前用户权限运行"
              />
            </div>
          </section>
        )}
      </div>
    </Modal>
  )

  const skillImportModal = !skillImportOpen ? null : (
    <Modal
      open
      onClose={() => { if (busyKey === null) { setSkillImportOpen(false); setZipFile(null); setZipDragOver(false) } }}
      title="导入技能"
      closeLabel="关闭"
      className="lb-cap-modal is-wide"
      footer={(
        <div className="lb-cap-modal-footer">
          <Button
            variant="ghost"
            size="md"
            disabled={busyKey !== null}
            onClick={() => { setSkillImportOpen(false); setZipFile(null); setZipDragOver(false) }}
          >
            关闭
          </Button>
        </div>
      )}
    >
      <div className="lb-cap-form">
        <SegmentedControl
          id="lb-cap-skill-import-mode"
          value={skillImportMode}
          options={[
            { value: 'zip', label: 'ZIP 文件' },
            { value: 'scan', label: '扫描本机' },
          ]}
          onChange={(next) => { setSkillImportMode(next) }}
          label="导入方式"
          disabled={busyKey !== null}
        />

        {skillImportMode === 'zip' ? (
          <section className="lb-cap-import-section">
            <div
              className={`lb-cap-dropzone ${zipDragOver ? 'is-over' : ''}`}
              role="button"
              tabIndex={0}
              aria-label="选择或拖入技能 ZIP 文件"
              onClick={() => { zipInputRef.current?.click() }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  zipInputRef.current?.click()
                }
              }}
              onDragOver={(event) => { event.preventDefault(); setZipDragOver(true) }}
              onDragLeave={() => { setZipDragOver(false) }}
              onDrop={(event) => {
                event.preventDefault()
                setZipDragOver(false)
                const file = event.dataTransfer.files?.[0]
                if (file) setZipFile(file)
              }}
            >
              <input
                ref={zipInputRef}
                type="file"
                accept=".zip,application/zip"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null
                  event.target.value = ''
                  setZipFile(file)
                }}
              />
              <span className="lb-cap-dropzone-icon" aria-hidden="true">
                <IconUploadOutlineRegular size={22} />
              </span>
              <div className="lb-cap-dropzone-text">
                <strong title={zipFile?.name ?? undefined}>{zipFile ? zipFile.name : '选择或拖入技能 ZIP 文件'}</strong>
                {zipFile ? <span>{formatBytes(zipFile.size)}</span> : null}
              </div>
            </div>
            <div className="lb-cap-import-actions">
              <Button
                variant="outline"
                size="md"
                disabled={busyKey !== null}
                onClick={() => { zipInputRef.current?.click() }}
              >
                选择文件
              </Button>
              <Button
                variant="primary"
                size="md"
                disabled={!zipFile || busyKey !== null}
                onClick={() => { void handleImportZip() }}
              >
                {busyKey === 'skill-import-zip' ? '导入中…' : '导入'}
              </Button>
            </div>
          </section>
        ) : (
          <section className="lb-cap-import-section">
            <div className="lb-cap-import-head">
              <span>其他智能体技能目录</span>
              <Button
                variant="ghost"
                size="sm"
                icon={<IconRefreshOutlineRegular size={14} />}
                disabled={agentScanLoading || busyKey !== null}
                onClick={() => { void loadAgentScan() }}
              >
                重新扫描
              </Button>
            </div>
            {agentScanLoading ? (
              <div className="lb-cap-empty lb-cap-empty-compact">正在扫描…</div>
            ) : agentScanError ? (
              <div className="lb-cap-error" role="alert">
                <span>{agentScanError}</span>
                <Button variant="outline" size="sm" onClick={() => { void loadAgentScan() }}>重试</Button>
              </div>
            ) : agentScanItems.length === 0 ? (
              <div className="lb-cap-empty lb-cap-empty-compact">未在本机发现其他智能体的技能目录</div>
            ) : (
              <div className="lb-cap-import-list">
                {agentScanItems.map((item) => {
                  const busy = busyKey === `skill-scan:${item.id}`
                  return (
                    <div className="lb-cap-import-row" key={item.id}>
                      <div className="lb-cap-import-text">
                        <div className="lb-cap-row-title">
                          <span title={item.displayName || item.name}>{item.displayName || item.name}</span>
                          <Tag tone="outline">{item.source}</Tag>
                        </div>
                        <p className="lb-cap-row-desc" title={item.description}>{item.description}</p>
                        <div className="lb-cap-row-meta">
                          <span>{item.name}</span>
                          <span>{item.fileCount} 个文件</span>
                          <span>{formatBytes(item.size)}</span>
                        </div>
                      </div>
                      <div className="lb-cap-import-action">
                        {item.imported
                          ? <Tag tone="success">已导入</Tag>
                          : (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busyKey !== null}
                              onClick={() => { void handleImportScannedSkill(item) }}
                            >
                              {busy ? '导入中…' : '导入'}
                            </Button>
                          )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </Modal>
  )

  const mcpImportModal = !mcpImportOpen ? null : (
    <Modal
      open
      onClose={() => { if (busyKey === null) setMcpImportOpen(false) }}
      title="导入连接器"
      closeLabel="关闭"
      className="lb-cap-modal"
      footer={(
        <div className="lb-cap-modal-footer">
          <Button variant="ghost" size="md" disabled={busyKey !== null} onClick={() => { setMcpImportOpen(false) }}>
            关闭
          </Button>
        </div>
      )}
    >
      <div className="lb-cap-form">
        <section className="lb-cap-import-section">
          <div className="lb-cap-import-head">
            <span>本机已有连接器配置</span>
            <Button
              variant="ghost"
              size="sm"
              icon={<IconRefreshOutlineRegular size={14} />}
              disabled={mcpScanLoading || busyKey !== null}
              onClick={() => { void loadMcpScan() }}
            >
              重新扫描
            </Button>
          </div>
          {mcpScanLoading ? (
            <div className="lb-cap-empty lb-cap-empty-compact">正在扫描…</div>
          ) : mcpScanError ? (
            <div className="lb-cap-error" role="alert">
              <span>{mcpScanError}</span>
              <Button variant="outline" size="sm" onClick={() => { void loadMcpScan() }}>重试</Button>
            </div>
          ) : mcpScanItems.length === 0 ? (
            <div className="lb-cap-empty lb-cap-empty-compact">未在本机发现可导入的连接器配置</div>
          ) : (
            <div className="lb-cap-import-list">
              {mcpScanItems.map((item) => {
                const busy = busyKey === `mcp-scan:${item.id}`
                const address = item.transport === 'stdio'
                  ? [item.command, ...(item.args ?? [])].filter(Boolean).join(' ')
                  : item.url ?? ''
                return (
                  <div className="lb-cap-import-row" key={item.id}>
                    <div className="lb-cap-import-text">
                      <div className="lb-cap-row-title">
                        <span title={item.name}>{item.name}</span>
                        <Tag tone="outline">{item.source}</Tag>
                      </div>
                      {item.description ? <p className="lb-cap-row-desc" title={item.description}>{item.description}</p> : null}
                      <div className="lb-cap-row-meta">
                        <span>{item.transport === 'stdio' ? 'stdio' : 'streamable-http'}</span>
                        {address ? <span title={address}>{address.length > 64 ? `${address.slice(0, 64)}…` : address}</span> : null}
                      </div>
                      {!item.supported && item.reason ? (
                        <div className="lb-cap-row-meta lb-cap-row-error">{item.reason}</div>
                      ) : null}
                    </div>
                    <div className="lb-cap-import-action">
                      {item.imported
                        ? <Tag tone="success">已导入</Tag>
                        : (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!item.supported || busyKey !== null}
                            title={item.supported ? undefined : item.reason}
                            onClick={() => { void handleImportScannedMcp(item) }}
                          >
                            {busy ? '导入中…' : '导入'}
                          </Button>
                        )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </Modal>
  )

  return (
    <div className="lb-cap-root">
      <div className="lb-cap-inner">
        {detailTarget !== null ? (
          <SkillDetailView
            target={detailTarget}
            installedSkills={skills}
            busyKey={busyKey}
            onBack={() => { setDetailTarget(null) }}
            onInstall={(item) => { void handleInstallSkill(item) }}
            onToggleInstalled={(skill, enabled) => { void handleToggleSkill(skill, enabled) }}
            onEditInstalled={(name) => { void openEditSkill(name) }}
            onDeleteInstalled={(skill) => { void handleDeleteSkill(skill) }}
          />
        ) : (
          <>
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
                  { value: 'installed', label: '已安装' },
                  { value: 'plaza', label: '广场' },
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
                <div className="lb-cap-sub-actions">
                  <Button
                    variant="outline"
                    size="md"
                    icon={<IconDownloadOutlineRegular size={16} />}
                    disabled={busyKey !== null}
                    onClick={() => {
                      if (tab === 'skills') {
                        setZipFile(null)
                        setSkillImportMode('zip')
                        setZipDragOver(false)
                        setSkillImportOpen(true)
                        void loadAgentScan()
                      } else {
                        setMcpImportOpen(true)
                        void loadMcpScan()
                      }
                    }}
                  >
                    导入
                  </Button>
                  <Button
                    variant="primary"
                    size="md"
                    icon={<IconPlusOutlineRegular size={16} />}
                    disabled={busyKey !== null}
                    onClick={() => {
                      if (tab === 'skills') openCreateSkill()
                      else openCreateMcp()
                    }}
                  >
                    {tab === 'skills' ? '新建技能' : '新建连接器'}
                  </Button>
                </div>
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
          </>
        )}
      </div>

      {skillModal}
      {mcpModal}
      {skillImportModal}
      {mcpImportModal}

      {toast !== null && <div className="lb-cap-toast" role="status">{toast}</div>}
    </div>
  )
}