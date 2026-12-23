/**
 * 技能详情视图：参考 SkillHub 详情页，左侧概览 / 文件，右侧文件清单与信息卡。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Button,
  IconChevronLeftOutlineRegular,
  IconEditOutlineRegular,
  IconFolderOpenOutlineRegular,
  IconTrashOutlineRegular,
  SegmentedControl,
  Switch,
  Tag,
} from '@deepseek-ai/dsh-client-ui-primitives'
import {
  fetchHubSkillDetail,
  fetchHubSkillFile,
  fetchLocalSkillFile,
  fetchSkillDetail,
  type CatalogSkill,
  type HubSkillDetail,
  type SkillFileMeta,
  type StoredSkill,
  type StoredSkillDetail,
} from './api.ts'
import { MarkdownView, stripSkillFrontmatter } from './Markdown.tsx'

export type SkillDetailTarget =
  | { kind: 'hub'; slug: string; namespace: string; catalog?: CatalogSkill }
  | { kind: 'installed'; name: string }

interface SkillDetailViewProps {
  target: SkillDetailTarget
  installedSkills: StoredSkill[]
  busyKey: string | null
  onBack: () => void
  onInstall: (item: CatalogSkill) => void
  onToggleInstalled: (skill: StoredSkill, enabled: boolean) => void
  onEditInstalled: (name: string) => void
  onDeleteInstalled: (skill: StoredSkill) => void
}

type DetailTab = 'overview' | 'files'

function formatBytes(size: number): string {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`
  if (size >= 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${size} B`
}

function formatDate(value?: string): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function ownerInitial(value: string): string {
  const trimmed = value.trim()
  return trimmed ? Array.from(trimmed)[0] ?? '·' : '·'
}

function findSkillMdIndex(files: SkillFileMeta[]): number {
  return files.findIndex((file) => file.path.toLowerCase() === 'skill.md')
}

export function SkillDetailView({
  target,
  installedSkills,
  busyKey,
  onBack,
  onInstall,
  onToggleInstalled,
  onEditInstalled,
  onDeleteInstalled,
}: SkillDetailViewProps) {
  const [tab, setTab] = useState<DetailTab>('overview')
  const [hubDetail, setHubDetail] = useState<HubSkillDetail | null>(null)
  const [localDetail, setLocalDetail] = useState<StoredSkillDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)
  const [selectedPath, setSelectedPath] = useState('')
  const [fileState, setFileState] = useState<Record<string, { loading?: boolean; content?: string; error?: string }>>({})
  const cacheRef = useRef<Record<string, { loading?: boolean; content?: string; error?: string }>>({})
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  useEffect(() => {
    setTab('overview')
    setHubDetail(null)
    setLocalDetail(null)
    setSelectedPath('')
    setFileState({})
    cacheRef.current = {}
    setError(null)
    setLoading(true)
    const run = async () => {
      try {
        if (target.kind === 'hub') {
          const detail = await fetchHubSkillDetail(target.slug, target.namespace)
          if (!alive.current) return
          setHubDetail(detail)
          const skillMd = detail.files.find((file) => file.path.toLowerCase() === 'skill.md')
          if (skillMd) setSelectedPath(skillMd.path)
        } else {
          const detail = await fetchSkillDetail(target.name)
          if (!alive.current) return
          setLocalDetail(detail)
          const skillMd = detail.files.find((file) => file.path.toLowerCase() === 'skill.md')
          if (skillMd) setSelectedPath(skillMd.path)
        }
      } catch (loadError) {
        if (alive.current) setError(loadError instanceof Error ? loadError.message : String(loadError))
      } finally {
        if (alive.current) setLoading(false)
      }
    }
    void run()
  }, [target, reloadTick])

  const loadFile = useCallback(async (filePath: string): Promise<void> => {
    if (!filePath) return
    if (target.kind === 'hub' && !hubDetail) return
    const existing = cacheRef.current[filePath]
    if (existing?.content !== undefined || existing?.loading) return
    cacheRef.current = { ...cacheRef.current, [filePath]: { loading: true } }
    setFileState(cacheRef.current)
    try {
      let result: { content: string; size: number; contentType: string }
      if (target.kind === 'hub') {
        const detail = hubDetail
        if (!detail) return
        result = await fetchHubSkillFile(target.slug, target.namespace, detail.version, filePath)
      } else {
        result = await fetchLocalSkillFile(target.name, filePath)
      }
      if (!alive.current) return
      cacheRef.current = {
        ...cacheRef.current,
        [filePath]: { content: result.content, error: undefined },
      }
      setFileState(cacheRef.current)
    } catch (loadError) {
      if (!alive.current) return
      cacheRef.current = {
        ...cacheRef.current,
        [filePath]: { error: loadError instanceof Error ? loadError.message : String(loadError) },
      }
      setFileState(cacheRef.current)
    }
  }, [target, hubDetail])

  const files = hubDetail?.files ?? localDetail?.files ?? []
  const skillMdIndex = findSkillMdIndex(files)
  const skillMdPath = skillMdIndex >= 0 ? files[skillMdIndex].path : ''
  const activeFile = files.find((file) => file.path === selectedPath) ?? files[0]
  const activeState = activeFile ? fileState[activeFile.path] : undefined

  // 广场技能概览需要单独拉取 SKILL.md；已安装技能直接使用本地详情里的正文。
  useEffect(() => {
    if (!skillMdPath || loading || target.kind !== 'hub') return
    void loadFile(skillMdPath)
  }, [skillMdPath, loading, target.kind, loadFile])

  useEffect(() => {
    if (tab !== 'files' || loading || !activeFile) return
    void loadFile(activeFile.path)
  }, [tab, loading, activeFile, loadFile])

  function selectFile(filePath: string): void {
    setSelectedPath(filePath)
    setTab('files')
    void loadFile(filePath)
  }

  const installedHub = target.kind === 'hub'
    ? installedSkills.find((skill) =>
      skill.source === 'hub' && skill.slug === target.slug && (skill.namespace || 'global') === target.namespace)
    : undefined

  const title = target.kind === 'hub'
    ? (hubDetail?.name || target.catalog?.name || target.slug)
    : (localDetail?.displayName || target.name)
  const description = target.kind === 'hub'
    ? (hubDetail?.description || target.catalog?.description || '')
    : (localDetail?.displayDescription || localDetail?.description || '')
  const namespace = target.kind === 'hub'
    ? (hubDetail?.namespace || target.namespace)
    : localDetail?.namespace
  const version = target.kind === 'hub' ? hubDetail?.version : localDetail?.version
  const updatedAt = target.kind === 'hub' ? (target.catalog?.updatedAt ?? '') : localDetail?.updatedAt
  const owner = target.kind === 'hub' ? hubDetail?.owner : ''
  const labels = target.kind === 'hub' ? (hubDetail?.labels ?? []) : []

  const overviewSource = useMemo(() => {
    if (target.kind === 'installed' && localDetail?.instructions !== undefined) {
      return localDetail.instructions
    }
    if (!skillMdPath) return ''
    const cached = fileState[skillMdPath]
    if (cached?.content !== undefined) return stripSkillFrontmatter(cached.content)
    return ''
  }, [target.kind, localDetail?.instructions, fileState, skillMdPath])

  const overviewState = target.kind === 'hub' && skillMdPath ? fileState[skillMdPath] : undefined

  return (
    <div className="lb-cap-detail">
      <div className="lb-cap-detail-bar">
        <Button
          variant="ghost"
          size="sm"
          icon={<IconChevronLeftOutlineRegular size={16} />}
          onClick={onBack}
        >
          {target.kind === 'hub' ? '技能广场' : '已安装技能'}
        </Button>
      </div>
      <div className="lb-cap-detail-grid">
        <main className="lb-cap-detail-main">
          <header className="lb-cap-detail-head">
            <div className="lb-cap-detail-badges">
              {namespace ? <Tag tone="info">{namespace}</Tag> : null}
              {target.kind === 'installed' && localDetail && (
                <Tag tone={localDetail.source === 'hub' ? 'info' : 'neutral'}>
                  {localDetail.source === 'hub' ? '广场' : '本地'}
                </Tag>
              )}
              {labels.map((label) => <Tag key={label} tone="outline">{label}</Tag>)}
            </div>
            <div className="lb-cap-detail-title-row">
              <h1 title={title}>{title}</h1>
              <div className="lb-cap-detail-actions">
                {target.kind === 'hub' ? (
                  installedHub ? (
                    <div className="lb-cap-detail-switch">
                      <span>{installedHub.enabled ? '已启用' : '已停用'}</span>
                      <Switch
                        checked={installedHub.enabled}
                        onChange={(next) => { onToggleInstalled(installedHub, next) }}
                        label={`${installedHub.enabled ? '停用' : '启用'} ${title}`}
                        disabled={busyKey !== null}
                      />
                    </div>
                  ) : (
                    <Button
                      variant="primary"
                      size="md"
                      disabled={busyKey !== null}
                      onClick={() => {
                        onInstall({
                          slug: target.slug,
                          namespace: target.namespace,
                          name: hubDetail?.name || target.catalog?.name || target.slug,
                          description: hubDetail?.description || target.catalog?.description || '',
                          version: hubDetail?.version || target.catalog?.version || '',
                          updatedAt: target.catalog?.updatedAt ?? '',
                          added: false,
                          installed: false,
                        })
                      }}
                    >
                      {busyKey === `skill:${target.slug}` ? '安装中…' : '安装'}
                    </Button>
                  )
                ) : localDetail && (
                  <div className="lb-cap-detail-actions-row">
                    <Switch
                      checked={localDetail.enabled}
                      onChange={(next) => { onToggleInstalled(localDetail, next) }}
                      label={`${localDetail.enabled ? '停用' : '启用'} ${title}`}
                      disabled={busyKey !== null}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      icon={<IconEditOutlineRegular size={14} />}
                      disabled={busyKey !== null}
                      onClick={() => { onEditInstalled(localDetail.name) }}
                    >
                      编辑
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="lb-cap-danger"
                      icon={<IconTrashOutlineRegular size={14} />}
                      disabled={busyKey !== null}
                      onClick={() => { onDeleteInstalled(localDetail) }}
                    >
                      删除
                    </Button>
                  </div>
                )}
              </div>
            </div>
            {owner ? (
              <div className="lb-cap-detail-owner">
                <span className="lb-cap-detail-avatar" aria-hidden="true">{ownerInitial(owner)}</span>
                <span>{owner}</span>
              </div>
            ) : null}
            {description ? <p className="lb-cap-detail-desc">{description}</p> : null}
          </header>

          <div className="lb-cap-detail-tabs">
            <SegmentedControl
              id="lb-cap-detail-view"
              value={tab}
              options={[
                { value: 'overview', label: '概览' },
                { value: 'files', label: '文件' },
              ]}
              onChange={setTab}
              label="详情视图"
            />
          </div>

          <section className="lb-cap-detail-body">
            {loading ? (
              <div className="lb-cap-empty">正在加载…</div>
            ) : error ? (
              <div className="lb-cap-error" role="alert">
                <span>{error}</span>
                <div className="lb-cap-error-actions">
                  <Button variant="outline" size="sm" onClick={() => { setReloadTick((value) => value + 1) }}>重试</Button>
                  <Button variant="ghost" size="sm" onClick={onBack}>返回</Button>
                </div>
              </div>
            ) : tab === 'overview' ? (
              (target.kind === 'hub' && skillMdPath && overviewState === undefined) || overviewState?.loading ? (
                <div className="lb-cap-empty">正在加载…</div>
              ) : overviewState?.error ? (
                <div className="lb-cap-error" role="alert">{overviewState.error}</div>
              ) : overviewSource ? (
                <div className="lb-cap-md-card">
                  <MarkdownView source={overviewSource} />
                </div>
              ) : (
                <div className="lb-cap-empty">这个技能没有可展示的 SKILL.md</div>
              )
            ) : activeFile ? (
              <div className="lb-cap-file-view">
                <div className="lb-cap-file-bar">
                  <span className="lb-cap-file-path" title={activeFile.path}>{activeFile.path}</span>
                  <span className="lb-cap-file-size">{formatBytes(activeFile.size)}</span>
                </div>
                {activeState?.loading ? (
                  <div className="lb-cap-empty">正在加载…</div>
                ) : activeState?.error ? (
                  <div className="lb-cap-empty">{activeState.error}</div>
                ) : activeState?.content !== undefined ? (
                  <pre className="lb-cap-file-source"><code>{activeState.content}</code></pre>
                ) : (
                  <div className="lb-cap-empty">选择左侧文件查看内容</div>
                )}
              </div>
            ) : (
              <div className="lb-cap-empty">这个技能没有文件</div>
            )}
          </section>
        </main>

        <aside className="lb-cap-detail-side">
          {files.length > 0 && (
            <section className="lb-cap-side-card">
              <h2>
                <IconFolderOpenOutlineRegular size={15} />
                文件
                <span>{files.length}</span>
              </h2>
              <ul className="lb-cap-file-list">
                {files.map((file) => {
                  const active = tab === 'files' && file.path === activeFile?.path
                  return (
                    <li key={file.path}>
                      <button
                        type="button"
                        className={`lb-cap-file-item ${active ? 'is-active' : ''}`}
                        aria-current={active ? 'true' : undefined}
                        onClick={() => { selectFile(file.path) }}
                      >
                        <span className="lb-cap-file-item-path" title={file.path}>{file.path}</span>
                        <span className="lb-cap-file-item-size">{formatBytes(file.size)}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          <section className="lb-cap-side-card">
            <dl className="lb-cap-info-list">
              {version ? (
                <div><dt>版本</dt><dd className="lb-cap-mono">v{version}</dd></div>
              ) : null}
              {namespace ? (
                <div><dt>命名空间</dt><dd>{namespace}</dd></div>
              ) : null}
              {owner ? (
                <div><dt>发布者</dt><dd>{owner}</dd></div>
              ) : null}
              {target.kind === 'hub' && updatedAt ? (
                <div><dt>更新时间</dt><dd>{formatDate(updatedAt)}</dd></div>
              ) : null}
              {target.kind === 'installed' && localDetail ? (
                <>
                  <div><dt>标识</dt><dd className="lb-cap-mono">{localDetail.name}</dd></div>
                  <div><dt>来源</dt><dd>{localDetail.source === 'hub' ? '技能广场' : '本地新建'}</dd></div>
                  <div><dt>安装时间</dt><dd>{formatDate(localDetail.installedAt)}</dd></div>
                  <div><dt>更新时间</dt><dd>{formatDate(localDetail.updatedAt)}</dd></div>
                  <div>
                    <dt>调用方式</dt>
                    <dd>
                      {localDetail.modelInvocable !== false ? '模型自动调用' : '仅手动调用'}
                      {localDetail.userInvocable !== false ? ' · 支持 /' : ' · 不支持 /'}
                    </dd>
                  </div>
                </>
              ) : null}
              <div>
                <dt>状态</dt>
                <dd>
                  {target.kind === 'hub'
                    ? installedHub ? (installedHub.enabled ? '已安装 · 已启用' : '已安装 · 已停用') : '未安装'
                    : localDetail?.enabled ? '已启用' : '已停用'}
                </dd>
              </div>
              {target.kind === 'installed' && localDetail?.whenToUse ? (
                <div className="is-block"><dt>何时使用</dt><dd>{localDetail.whenToUse}</dd></div>
              ) : null}
            </dl>
          </section>
        </aside>
      </div>
    </div>
  )
}