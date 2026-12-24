/**
 * 知识库面板：个人空间完整管理、企业知识库只读浏览、分享与引用、目录授权。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import {
  Button,
  IconChevronDownOutlineRegular,
  IconChevronRightOutlineRegular,
  IconCopyOutlineRegular,
  IconDatabaseOutlineRegular,
  IconDeliverDocRegular,
  IconDownloadOutlineRegular,
  IconEditOutlineRegular,
  IconEyeOutlineRegular,
  IconFolderCloseRegular,
  IconFolderOpenOutlineRegular,
  IconLinkOutlineRegular,
  IconPlusOutlineRegular,
  IconRefreshOutlineRegular,
  IconSearchOutlineRegular,
  IconShareOutlineRegular,
  IconShieldOutlineRegular,
  IconTrashOutlineRegular,
  IconUploadOutlineRegular,
  Input,
  Modal,
  Tag,
} from '@deepseek-ai/dsh-client-ui-primitives'
import { installCapabilitiesStyles } from '../capabilities/styles.ts'
import { useEnterpriseSession } from '../useEnterpriseSession.ts'
import {
  KnowledgeApiError,
  copyFile,
  copyFolder,
  createDoc,
  createFolder,
  createShare,
  deleteFiles,
  deleteFolders,
  deleteShareRefs,
  deleteShares,
  ensureFolderPaths,
  fetchChunks,
  fetchDocContent,
  fetchFileBlob,
  fetchFileStatus,
  fetchFiles,
  fetchFolderPerms,
  fetchFolderStats,
  fetchFolderTree,
  fetchShareRefs,
  fetchShares,
  grantFolderPerm,
  removeFolderPerm,
  reparseFile,
  saveShare,
  searchFiles,
  updateDoc,
  updateFile,
  updateFolder,
  updateFolderPerm,
  updateShare,
  uploadFile,
  type ChunkItem,
  type FolderPermRow,
  type FolderStats,
  type KnowledgeFile,
  type KnowledgeFolder,
  type KnowledgeSource,
  type MyShare,
  type ShareRef,
} from './api.ts'
import { installKnowledgeStyles } from './styles.ts'

type TreeSource = 'personal' | 'enterprise'

type Selection =
  | { kind: TreeSource; folderId: number; folderName: string }
  | { kind: 'share'; refId: number; folderId: number | null; folderName: string }

type Dialog =
  | { kind: 'create-folder'; parentId: number; parentName: string }
  | { kind: 'rename-folder'; folder: KnowledgeFolder }
  | { kind: 'rename-file'; file: KnowledgeFile }
  | { kind: 'move'; target: 'folder' | 'file'; id: number; name: string; mode: 'move' | 'copy' }
  | { kind: 'delete-folder'; folder: KnowledgeFolder }
  | { kind: 'delete-file'; file: KnowledgeFile }
  | { kind: 'create-doc'; folderId: number; folderName: string }
  | { kind: 'doc'; file: KnowledgeFile }
  | { kind: 'perms'; folderId: number; folderName: string }
  | { kind: 'share-create'; targetType: '1' | '2'; targetId: number; name: string }
  | { kind: 'shares' }
  | { kind: 'save-share' }
  | { kind: 'delete-ref'; ref: ShareRef }

type UploadProgress = {
  total: number
  done: number
  current: string
  failed: string[]
}

const PERM_LEVEL_LABELS: Record<number, string> = {
  1: '只读',
  2: '上传',
  3: '编辑',
  4: '删除',
  5: '管理',
}

function errorText(error: unknown): string {
  if (error instanceof KnowledgeApiError) return error.message
  return error instanceof Error ? error.message : String(error)
}

function formatBytes(size: number): string {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`
  if (size >= 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${size} B`
}

function formatTime(value?: string | null): string {
  return value ? value.replace('T', ' ').slice(0, 19) : '-'
}

function isProcessing(file: KnowledgeFile): boolean {
  return ['0', '1'].includes(file.parseStatus) || ['0', '1'].includes(file.vectorStatus)
}

function fileStatusLabel(file: KnowledgeFile): { label: string; tone: 'success' | 'info' | 'warning' | 'danger' | 'neutral' } {
  if (file.fileCategory === '2') return { label: '在线文档', tone: 'info' }
  if (file.parseStatus === '3' || file.vectorStatus === '3') return { label: '解析失败', tone: 'danger' }
  if (file.parseStatus === '4') return { label: '已跳过', tone: 'warning' }
  if (['0', '1'].includes(file.parseStatus) || ['0', '1'].includes(file.vectorStatus)) return { label: '解析中', tone: 'warning' }
  if (file.parseStatus === '2' && file.vectorStatus === '2') return { label: '已就绪', tone: 'success' }
  return { label: '未知', tone: 'neutral' }
}

function shareRefStatus(ref: ShareRef): { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' } {
  if (ref.liveStatus === '0') return { label: '有效', tone: 'success' }
  if (ref.liveStatus === '1') return { label: '已过期', tone: 'warning' }
  if (ref.liveStatus === '2') return { label: '已取消', tone: 'danger' }
  if (ref.liveStatus === '3') return { label: '源已删除', tone: 'danger' }
  return { label: '未知', tone: 'neutral' }
}

function FolderPicker({
  value,
  onChange,
  excludeId,
}: {
  value: number | null
  onChange: (folderId: number) => void
  excludeId?: number
}) {
  const [roots, setRoots] = useState<KnowledgeFolder[]>([])
  const [children, setChildren] = useState<Record<number, KnowledgeFolder[]>>({})
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    void fetchFolderTree('personal', 0)
      .then((nodes) => { if (alive) setRoots(nodes) })
      .catch(() => { if (alive) setRoots([]) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  const toggle = async (folderId: number) => {
    setExpanded((current) => ({ ...current, [folderId]: !current[folderId] }))
    if (children[folderId]) return
    try {
      const nodes = await fetchFolderTree('personal', folderId)
      setChildren((current) => ({ ...current, [folderId]: nodes }))
    } catch {
      setChildren((current) => ({ ...current, [folderId]: [] }))
    }
  }

  const renderNodes = (nodes: KnowledgeFolder[], depth: number): ReactNode => nodes.map((node) => {
    const isExcluded = excludeId !== undefined && node.folderId === excludeId
    const isOpen = Boolean(expanded[node.folderId])
    const kids = children[node.folderId]
    return (
      <div key={node.folderId}>
        <div
          className={`lb-kb-picker-node${value === node.folderId ? ' is-selected' : ''}`}
          style={{ paddingLeft: depth * 14 }}
        >
          <button
            type="button"
            className="lb-kb-picker-toggle"
            aria-label={isOpen ? '收起' : '展开'}
            onClick={() => { void toggle(node.folderId) }}
          >
            {isOpen ? <IconChevronDownOutlineRegular size={12} /> : <IconChevronRightOutlineRegular size={12} />}
          </button>
          <button
            type="button"
            disabled={isExcluded}
            onClick={() => { if (!isExcluded) onChange(node.folderId) }}
          >
            <IconFolderOpenOutlineRegular size={13} />
            <span>{node.folderName}</span>
          </button>
        </div>
        {isOpen && kids ? renderNodes(kids, depth + 1) : null}
      </div>
    )
  })

  if (loading) return <div className="lb-kb-muted">正在加载目录…</div>
  if (roots.length === 0) return <div className="lb-kb-muted">暂无个人目录</div>
  return <div className="lb-kb-picker-tree">{renderNodes(roots, 0)}</div>
}

export function KnowledgePage(_props: PropsRuntime<'main'>) {
  const session = useEnterpriseSession()
  const [personalRoots, setPersonalRoots] = useState<KnowledgeFolder[]>([])
  const [enterpriseRoots, setEnterpriseRoots] = useState<KnowledgeFolder[]>([])
  const [shareRefs, setShareRefs] = useState<ShareRef[]>([])
  const [treeError, setTreeError] = useState<string | null>(null)
  const [children, setChildren] = useState<Record<string, KnowledgeFolder[]>>({})
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [selection, setSelection] = useState<Selection | null>(null)
  const [files, setFiles] = useState<KnowledgeFile[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [filesLoading, setFilesLoading] = useState(false)
  const [filesError, setFilesError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [toast, setToast] = useState<string | null>(null)
  const [uploading, setUploading] = useState<UploadProgress | null>(null)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [dialogInput, setDialogInput] = useState('')
  const [dialogInput2, setDialogInput2] = useState('')
  const [dialogBusy, setDialogBusy] = useState(false)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [folderStats, setFolderStats] = useState<FolderStats | null>(null)
  const [detailFile, setDetailFile] = useState<KnowledgeFile | null>(null)
  const [detailChunks, setDetailChunks] = useState<ChunkItem[]>([])
  const [detailChunkTotal, setDetailChunkTotal] = useState(0)
  const [detailChunkPage, setDetailChunkPage] = useState(1)
  const [detailChunksLoading, setDetailChunksLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [previewText, setPreviewText] = useState<{ title: string; text: string } | null>(null)
  const [docContent, setDocContent] = useState('')
  const [docName, setDocName] = useState('')
  const [docLoading, setDocLoading] = useState(false)
  const [docSaving, setDocSaving] = useState(false)
  const [docError, setDocError] = useState<string | null>(null)
  const [perms, setPerms] = useState<FolderPermRow[]>([])
  const [permsLoading, setPermsLoading] = useState(false)
  const [permsError, setPermsError] = useState<string | null>(null)
  const [permKeyword, setPermKeyword] = useState('')
  const [permPrincipal, setPermPrincipal] = useState('')
  const [permLevel, setPermLevel] = useState('1')
  const [shares, setShares] = useState<MyShare[]>([])
  const [sharesLoading, setSharesLoading] = useState(false)
  const [sharesError, setSharesError] = useState<string | null>(null)
  const [shareEditId, setShareEditId] = useState<number | null>(null)
  const [shareEditPassword, setShareEditPassword] = useState('')
  const [shareEditExpire, setShareEditExpire] = useState('')
  const [createdShare, setCreatedShare] = useState<{ shareCode?: string; shareId?: number } | null>(null)
  const [sharePassword, setSharePassword] = useState('')
  const [shareExpireDays, setShareExpireDays] = useState('')
  const [saveShareCode, setSaveShareCode] = useState('')
  const [saveSharePassword, setSaveSharePassword] = useState('')
  const [pickerTarget, setPickerTarget] = useState<number | null>(null)
  const pageSize = 50
  const fileInputRef = useRef<HTMLInputElement>(null)
  const folderInputRef = useRef<HTMLInputElement>(null)
  const toastTimer = useRef<number | null>(null)
  const alive = useRef(true)

  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => {
      if (alive.current) setToast(null)
      toastTimer.current = null
    }, 4000)
  }, [])

  useEffect(() => {
    alive.current = true
    const removeCap = installCapabilitiesStyles()
    const removeKb = installKnowledgeStyles()
    const folderInput = folderInputRef.current
    if (folderInput) {
      folderInput.setAttribute('webkitdirectory', '')
      folderInput.setAttribute('directory', '')
    }
    return () => {
      alive.current = false
      removeCap()
      removeKb()
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    }
  }, [])

  const treeKey = (source: TreeSource, folderId: number) => `${source}:${folderId}`

  const loadChildren = useCallback(async (source: TreeSource, folderId: number) => {
    const key = treeKey(source, folderId)
    try {
      const nodes = await fetchFolderTree(source, folderId)
      if (alive.current) setChildren((current) => ({ ...current, [key]: nodes }))
    } catch (error) {
      if (alive.current) {
        showToast(errorText(error))
        setChildren((current) => ({ ...current, [key]: [] }))
      }
    }
  }, [showToast])

  const loadTree = useCallback(async (options?: { silent?: boolean }) => {
    try {
      const [personal, enterprise, refs] = await Promise.all([
        fetchFolderTree('personal', 0),
        fetchFolderTree('enterprise', 0),
        fetchShareRefs(),
      ])
      if (!alive.current) return
      setPersonalRoots(personal)
      setEnterpriseRoots(enterprise)
      setShareRefs(refs)
      setTreeError(null)
      setChildren({})
      const root = personal[0]
      if (root) {
        setExpanded({ [treeKey('personal', root.folderId)]: true })
        if (root.hasChildren) void loadChildren('personal', root.folderId)
        setSelection((current) => {
          if (current) return current
          return { kind: 'personal', folderId: root.folderId, folderName: root.folderName || '个人空间' }
        })
      } else {
        setSelection((current) => current ?? null)
      }
    } catch (error) {
      if (!alive.current) return
      if (!options?.silent) setTreeError(errorText(error))
    }
  }, [loadChildren])

  const selectedFolderId = selection
    ? (selection.kind === 'personal' || selection.kind === 'enterprise' ? selection.folderId : selection.folderId)
    : null

  const loadFiles = useCallback(async (targetPage = page, silent = false) => {
    if (!selection) return
    if (!silent) setFilesLoading(true)
    setFilesError(null)
    try {
      const term = searchTerm.trim()
      const result = term
        ? await searchFiles({ fileName: term, pageNum: targetPage, pageSize })
        : await fetchFiles({
            source: selection.kind,
            folderId: selectedFolderId ?? undefined,
            refId: selection.kind === 'share' ? selection.refId : undefined,
            pageNum: targetPage,
            pageSize,
          })
      if (!alive.current) return
      setFiles(result.items)
      setTotal(result.total)
      setPage(targetPage)
    } catch (error) {
      if (!alive.current) return
      if (!silent) {
        setFiles([])
        setTotal(0)
        setFilesError(errorText(error))
      }
    } finally {
      if (alive.current && !silent) setFilesLoading(false)
    }
  }, [page, searchTerm, selectedFolderId, selection])

  useEffect(() => {
    if (!session.status.loggedIn) return
    void loadTree()
  }, [loadTree, session.status.loggedIn])

  useEffect(() => {
    if (!session.status.loggedIn || !selection) return
    void loadFiles(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection, searchTerm, session.status.loggedIn])

  useEffect(() => {
    if (!files.some(isProcessing)) return
    const timer = window.setInterval(() => { void loadFiles(page, true) }, 3000)
    return () => { window.clearInterval(timer) }
  }, [files, loadFiles, page])

  const reloadAll = useCallback(async () => {
    await Promise.all([loadTree({ silent: true }), loadFiles(page, true)])
  }, [loadFiles, loadTree, page])

  const toggleFolder = async (source: TreeSource, node: KnowledgeFolder) => {
    const key = treeKey(source, node.folderId)
    const open = !expanded[key]
    setExpanded((current) => ({ ...current, [key]: open }))
    if (open && !children[key]) await loadChildren(source, node.folderId)
  }

  const selectFolder = (source: TreeSource, node: KnowledgeFolder) => {
    setSelection({ kind: source, folderId: node.folderId, folderName: node.folderName || '未命名目录' })
    setSearchTerm('')
    setSearchInput('')
    setPage(1)
  }

  const selectShareRef = (ref: ShareRef) => {
    setSelection({
      kind: 'share',
      refId: ref.refId,
      folderId: ref.targetFolderId ?? null,
      folderName: ref.targetName || '分享的目录',
    })
    setSearchTerm('')
    setSearchInput('')
    setPage(1)
  }

  const personalRoot = personalRoots[0] ?? null
  const personalWritable = selection?.kind === 'personal'
  const currentPersonalFolderId = selection?.kind === 'personal' ? selection.folderId : personalRoot?.folderId ?? null
  const currentPersonalFolderName = selection?.kind === 'personal'
    ? selection.folderName
    : personalRoot?.folderName || '个人空间'
  const isEnterpriseSelection = selection?.kind === 'enterprise'
  const isShareSelection = selection?.kind === 'share'

  function openDialog(next: Dialog) {
    setDialog(next)
    setDialogError(null)
    setDialogBusy(false)
    setFolderStats(null)
    setCreatedShare(null)
    setDialogInput('')
    setDialogInput2('')
    setPermKeyword('')
    setPermPrincipal('')
    setPermLevel('1')
    setSharePassword('')
    setShareExpireDays('')
    setShareEditId(null)
    setSaveShareCode('')
    setSaveSharePassword('')
    setPickerTarget(null)
    setDocError(null)
    setDocContent('')
    setDocName('')
    setPreviewText(null)
  }

  const closeDialog = () => {
    if (dialogBusy) return
    setDialog(null)
    setDialogError(null)
    setPreviewText(null)
  }

  const runDialogAction = async (action: () => Promise<void>, successText?: string) => {
    setDialogBusy(true)
    setDialogError(null)
    try {
      await action()
      if (alive.current) {
        setDialogBusy(false)
        setDialog(null)
        if (successText) showToast(successText)
      }
    } catch (error) {
      if (alive.current) {
        setDialogBusy(false)
        setDialogError(errorText(error))
      }
    }
  }

  const handleCreateFolder = () => {
    if (dialog?.kind !== 'create-folder') return
    const name = dialogInput.trim()
    if (!name) {
      setDialogError('请输入目录名称')
      return
    }
    void runDialogAction(async () => {
      await createFolder(name, dialog.parentId)
      await loadTree({ silent: true })
      await loadFiles(1, true)
    }, '目录已创建')
  }

  const handleRenameFolder = () => {
    if (dialog?.kind !== 'rename-folder') return
    const name = dialogInput.trim()
    if (!name) {
      setDialogError('请输入目录名称')
      return
    }
    void runDialogAction(async () => {
      await updateFolder({ folderId: dialog.folder.folderId, folderName: name })
      if (selection?.kind === 'personal' && selection.folderId === dialog.folder.folderId) {
        setSelection({ ...selection, folderName: name })
      }
      await loadTree({ silent: true })
    }, '目录已重命名')
  }

  const handleRenameFile = () => {
    if (dialog?.kind !== 'rename-file') return
    const name = dialogInput.trim()
    if (!name) {
      setDialogError('请输入文件名')
      return
    }
    void runDialogAction(async () => {
      await updateFile({ fileId: dialog.file.fileId, fileName: name })
      await loadFiles(page, true)
    }, '文件已重命名')
  }

  const handleDeleteFolder = () => {
    if (dialog?.kind !== 'delete-folder') return
    void runDialogAction(async () => {
      await deleteFolders([dialog.folder.folderId])
      const root = personalRoots[0]
      if (root && selection?.kind === 'personal' && selection.folderId === dialog.folder.folderId) {
        setSelection({ kind: 'personal', folderId: root.folderId, folderName: root.folderName || '个人空间' })
      }
      await loadTree({ silent: true })
      await loadFiles(1, true)
    }, '目录已删除')
  }

  const handleDeleteFile = () => {
    if (dialog?.kind !== 'delete-file') return
    void runDialogAction(async () => {
      await deleteFiles([dialog.file.fileId])
      setDetailFile(null)
      await loadFiles(page, true)
    }, '文件已删除')
  }

  const handleMoveOrCopy = () => {
    if (dialog?.kind !== 'move' || pickerTarget === null) return
    void runDialogAction(async () => {
      if (dialog.mode === 'copy') {
        if (dialog.target === 'folder') await copyFolder(dialog.id, pickerTarget)
        else await copyFile(dialog.id, pickerTarget)
      } else if (dialog.target === 'folder') {
        await updateFolder({ folderId: dialog.id, parentId: pickerTarget })
      } else {
        await updateFile({ fileId: dialog.id, folderId: pickerTarget })
      }
      await loadTree({ silent: true })
      await loadFiles(1, true)
    }, dialog.mode === 'copy' ? '已复制' : '已移动')
  }

  const handleCreateDoc = () => {
    if (dialog?.kind !== 'create-doc') return
    const name = dialogInput.trim()
    if (!name) {
      setDialogError('请输入文档名称')
      return
    }
    void runDialogAction(async () => {
      await createDoc({ folderId: dialog.folderId, fileName: name, content: dialogInput2 })
      await loadFiles(page, true)
    }, '文档已创建')
  }

  const openDocEditor = async (file: KnowledgeFile) => {
    openDialog({ kind: 'doc', file })
    setDocLoading(true)
    setDocError(null)
    try {
      const doc = await fetchDocContent(file.fileId, selection?.kind === 'enterprise' ? 'enterprise' : 'personal')
      if (!alive.current) return
      setDocContent(doc.content)
      setDocName(doc.fileName || file.fileName)
    } catch (error) {
      if (alive.current) setDocError(errorText(error))
    } finally {
      if (alive.current) setDocLoading(false)
    }
  }

  const handleSaveDoc = async () => {
    if (dialog?.kind !== 'doc') return
    if (isEnterpriseSelection || selection?.kind === 'enterprise') return
    setDocSaving(true)
    setDocError(null)
    try {
      await updateDoc(dialog.file.fileId, { fileName: docName.trim() || undefined, content: docContent })
      setDialog(null)
      showToast('文档已保存')
      await loadFiles(page, true)
    } catch (error) {
      setDocError(errorText(error))
    } finally {
      if (alive.current) setDocSaving(false)
    }
  }

  const handleOpenDetail = (file: KnowledgeFile) => {
    setDetailFile(file)
    setDetailChunks([])
    setDetailChunkTotal(0)
    setDetailChunkPage(1)
    setDetailError(null)
  }

  const loadDetailChunks = async (nextPage: number) => {
    if (!detailFile) return
    setDetailChunksLoading(true)
    setDetailError(null)
    try {
      const result = await fetchChunks(detailFile.fileId, nextPage, 20)
      if (!alive.current) return
      setDetailChunks(nextPage === 1 ? result.items : [...detailChunks, ...result.items])
      setDetailChunkTotal(result.total)
      setDetailChunkPage(nextPage)
    } catch (error) {
      if (alive.current) setDetailError(errorText(error))
    } finally {
      if (alive.current) setDetailChunksLoading(false)
    }
  }

  const handleRefreshDetail = async () => {
    if (!detailFile) return
    try {
      const source = selection?.kind === 'enterprise' ? 'enterprise' : 'personal'
      const next = await fetchFileStatus(detailFile.fileId, source)
      if (alive.current) setDetailFile(next)
      await loadFiles(page, true)
    } catch (error) {
      showToast(errorText(error))
    }
  }

  const handlePreviewFile = async (file: KnowledgeFile) => {
    const source: KnowledgeSource = selection?.kind ?? 'personal'
    const refId = selection?.kind === 'share' ? selection.refId : undefined
    try {
      const { blob, contentType } = await fetchFileBlob({ fileId: file.fileId, source, refId, download: false, fileName: file.fileName })
      const textLike = contentType.startsWith('text/') || /\.(md|mdx|txt|json|csv|xml|ya?ml|log)$/i.test(file.fileName)
      if (textLike) {
        const text = await blob.text()
        setPreviewText({ title: file.fileName, text })
        setDetailFile(null)
        return
      }
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank', 'noopener')
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) {
      showToast(errorText(error))
    }
  }

  const handleDownloadFile = async (file: KnowledgeFile) => {
    const source: KnowledgeSource = selection?.kind ?? 'personal'
    const refId = selection?.kind === 'share' ? selection.refId : undefined
    try {
      const { blob, fileName } = await fetchFileBlob({ fileId: file.fileId, source, refId, download: true, fileName: file.fileName })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = fileName
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) {
      showToast(errorText(error))
    }
  }

  const openPerms = async (folderId: number, folderName: string) => {
    openDialog({ kind: 'perms', folderId, folderName })
    setPermsLoading(true)
    setPermsError(null)
    try {
      const rows = await fetchFolderPerms(folderId)
      if (alive.current) setPerms(rows)
    } catch (error) {
      if (alive.current) setPermsError(errorText(error))
    } finally {
      if (alive.current) setPermsLoading(false)
    }
  }

  const reloadPerms = async (folderId: number, keyword = '') => {
    setPermsLoading(true)
    setPermsError(null)
    try {
      const rows = await fetchFolderPerms(folderId, keyword)
      if (alive.current) setPerms(rows)
    } catch (error) {
      if (alive.current) setPermsError(errorText(error))
    } finally {
      if (alive.current) setPermsLoading(false)
    }
  }

  const handleGrantPerm = async () => {
    if (dialog?.kind !== 'perms') return
    const name = permPrincipal.trim()
    if (!name) {
      setPermsError('请输入工号')
      return
    }
    setDialogBusy(true)
    setPermsError(null)
    try {
      await grantFolderPerm(dialog.folderId, { principalName: name, permLevel: Number(permLevel) })
      setPermPrincipal('')
      showToast('已授权')
      await reloadPerms(dialog.folderId, permKeyword)
    } catch (error) {
      setPermsError(errorText(error))
    } finally {
      if (alive.current) setDialogBusy(false)
    }
  }

  const handleRemovePerm = async (row: FolderPermRow) => {
    if (dialog?.kind !== 'perms') return
    const name = row.principalUserName || row.principalName || ''
    if (!name) return
    setDialogBusy(true)
    setPermsError(null)
    try {
      await removeFolderPerm(dialog.folderId, name)
      showToast('已移除授权')
      await reloadPerms(dialog.folderId, permKeyword)
    } catch (error) {
      setPermsError(errorText(error))
    } finally {
      if (alive.current) setDialogBusy(false)
    }
  }

  const handleUpdatePerm = async (row: FolderPermRow, level: number) => {
    if (dialog?.kind !== 'perms') return
    const name = row.principalUserName || row.principalName || ''
    if (!name) return
    setDialogBusy(true)
    setPermsError(null)
    try {
      await updateFolderPerm(dialog.folderId, { principalName: name, permLevel: level })
      showToast('权限已更新')
      await reloadPerms(dialog.folderId, permKeyword)
    } catch (error) {
      setPermsError(errorText(error))
    } finally {
      if (alive.current) setDialogBusy(false)
    }
  }

  const loadShares = async () => {
    setSharesLoading(true)
    setSharesError(null)
    try {
      const result = await fetchShares(1, 100)
      if (alive.current) setShares(result.items)
    } catch (error) {
      if (alive.current) setSharesError(errorText(error))
    } finally {
      if (alive.current) setSharesLoading(false)
    }
  }

  const openSharesDialog = () => {
    openDialog({ kind: 'shares' })
    void loadShares()
  }

  const handleCreateShare = () => {
    if (dialog?.kind !== 'share-create') return
    const days = shareExpireDays.trim()
    let expireTime: string | undefined
    if (days) {
      const parsed = Number(days)
      if (!Number.isFinite(parsed) || parsed <= 0) {
        setDialogError('有效天数不合法')
        return
      }
      const target = new Date(Date.now() + parsed * 86400000)
      const pad = (value: number) => String(value).padStart(2, '0')
      expireTime = `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())} ${pad(target.getHours())}:${pad(target.getMinutes())}:${pad(target.getSeconds())}`
    }
    setDialogBusy(true)
    setDialogError(null)
    void createShare({
      targetId: dialog.targetId,
      targetType: dialog.targetType,
      password: sharePassword.trim() || undefined,
      expireTime,
    }).then((created) => {
      if (!alive.current) return
      setCreatedShare(created)
      setDialogBusy(false)
    }).catch((error) => {
      if (!alive.current) return
      setDialogBusy(false)
      setDialogError(errorText(error))
    })
  }

  const handleUpdateShare = async (shareId: number) => {
    setDialogBusy(true)
    setSharesError(null)
    try {
      await updateShare(shareId, {
        password: shareEditPassword.trim() || undefined,
        expireTime: shareEditExpire.trim() || undefined,
      })
      setShareEditId(null)
      setShareEditPassword('')
      setShareEditExpire('')
      showToast('分享已更新')
      await loadShares()
    } catch (error) {
      setSharesError(errorText(error))
    } finally {
      if (alive.current) setDialogBusy(false)
    }
  }

  const handleSaveShare = () => {
    if (dialog?.kind !== 'save-share') return
    const code = saveShareCode.trim()
    if (!code) {
      setDialogError('请输入分享码')
      return
    }
    const targetFolderId = currentPersonalFolderId
    if (targetFolderId === null) {
      setDialogError('请先选择个人知识库目录')
      return
    }
    void runDialogAction(async () => {
      await saveShare({ shareCode: code, password: saveSharePassword.trim() || undefined, targetFolderId })
      await loadTree({ silent: true })
    }, '已保存到我的知识库')
  }

  const handleDeleteShareRef = () => {
    if (dialog?.kind !== 'delete-ref') return
    void runDialogAction(async () => {
      await deleteShareRefs([dialog.ref.refId])
      if (selection?.kind === 'share' && selection.refId === dialog.ref.refId) {
        const root = personalRoots[0]
        if (root) setSelection({ kind: 'personal', folderId: root.folderId, folderName: root.folderName || '个人空间' })
        else setSelection(null)
      }
      await loadTree({ silent: true })
    }, '已移除引用')
  }

  const handleUploadFiles = async (fileList: File[], targetFolderId: number) => {
    if (fileList.length === 0) return
    const failed: string[] = []
    setUploading({ total: fileList.length, done: 0, current: fileList[0]?.name ?? '', failed: [] })
    for (let index = 0; index < fileList.length; index += 1) {
      const file = fileList[index]
      if (!file) continue
      if (alive.current) setUploading({ total: fileList.length, done: index, current: file.name, failed: [...failed] })
      try {
        await uploadFile({ file, folderId: targetFolderId })
      } catch (error) {
        failed.push(`${file.name}：${errorText(error)}`)
      }
    }
    if (!alive.current) return
    setUploading(null)
    if (failed.length > 0) {
      showToast(`上传完成 ${fileList.length - failed.length}/${fileList.length}，失败：${failed[0]}`)
    } else {
      showToast(`已上传 ${fileList.length} 个文件`)
    }
    await loadFiles(page, true)
  }

  const onFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(event.target.files ?? [])
    event.target.value = ''
    const target = currentPersonalFolderId
    if (target === null) {
      showToast('请先选择个人知识库目录')
      return
    }
    void handleUploadFiles(list, target)
  }

  const onFolderInputChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(event.target.files ?? [])
    event.target.value = ''
    const rootFolderId = currentPersonalFolderId
    if (rootFolderId === null) {
      showToast('请先选择个人知识库目录')
      return
    }
    if (list.length === 0) return
    const dirPaths: string[] = []
    const entries: { file: File; dirPath: string }[] = []
    for (const file of list) {
      const relative = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
      const parts = relative.split('/').filter(Boolean)
      const dirPath = parts.length > 1 ? parts.slice(0, -1).join('/') : ''
      entries.push({ file, dirPath })
      if (dirPath && !dirPaths.includes(dirPath)) dirPaths.push(dirPath)
    }
    setUploading({ total: list.length, done: 0, current: '准备目录…', failed: [] })
    try {
      const mapping = dirPaths.length > 0 ? await ensureFolderPaths(dirPaths, rootFolderId) : { map: {} }
      const failed: string[] = []
      for (let index = 0; index < entries.length; index += 1) {
        const entry = entries[index]
        if (!entry) continue
        const targetFolder = entry.dirPath ? mapping.map[entry.dirPath] ?? rootFolderId : rootFolderId
        if (alive.current) setUploading({ total: entries.length, done: index, current: entry.file.name, failed: [...failed] })
        try {
          await uploadFile({ file: entry.file, folderId: targetFolder })
        } catch (error) {
          failed.push(`${entry.file.name}：${errorText(error)}`)
        }
      }
      if (!alive.current) return
      setUploading(null)
      showToast(failed.length > 0 ? `文件夹上传完成，失败 ${failed.length} 个` : `已上传 ${entries.length} 个文件`)
      await loadTree({ silent: true })
      await loadFiles(1, true)
    } catch (error) {
      if (!alive.current) return
      setUploading(null)
      showToast(errorText(error))
    }
  }

  const visibleTotalPages = Math.max(1, Math.ceil(total / pageSize))

  const renderTreeNodes = (source: TreeSource, nodes: KnowledgeFolder[], depth: number): ReactNode => nodes.map((node) => {
    const key = treeKey(source, node.folderId)
    const open = Boolean(expanded[key])
    const loadingKids = open && children[key] === undefined
    const active = selection?.kind === source && selection.folderId === node.folderId
    return (
      <div key={key}>
        <div
          className={`lb-kb-tree-node${active ? ' is-active' : ''}`}
          style={{ paddingLeft: depth * 12 }}
        >
          <button
            type="button"
            className="lb-kb-tree-toggle"
            aria-label={open ? '收起目录' : '展开目录'}
            onClick={(event) => {
              event.stopPropagation()
              void toggleFolder(source, node)
            }}
          >
            {node.hasChildren
              ? (open ? <IconChevronDownOutlineRegular size={12} /> : <IconChevronRightOutlineRegular size={12} />)
              : <span />}
          </button>
          <button
            type="button"
            className="lb-kb-tree-label"
            onClick={() => selectFolder(source, node)}
            onDoubleClick={() => { void toggleFolder(source, node) }}
          >
            {open ? <IconFolderOpenOutlineRegular size={14} /> : <IconFolderCloseRegular size={14} />}
            <span className="lb-kb-tree-name" title={node.folderName}>{node.folderName || '未命名目录'}</span>
          </button>
        </div>
        {open && loadingKids && <div className="lb-kb-muted" style={{ paddingLeft: (depth + 1) * 12 + 20, fontSize: 11 }}>加载中…</div>}
        {open && children[key] ? renderTreeNodes(source, children[key] ?? [], depth + 1) : null}
      </div>
    )
  })

  const renderFiles = () => {
    if (!selection) {
      return <div className="lb-cap-empty">请选择左侧目录</div>
    }
    if (filesLoading && files.length === 0) return <div className="lb-cap-empty">正在加载…</div>
    if (filesError) {
      return (
        <div className="lb-cap-error" role="alert" style={{ margin: 14 }}>
          <span>{filesError}</span>
          <Button variant="outline" size="sm" onClick={() => { void loadFiles(page) }}>重试</Button>
        </div>
      )
    }
    if (files.length === 0) {
      return (
        <div className="lb-cap-empty">
          {searchTerm.trim() ? '没有匹配的文件' : personalWritable ? '目录为空，可以上传文件或新建文档' : '目录为空'}
        </div>
      )
    }
    return (
      <>
        <div className="lb-kb-file-list">
          {files.map((file) => {
            const status = fileStatusLabel(file)
            const writable = personalWritable && selection.kind === 'personal'
            return (
              <div className="lb-kb-file-row" key={`${file.fileId}-${file.folderId ?? 0}`}>
                <button type="button" className="lb-kb-file-main" onClick={() => handleOpenDetail(file)}>
                  <span className="lb-kb-file-icon" aria-hidden="true">
                    <IconDeliverDocRegular size={15} />
                  </span>
                  <span className="lb-kb-file-text">
                    <span className="lb-kb-file-name" title={file.fileName}>{file.fileName || '未命名文件'}</span>
                    <span className="lb-kb-file-meta">
                      <Tag tone={status.tone}>{status.label}</Tag>
                      <span>{file.fileCategory === '2' ? '文档' : formatBytes(file.fileSize)}</span>
                      <span>{formatTime(file.createTime)}</span>
                      {file.createByName ? <span>{file.createByName}</span> : null}
                    </span>
                  </span>
                </button>
                <div className="lb-kb-file-actions">
                  {file.fileCategory === '2' && selection.kind !== 'share' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<IconEditOutlineRegular size={13} />}
                      onClick={() => { void openDocEditor(file) }}
                      aria-label={`打开文档 ${file.fileName}`}
                    />
                  )}
                  {writable && (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<IconShareOutlineRegular size={13} />}
                      onClick={() => openDialog({ kind: 'share-create', targetType: '2', targetId: file.fileId, name: file.fileName })}
                      aria-label={`分享 ${file.fileName}`}
                    />
                  )}
                  {writable && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="lb-cap-danger"
                      icon={<IconTrashOutlineRegular size={13} />}
                      onClick={() => openDialog({ kind: 'delete-file', file })}
                      aria-label={`删除 ${file.fileName}`}
                    />
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <div className="lb-kb-pager">
          <span>{searchTerm.trim() ? `搜索到 ${total} 个文件` : `共 ${total} 个文件`}</span>
          <div className="lb-kb-pager-actions">
            <Button variant="ghost" size="sm" disabled={page <= 1 || filesLoading} onClick={() => { void loadFiles(page - 1) }}>上一页</Button>
            <span>{page} / {visibleTotalPages}</span>
            <Button variant="ghost" size="sm" disabled={page >= visibleTotalPages || filesLoading} onClick={() => { void loadFiles(page + 1) }}>下一页</Button>
          </div>
        </div>
      </>
    )
  }

  const dialogModal = dialog === null ? null : (() => {
    if (dialog.kind === 'create-folder') {
      return (
        <Modal open onClose={closeDialog} title="新建目录" closeLabel="关闭" className="lb-cap-modal"
          footer={(
            <div className="lb-cap-modal-footer">
              <Button variant="ghost" size="md" disabled={dialogBusy} onClick={closeDialog}>取消</Button>
              <Button variant="primary" size="md" disabled={dialogBusy} onClick={handleCreateFolder}>{dialogBusy ? '创建中…' : '创建'}</Button>
            </div>
          )}
        >
          <div className="lb-cap-form">
            <div className="lb-cap-field">
              <span>所在目录</span>
              <div className="lb-kb-muted">{dialog.parentName}</div>
            </div>
            <div className="lb-cap-field">
              <label htmlFor="lb-kb-folder-name">目录名称</label>
              <Input id="lb-kb-folder-name" className="lb-cap-input" value={dialogInput} disabled={dialogBusy}
                placeholder="输入目录名称" onChange={(event) => setDialogInput(event.target.value)} />
            </div>
            {dialogError && <div className="lb-cap-form-error" role="alert">{dialogError}</div>}
          </div>
        </Modal>
      )
    }
    if (dialog.kind === 'rename-folder' || dialog.kind === 'rename-file') {
      const title = dialog.kind === 'rename-folder' ? '重命名目录' : '重命名文件'
      const onSubmit = dialog.kind === 'rename-folder' ? handleRenameFolder : handleRenameFile
      return (
        <Modal open onClose={closeDialog} title={title} closeLabel="关闭" className="lb-cap-modal"
          footer={(
            <div className="lb-cap-modal-footer">
              <Button variant="ghost" size="md" disabled={dialogBusy} onClick={closeDialog}>取消</Button>
              <Button variant="primary" size="md" disabled={dialogBusy} onClick={onSubmit}>{dialogBusy ? '保存中…' : '保存'}</Button>
            </div>
          )}
        >
          <div className="lb-cap-form">
            <div className="lb-cap-field">
              <label htmlFor="lb-kb-rename">新名称</label>
              <Input id="lb-kb-rename" className="lb-cap-input" value={dialogInput} disabled={dialogBusy}
                onChange={(event) => setDialogInput(event.target.value)} />
            </div>
            {dialogError && <div className="lb-cap-form-error" role="alert">{dialogError}</div>}
          </div>
        </Modal>
      )
    }
    if (dialog.kind === 'move') {
      const title = dialog.mode === 'copy' ? '复制到' : '移动到'
      return (
        <Modal open onClose={closeDialog} title={`${title}：${dialog.name}`} closeLabel="关闭" className="lb-cap-modal"
          footer={(
            <div className="lb-cap-modal-footer">
              <Button variant="ghost" size="md" disabled={dialogBusy} onClick={closeDialog}>取消</Button>
              <Button variant="primary" size="md" disabled={dialogBusy || pickerTarget === null} onClick={handleMoveOrCopy}>
                {dialogBusy ? '处理中…' : '确定'}
              </Button>
            </div>
          )}
        >
          <div className="lb-cap-form">
            <div className="lb-kb-picker">
              <span className="lb-kb-muted">目标目录</span>
              <FolderPicker
                value={pickerTarget}
                onChange={setPickerTarget}
                excludeId={dialog.target === 'folder' && dialog.mode === 'move' ? dialog.id : undefined}
              />
            </div>
            {dialogError && <div className="lb-cap-form-error" role="alert">{dialogError}</div>}
          </div>
        </Modal>
      )
    }
    if (dialog.kind === 'delete-folder') {
      return (
        <Modal open onClose={closeDialog} title="删除目录" closeLabel="关闭" className="lb-cap-modal"
          footer={(
            <div className="lb-cap-modal-footer">
              <Button variant="ghost" size="md" disabled={dialogBusy} onClick={closeDialog}>取消</Button>
              <Button variant="primary" size="md" className="lb-cap-danger" disabled={dialogBusy} onClick={handleDeleteFolder}>
                {dialogBusy ? '删除中…' : '删除目录'}
              </Button>
            </div>
          )}
        >
          <div className="lb-cap-form">
            <p style={{ margin: 0 }}>将删除目录「{dialog.folder.folderName}」，目录内文件会一起移入回收站，平台保留半年内管理员可恢复。</p>
            {dialogError && <div className="lb-cap-form-error" role="alert">{dialogError}</div>}
          </div>
        </Modal>
      )
    }
    if (dialog.kind === 'delete-file') {
      return (
        <Modal open onClose={closeDialog} title="删除文件" closeLabel="关闭" className="lb-cap-modal"
          footer={(
            <div className="lb-cap-modal-footer">
              <Button variant="ghost" size="md" disabled={dialogBusy} onClick={closeDialog}>取消</Button>
              <Button variant="primary" size="md" className="lb-cap-danger" disabled={dialogBusy} onClick={handleDeleteFile}>
                {dialogBusy ? '删除中…' : '删除文件'}
              </Button>
            </div>
          )}
        >
          <div className="lb-cap-form">
            <p style={{ margin: 0 }}>将删除「{dialog.file.fileName}」，文件会移入回收站，平台保留半年内管理员可恢复。</p>
            {dialogError && <div className="lb-cap-form-error" role="alert">{dialogError}</div>}
          </div>
        </Modal>
      )
    }
    if (dialog.kind === 'create-doc') {
      return (
        <Modal open onClose={closeDialog} title="新建文档" closeLabel="关闭" className="lb-cap-modal is-wide"
          footer={(
            <div className="lb-cap-modal-footer">
              <Button variant="ghost" size="md" disabled={dialogBusy} onClick={closeDialog}>取消</Button>
              <Button variant="primary" size="md" disabled={dialogBusy} onClick={handleCreateDoc}>{dialogBusy ? '创建中…' : '创建'}</Button>
            </div>
          )}
        >
          <div className="lb-cap-form">
            <div className="lb-cap-field">
              <label htmlFor="lb-kb-doc-name">文档名称</label>
              <Input id="lb-kb-doc-name" className="lb-cap-input" value={dialogInput} disabled={dialogBusy}
                placeholder="例如 项目说明.md" onChange={(event) => setDialogInput(event.target.value)} />
            </div>
            <div className="lb-cap-field">
              <label htmlFor="lb-kb-doc-content">文档内容</label>
              <textarea id="lb-kb-doc-content" className="lb-cap-textarea lb-kb-doc-editor" value={dialogInput2}
                disabled={dialogBusy} placeholder="支持 Markdown 格式" onChange={(event) => setDialogInput2(event.target.value)} />
            </div>
            {dialogError && <div className="lb-cap-form-error" role="alert">{dialogError}</div>}
          </div>
        </Modal>
      )
    }
    if (dialog.kind === 'doc') {
      const readonly = !personalWritable || selection?.kind !== 'personal'
      return (
        <Modal open onClose={closeDialog} title={readonly ? '查看文档' : '编辑文档'} closeLabel="关闭" className="lb-cap-modal is-wide"
          footer={(
            <div className="lb-cap-modal-footer">
              <Button variant="ghost" size="md" disabled={docSaving} onClick={closeDialog}>关闭</Button>
              {!readonly && (
                <Button variant="primary" size="md" disabled={docSaving || docLoading} onClick={() => { void handleSaveDoc() }}>
                  {docSaving ? '保存中…' : '保存'}
                </Button>
              )}
            </div>
          )}
        >
          <div className="lb-cap-form">
            <div className="lb-cap-field">
              <label htmlFor="lb-kb-doc-edit-name">文档名称</label>
              <Input id="lb-kb-doc-edit-name" className="lb-cap-input" value={docName} disabled={readonly || docSaving}
                onChange={(event) => setDocName(event.target.value)} />
            </div>
            <div className="lb-cap-field">
              <label htmlFor="lb-kb-doc-edit-content">内容</label>
              {docLoading
                ? <div className="lb-kb-muted">正在加载文档…</div>
                : (
                  <textarea id="lb-kb-doc-edit-content" className="lb-cap-textarea lb-kb-doc-editor" value={docContent}
                    readOnly={readonly} disabled={docSaving} onChange={(event) => setDocContent(event.target.value)} />
                )}
            </div>
            {docError && <div className="lb-cap-form-error" role="alert">{docError}</div>}
          </div>
        </Modal>
      )
    }
    if (dialog.kind === 'perms') {
      return (
        <Modal open onClose={closeDialog} title={`目录权限：${dialog.folderName}`} closeLabel="关闭" className="lb-cap-modal is-wide"
          footer={(
            <div className="lb-cap-modal-footer">
              <Button variant="ghost" size="md" disabled={dialogBusy} onClick={closeDialog}>关闭</Button>
            </div>
          )}
        >
          <div className="lb-cap-form">
            <div className="lb-kb-row-actions" style={{ justifyContent: 'flex-start' }}>
              <Input className="lb-cap-input" style={{ maxWidth: 180 }} value={permKeyword} placeholder="按姓名/工号筛选"
                onChange={(event) => setPermKeyword(event.target.value)} />
              <Button variant="outline" size="sm" disabled={permsLoading}
                onClick={() => { if (dialog.kind === 'perms') void reloadPerms(dialog.folderId, permKeyword) }}>
                查询
              </Button>
            </div>
            {permsError && <div className="lb-cap-form-error" role="alert">{permsError}</div>}
            {permsLoading
              ? <div className="lb-kb-muted">正在加载权限…</div>
              : perms.length === 0
                ? <div className="lb-kb-muted">暂无授权记录</div>
                : (
                  <div className="lb-kb-perm-list">
                    {perms.map((row) => {
                      const name = row.principalUserName || row.principalName || '-'
                      const direct = row.entryId !== null && row.entryId !== undefined
                      return (
                        <div className="lb-kb-perm-row" key={`${row.entryId ?? 'x'}-${name}-${row.permLevel ?? 0}`}>
                          <span className="lb-kb-perm-name" title={name}>{name}{row.principalType === 'GROUP' ? '（组）' : ''}</span>
                          <Tag tone="outline">{PERM_LEVEL_LABELS[Number(row.permLevel)] ?? `级别 ${row.permLevel ?? '-'}`}</Tag>
                          {row.source ? <span className="lb-kb-muted" style={{ fontSize: 11 }}>{row.source}</span> : null}
                          {direct && (
                            <>
                              <select className="lb-kb-select" style={{ width: 76, height: 30 }} value={String(row.permLevel ?? 1)}
                                disabled={dialogBusy}
                                onChange={(event) => { void handleUpdatePerm(row, Number(event.target.value)) }}>
                                {[1, 2, 3, 4, 5].map((level) => <option key={level} value={level}>{PERM_LEVEL_LABELS[level]}</option>)}
                              </select>
                              <Button variant="ghost" size="sm" className="lb-cap-danger" disabled={dialogBusy}
                                onClick={() => { void handleRemovePerm(row) }}>移除</Button>
                            </>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
            <div className="lb-cap-field">
              <span>授权给工号</span>
              <div className="lb-cap-field-inline">
                <Input className="lb-cap-input" style={{ maxWidth: 180 }} value={permPrincipal} disabled={dialogBusy}
                  placeholder="工号" onChange={(event) => setPermPrincipal(event.target.value)} />
                <select className="lb-kb-select" style={{ width: 96 }} value={permLevel} disabled={dialogBusy}
                  onChange={(event) => setPermLevel(event.target.value)}>
                  {[1, 2, 3, 4, 5].map((level) => <option key={level} value={String(level)}>{PERM_LEVEL_LABELS[level]}</option>)}
                </select>
                <Button variant="primary" size="sm" disabled={dialogBusy} onClick={() => { void handleGrantPerm() }}>授权</Button>
              </div>
            </div>
          </div>
        </Modal>
      )
    }
    if (dialog.kind === 'share-create') {
      return (
        <Modal open onClose={closeDialog} title={`分享：${dialog.name}`} closeLabel="关闭" className="lb-cap-modal"
          footer={(
            <div className="lb-cap-modal-footer">
              <Button variant="ghost" size="md" disabled={dialogBusy} onClick={closeDialog}>{createdShare ? '关闭' : '取消'}</Button>
              {!createdShare && (
                <Button variant="primary" size="md" disabled={dialogBusy} onClick={handleCreateShare}>
                  {dialogBusy ? '创建中…' : '创建分享'}
                </Button>
              )}
            </div>
          )}
        >
          <div className="lb-cap-form">
            {createdShare ? (
              <>
                <div className="lb-cap-field">
                  <span>分享码</span>
                  <div className="lb-kb-share-code">{createdShare.shareCode || `ID ${createdShare.shareId}`}</div>
                </div>
                {createdShare.shareCode && (
                  <Button variant="outline" size="sm" icon={<IconCopyOutlineRegular size={13} />}
                    onClick={() => {
                      void navigator.clipboard?.writeText(createdShare.shareCode ?? '').then(() => showToast('已复制分享码'))
                    }}>
                    复制分享码
                  </Button>
                )}
              </>
            ) : (
              <>
                <div className="lb-cap-field">
                  <label htmlFor="lb-kb-share-password">访问密码（可选）</label>
                  <Input id="lb-kb-share-password" className="lb-cap-input" value={sharePassword} disabled={dialogBusy}
                    placeholder="留空表示无密码" onChange={(event) => setSharePassword(event.target.value)} />
                </div>
                <div className="lb-cap-field">
                  <label htmlFor="lb-kb-share-days">有效天数（可选）</label>
                  <Input id="lb-kb-share-days" className="lb-cap-input" value={shareExpireDays} disabled={dialogBusy}
                    placeholder="留空表示永久有效" onChange={(event) => setShareExpireDays(event.target.value)} />
                </div>
                {dialogError && <div className="lb-cap-form-error" role="alert">{dialogError}</div>}
              </>
            )}
          </div>
        </Modal>
      )
    }
    if (dialog.kind === 'shares') {
      return (
        <Modal open onClose={closeDialog} title="我的分享" closeLabel="关闭" className="lb-cap-modal is-wide"
          footer={(
            <div className="lb-cap-modal-footer">
              <Button variant="ghost" size="md" disabled={dialogBusy} onClick={closeDialog}>关闭</Button>
            </div>
          )}
        >
          <div className="lb-cap-form">
            {sharesError && <div className="lb-cap-form-error" role="alert">{sharesError}</div>}
            {sharesLoading
              ? <div className="lb-kb-muted">正在加载…</div>
              : shares.length === 0
                ? <div className="lb-kb-muted">暂无分享记录</div>
                : (
                  <div className="lb-kb-perm-list" style={{ maxHeight: 360 }}>
                    {shares.map((share) => (
                      <div className="lb-kb-perm-row" key={share.shareId} style={{ flexWrap: 'wrap' }}>
                        <span className="lb-kb-perm-name" title={share.targetName ?? ''}>
                          {share.targetName || `#${share.targetId ?? share.shareId}`}
                        </span>
                        {share.hasPassword ? <Tag tone="outline">有密码</Tag> : null}
                        <span className="lb-kb-muted" style={{ fontSize: 11 }}>{share.expireTime ? `到期 ${share.expireTime}` : '永久'}</span>
                        {renderShareRow(share)}
                      </div>
                    ))}
                  </div>
                )}
          </div>
        </Modal>
      )
    }
    if (dialog.kind === 'save-share') {
      return (
        <Modal open onClose={closeDialog} title="保存分享到我的知识库" closeLabel="关闭" className="lb-cap-modal"
          footer={(
            <div className="lb-cap-modal-footer">
              <Button variant="ghost" size="md" disabled={dialogBusy} onClick={closeDialog}>取消</Button>
              <Button variant="primary" size="md" disabled={dialogBusy} onClick={handleSaveShare}>
                {dialogBusy ? '保存中…' : '保存'}
              </Button>
            </div>
          )}
        >
          <div className="lb-cap-form">
            <div className="lb-cap-field">
              <label htmlFor="lb-kb-save-code">分享码</label>
              <Input id="lb-kb-save-code" className="lb-cap-input" value={saveShareCode} disabled={dialogBusy}
                onChange={(event) => setSaveShareCode(event.target.value)} />
            </div>
            <div className="lb-cap-field">
              <label htmlFor="lb-kb-save-password">访问密码（可选）</label>
              <Input id="lb-kb-save-password" className="lb-cap-input" value={saveSharePassword} disabled={dialogBusy}
                onChange={(event) => setSaveSharePassword(event.target.value)} />
            </div>
            <div className="lb-cap-field">
              <span>保存到</span>
              <div className="lb-kb-muted">{currentPersonalFolderName}</div>
            </div>
            {dialogError && <div className="lb-cap-form-error" role="alert">{dialogError}</div>}
          </div>
        </Modal>
      )
    }
    if (dialog.kind === 'delete-ref') {
      return (
        <Modal open onClose={closeDialog} title="移除引用" closeLabel="关闭" className="lb-cap-modal"
          footer={(
            <div className="lb-cap-modal-footer">
              <Button variant="ghost" size="md" disabled={dialogBusy} onClick={closeDialog}>取消</Button>
              <Button variant="primary" size="md" className="lb-cap-danger" disabled={dialogBusy} onClick={handleDeleteShareRef}>
                {dialogBusy ? '移除中…' : '移除'}
              </Button>
            </div>
          )}
        >
          <div className="lb-cap-form">
            <p style={{ margin: 0 }}>将移除引用「{dialog.ref.targetName}」；源分享仍然存在，可以稍后重新保存。</p>
            {dialogError && <div className="lb-cap-form-error" role="alert">{dialogError}</div>}
          </div>
        </Modal>
      )
    }
    return null
  })()

  function renderShareRow(share: MyShare): ReactNode {
    if (shareEditId === share.shareId) {
      return (
        <div className="lb-kb-row-actions" style={{ width: '100%' }}>
          <Input className="lb-cap-input" style={{ maxWidth: 130 }} value={shareEditPassword}
            placeholder="新密码（可选）" onChange={(event) => setShareEditPassword(event.target.value)} />
          <Input className="lb-cap-input" style={{ maxWidth: 190 }} value={shareEditExpire}
            placeholder="到期时间 yyyy-MM-dd HH:mm:ss" onChange={(event) => setShareEditExpire(event.target.value)} />
          <Button variant="primary" size="sm" disabled={dialogBusy} onClick={() => { void handleUpdateShare(share.shareId) }}>保存</Button>
          <Button variant="ghost" size="sm" disabled={dialogBusy} onClick={() => setShareEditId(null)}>取消</Button>
        </div>
      )
    }
    return (
      <>
        <Button variant="ghost" size="sm" icon={<IconEditOutlineRegular size={13} />}
          onClick={() => {
            setShareEditId(share.shareId)
            setShareEditPassword('')
            setShareEditExpire(share.expireTime ?? '')
          }}>
          修改
        </Button>
        <Button variant="ghost" size="sm" className="lb-cap-danger" disabled={dialogBusy}
          onClick={() => {
            setDialogBusy(true)
            setSharesError(null)
            void deleteShares([share.shareId])
              .then(() => { showToast('已取消分享'); return loadShares() })
              .catch((error) => setSharesError(errorText(error)))
              .finally(() => { if (alive.current) setDialogBusy(false) })
          }}>
          取消分享
        </Button>
      </>
    )
  }

  const detailModal = detailFile === null ? null : (
    <Modal open onClose={() => setDetailFile(null)} title={detailFile.fileName} closeLabel="关闭" className="lb-cap-modal is-wide"
      footer={(
        <div className="lb-cap-modal-footer">
          <Button variant="ghost" size="md" onClick={() => setDetailFile(null)}>关闭</Button>
          {detailFile.fileCategory === '2' && personalWritable && selection?.kind === 'personal' && (
            <Button variant="primary" size="md" onClick={() => {
              setDetailFile(null)
              void openDocEditor(detailFile)
            }}>
              编辑文档
            </Button>
          )}
        </div>
      )}
    >
      <div className="lb-cap-form">
        <div className="lb-kb-detail-grid">
          <div className="lb-kb-detail-row"><span>状态</span><span><Tag tone={fileStatusLabel(detailFile).tone}>{fileStatusLabel(detailFile).label}</Tag></span></div>
          <div className="lb-kb-detail-row"><span>大小</span><span>{formatBytes(detailFile.fileSize)}</span></div>
          <div className="lb-kb-detail-row"><span>创建人</span><span>{detailFile.createByName || detailFile.createBy || '-'}</span></div>
          <div className="lb-kb-detail-row"><span>创建时间</span><span>{formatTime(detailFile.createTime)}</span></div>
          <div className="lb-kb-detail-row"><span>切片数</span><span>{detailFile.chunkCount}</span></div>
          {detailFile.parseMsg ? <div className="lb-kb-detail-row"><span>解析信息</span><span>{detailFile.parseMsg}</span></div> : null}
          {detailFile.vectorMsg ? <div className="lb-kb-detail-row"><span>向量信息</span><span>{detailFile.vectorMsg}</span></div> : null}
        </div>
        <div className="lb-kb-row-actions" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
          <Button variant="outline" size="sm" icon={<IconEyeOutlineRegular size={13} />}
            onClick={() => { void handlePreviewFile(detailFile) }}>预览</Button>
          <Button variant="outline" size="sm" icon={<IconDownloadOutlineRegular size={13} />}
            onClick={() => { void handleDownloadFile(detailFile) }}>下载</Button>
          {personalWritable && selection?.kind === 'personal' && (
            <>
              <Button variant="outline" size="sm" icon={<IconEditOutlineRegular size={13} />}
                onClick={() => openDialog({ kind: 'rename-file', file: detailFile })}>重命名</Button>
              <Button variant="outline" size="sm" icon={<IconFolderOpenOutlineRegular size={13} />}
                onClick={() => openDialog({ kind: 'move', target: 'file', id: detailFile.fileId, name: detailFile.fileName, mode: 'move' })}>移动</Button>
              <Button variant="outline" size="sm" icon={<IconCopyOutlineRegular size={13} />}
                onClick={() => openDialog({ kind: 'move', target: 'file', id: detailFile.fileId, name: detailFile.fileName, mode: 'copy' })}>复制到</Button>
              <Button variant="outline" size="sm" icon={<IconShareOutlineRegular size={13} />}
                onClick={() => openDialog({ kind: 'share-create', targetType: '2', targetId: detailFile.fileId, name: detailFile.fileName })}>分享</Button>
              <Button variant="outline" size="sm" disabled={!isProcessing(detailFile)}
                onClick={() => {
                  void reparseFile(detailFile.fileId)
                    .then(() => { showToast('已提交重新解析'); return handleRefreshDetail() })
                    .catch((error) => showToast(errorText(error)))
                }}>重新解析</Button>
              <Button variant="outline" size="sm" className="lb-cap-danger" icon={<IconTrashOutlineRegular size={13} />}
                onClick={() => openDialog({ kind: 'delete-file', file: detailFile })}>删除</Button>
            </>
          )}
        </div>
        {detailFile.fileCategory !== '2' && selection?.kind === 'personal' && (
          <div className="lb-cap-field">
            <div className="lb-kb-row-actions" style={{ justifyContent: 'flex-start' }}>
              <span className="lb-kb-muted">切片预览</span>
              <Button variant="ghost" size="sm" disabled={detailChunksLoading}
                onClick={() => { void loadDetailChunks(1) }}>
                {detailChunksLoading ? '加载中…' : detailChunks.length === 0 ? '加载切片' : '刷新切片'}
              </Button>
            </div>
            {detailError && <div className="lb-cap-form-error" role="alert">{detailError}</div>}
            {detailChunks.length > 0 && (
              <>
                <div className="lb-kb-chunk-list">
                  {detailChunks.map((chunk, index) => (
                    <div className="lb-kb-chunk" key={`${chunk.chunkId ?? index}-${index}`}>
                      <div className="lb-kb-chunk-head">
                        <span>#{chunk.seqNo ?? index + 1}</span>
                        {chunk.pageNo ? <span>第 {chunk.pageNo} 页</span> : null}
                        {chunk.sectionTitle ? <span>{chunk.sectionTitle}</span> : null}
                      </div>
                      {chunk.content}
                    </div>
                  ))}
                </div>
                {detailChunks.length < detailChunkTotal && (
                  <Button variant="outline" size="sm" disabled={detailChunksLoading}
                    onClick={() => { void loadDetailChunks(detailChunkPage + 1) }}>加载更多</Button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </Modal>
  )

  const previewModal = previewText === null ? null : (
    <Modal open onClose={() => setPreviewText(null)} title={previewText.title} closeLabel="关闭" className="lb-cap-modal is-wide"
      footer={<div className="lb-cap-modal-footer"><Button variant="ghost" size="md" onClick={() => setPreviewText(null)}>关闭</Button></div>}
    >
      <div className="lb-kb-files-preview"><pre>{previewText.text}</pre></div>
    </Modal>
  )

  return (
    <div className="lb-kb-root">
      <div className="lb-kb-header">
        <h1>知识库</h1>
        <div className="lb-kb-header-actions">
          <Button variant="ghost" size="sm" icon={<IconRefreshOutlineRegular size={14} />}
            disabled={!session.status.loggedIn}
            onClick={() => { void loadTree(); void loadFiles(page, true) }}>
            刷新
          </Button>
          <Button variant="ghost" size="sm" icon={<IconShareOutlineRegular size={14} />}
            disabled={!session.status.loggedIn}
            onClick={openSharesDialog}>
            我的分享
          </Button>
        </div>
      </div>
      {!session.status.loggedIn ? (
        <div className="lb-kb-login">
          <IconDatabaseOutlineRegular size={28} />
          <span>{session.initializing ? '正在检查登录状态…' : '登录企业账号后使用知识库'}</span>
          {!session.initializing && (
            <Button variant="primary" size="md" disabled={session.busy} onClick={() => { void session.login() }}>
              {session.busy ? '登录中…' : '登录企业账号'}
            </Button>
          )}
        </div>
      ) : (
        <div className="lb-kb-body">
          <aside className="lb-kb-sidebar">
            {treeError && (
              <div className="lb-cap-error" role="alert" style={{ marginBottom: 8 }}>
                <span>{treeError}</span>
                <Button variant="outline" size="sm" onClick={() => { void loadTree() }}>重试</Button>
              </div>
            )}
            <div className="lb-kb-section-title">
              <IconFolderOpenOutlineRegular size={12} />
              <span>个人空间</span>
            </div>
            {personalRoots.length === 0
              ? <div className="lb-kb-muted" style={{ padding: '4px 8px' }}>暂无目录</div>
              : renderTreeNodes('personal', personalRoots, 0)}
            <div className="lb-kb-section-title" style={{ marginTop: 8 }}>
              <IconDatabaseOutlineRegular size={12} />
              <span>企业知识库</span>
              <Tag tone="neutral">只读</Tag>
            </div>
            {enterpriseRoots.length === 0
              ? <div className="lb-kb-muted" style={{ padding: '4px 8px' }}>暂无可读目录</div>
              : renderTreeNodes('enterprise', enterpriseRoots, 0)}
            <div className="lb-kb-section-title" style={{ marginTop: 8 }}>
              <IconLinkOutlineRegular size={12} />
              <span>分享与引用</span>
              <Button variant="ghost" size="sm" style={{ marginLeft: 'auto', height: 22, padding: '0 4px' }}
                onClick={() => openDialog({ kind: 'save-share' })}>保存分享</Button>
            </div>
            {shareRefs.length === 0
              ? <div className="lb-kb-muted" style={{ padding: '4px 8px' }}>暂无保存的引用</div>
              : shareRefs.map((ref) => {
                const status = shareRefStatus(ref)
                const active = selection?.kind === 'share' && selection.refId === ref.refId
                return (
                  <div className={`lb-kb-tree-node${active ? ' is-active' : ''}`} key={ref.refId}>
                    <span style={{ width: 20, flex: 'none' }} />
                    <button type="button" className="lb-kb-tree-label" onClick={() => selectShareRef(ref)}>
                      <IconLinkOutlineRegular size={13} />
                      <span className="lb-kb-tree-name" title={ref.targetName}>{ref.targetName || `分享 ${ref.refId}`}</span>
                      {ref.liveStatus !== '0' ? <span className="lb-kb-tree-status">{status.label}</span> : null}
                    </button>
                    <button type="button" className="lb-kb-tree-remove" aria-label={`移除引用 ${ref.targetName}`}
                      onClick={() => openDialog({ kind: 'delete-ref', ref })}>
                      <IconTrashOutlineRegular size={13} />
                    </button>
                  </div>
                )
              })}
          </aside>
          <section className="lb-kb-main">
            <div className="lb-kb-toolbar">
              <div className="lb-kb-toolbar-title">
                <IconFolderOpenOutlineRegular size={16} />
                <strong title={selection?.folderName}>{selection?.folderName || '未选择目录'}</strong>
                {isEnterpriseSelection && <Tag tone="neutral">只读</Tag>}
                {isShareSelection && <Tag tone="info">分享</Tag>}
              </div>
              <div className="lb-kb-toolbar-actions">
                {selection?.kind === 'personal' && (
                  <>
                    <Input className="lb-cap-input lb-kb-search" value={searchInput} placeholder="搜索文件名"
                      onChange={(event) => setSearchInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          setSearchTerm(searchInput)
                          setPage(1)
                        }
                      }}
                    />
                    <Button variant="outline" size="sm" icon={<IconSearchOutlineRegular size={13} />}
                      onClick={() => { setSearchTerm(searchInput); setPage(1) }}>搜索</Button>
                    {searchTerm.trim() && (
                      <Button variant="ghost" size="sm" onClick={() => { setSearchTerm(''); setSearchInput('') }}>清除</Button>
                    )}
                  </>
                )}
                {personalWritable && selection?.kind === 'personal' && (
                  <>
                    <Button variant="outline" size="sm" icon={<IconPlusOutlineRegular size={13} />}
                      onClick={() => openDialog({ kind: 'create-folder', parentId: selection.folderId, parentName: selection.folderName })}>
                      新建目录
                    </Button>
                    <Button variant="outline" size="sm" icon={<IconDeliverDocRegular size={13} />}
                      onClick={() => openDialog({ kind: 'create-doc', folderId: selection.folderId, folderName: selection.folderName })}>
                      新建文档
                    </Button>
                    <Button variant="primary" size="sm" icon={<IconUploadOutlineRegular size={13} />}
                      disabled={uploading !== null}
                      onClick={() => fileInputRef.current?.click()}>
                      上传文件
                    </Button>
                    <Button variant="outline" size="sm" icon={<IconUploadOutlineRegular size={13} />}
                      disabled={uploading !== null}
                      onClick={() => folderInputRef.current?.click()}>
                      上传文件夹
                    </Button>
                  </>
                )}
                {personalWritable && selection?.kind === 'personal' && (
                  <>
                    <Button variant="ghost" size="sm" icon={<IconEditOutlineRegular size={13} />}
                      onClick={() => {
                        const node: KnowledgeFolder = {
                          folderId: selection.folderId,
                          parentId: 0,
                          folderName: selection.folderName,
                          hasChildren: false,
                          source: 'personal',
                        }
                        openDialog({ kind: 'rename-folder', folder: node })
                      }}>重命名</Button>
                    <Button variant="ghost" size="sm" icon={<IconFolderOpenOutlineRegular size={13} />}
                      onClick={() => openDialog({ kind: 'move', target: 'folder', id: selection.folderId, name: selection.folderName, mode: 'move' })}>移动</Button>
                    <Button variant="ghost" size="sm" icon={<IconCopyOutlineRegular size={13} />}
                      onClick={() => openDialog({ kind: 'move', target: 'folder', id: selection.folderId, name: selection.folderName, mode: 'copy' })}>复制到</Button>
                    <Button variant="ghost" size="sm" icon={<IconShareOutlineRegular size={13} />}
                      onClick={() => openDialog({ kind: 'share-create', targetType: '1', targetId: selection.folderId, name: selection.folderName })}>分享</Button>
                    <Button variant="ghost" size="sm" icon={<IconShieldOutlineRegular size={13} />}
                      onClick={() => { void openPerms(selection.folderId, selection.folderName) }}>权限</Button>
                    <Button variant="ghost" size="sm" className="lb-cap-danger" icon={<IconTrashOutlineRegular size={13} />}
                      onClick={() => {
                        const node: KnowledgeFolder = {
                          folderId: selection.folderId,
                          parentId: 0,
                          folderName: selection.folderName,
                          hasChildren: false,
                          source: 'personal',
                        }
                        openDialog({ kind: 'delete-folder', folder: node })
                        setFolderStats(null)
                      }}>删除目录</Button>
                  </>
                )}
              </div>
            </div>
            {uploading && (
              <div className="lb-kb-upload-status">
                正在上传 {Math.min(uploading.done + 1, uploading.total)}/{uploading.total}：{uploading.current}
              </div>
            )}
            {renderFiles()}
          </section>
        </div>
      )}
      <input ref={fileInputRef} type="file" multiple style={{ display: 'none' }} onChange={onFileInputChange} />
      <input ref={folderInputRef} type="file" multiple style={{ display: 'none' }} onChange={(event) => { void onFolderInputChange(event) }} />
      {dialogModal}
      {detailModal}
      {previewModal}
      {toast !== null && <div className="lb-cap-toast" role="status">{toast}</div>}
    </div>
  )
}
