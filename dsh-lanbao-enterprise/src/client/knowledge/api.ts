/** 知识库面板客户端 API。 */

const BASE = '/lanbao-enterprise/knowledge'

export class KnowledgeApiError extends Error {
  status: number
  code?: string

  constructor(message: string, status = 400, code?: string) {
    super(message)
    this.name = 'KnowledgeApiError'
    this.status = status
    this.code = code
  }
}

export type KnowledgeSource = 'personal' | 'enterprise' | 'share'

export interface KnowledgeFolder {
  folderId: number
  parentId: number
  folderName: string
  hasChildren: boolean
  kbType?: string
  ownerName?: string
  effectivePermLevel?: number
  permBadge?: string
  createTime?: string
  updateTime?: string
  source: 'personal' | 'enterprise'
}

export interface KnowledgeFile {
  fileId: number
  folderId: number | null
  fileName: string
  fileSuffix: string
  fileCategory: string
  fileSize: number
  shared: string
  versionNo?: number | null
  parseStatus: string
  vectorStatus: string
  chunkCount: number
  parseMsg?: string | null
  vectorMsg?: string | null
  createBy?: string | null
  createByName?: string | null
  createTime?: string | null
  updateTime?: string | null
  effectivePermLevel?: number | null
  imageCount?: number | null
  imageStatus?: string
}

export interface ShareRef {
  refId: number
  shareId: number | null
  shareCode?: string | null
  targetName: string
  targetId: number | null
  targetFolderId: number | null
  liveStatus: string
  invalidReason?: string | null
  fileCount: number | null
  createTime?: string | null
  updateTime?: string | null
}

export interface MyShare {
  shareId: number
  shareCode?: string | null
  targetType: string
  targetId: number | null
  targetName?: string | null
  hasPassword: boolean
  expireTime?: string | null
  status: string
  createTime?: string | null
  fileCount?: number | null
}

export interface FolderPermRow {
  entryId?: number | null
  principalType?: string | null
  principalUserName?: string | null
  principalName?: string | null
  permLevel?: number | null
  source?: string | null
  sourceFolderId?: number | null
  status?: string | null
}

export interface ChunkItem {
  chunkId?: string | null
  seqNo?: number | null
  content: string
  pageNo?: number | null
  sectionTitle?: string | null
}

export interface KnowledgeSearchRecord {
  content: string
  score: number
  title: string
  metadata: Record<string, unknown>
}

export interface FolderStats {
  childFolderCount: number
  fileCount: number
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${BASE}${path}`, { cache: 'no-store', ...init })
  } catch {
    throw new KnowledgeApiError('无法连接本地插件服务')
  }
  const body = await response.json().catch(() => ({})) as Record<string, unknown>
  if (!response.ok || body.ok === false) {
    const message = typeof body.error === 'string' && body.error ? body.error : `请求失败（HTTP ${response.status}）`
    const code = typeof body.code === 'string' ? body.code : undefined
    throw new KnowledgeApiError(message, response.status, code)
  }
  return body as T
}

function post<T>(path: string, payload: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

function put<T>(path: string, payload: unknown): Promise<T> {
  return request<T>(path, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

function del<T>(path: string): Promise<T> {
  return request<T>(path, { method: 'DELETE' })
}

export async function fetchFolderTree(source: 'personal' | 'enterprise', parentId = 0): Promise<KnowledgeFolder[]> {
  const query = new URLSearchParams({ source, parentId: String(parentId) }).toString()
  return (await request<{ nodes: KnowledgeFolder[] }>(`/folders/tree?${query}`)).nodes
}

export async function fetchFolderStats(folderId: number): Promise<FolderStats> {
  return (await request<{ stats: FolderStats }>(`/folders/${folderId}/stats`)).stats
}

export async function createFolder(folderName: string, parentId: number): Promise<void> {
  await post('/folders', { folderName, parentId })
}

export async function updateFolder(input: { folderId: number; folderName?: string; parentId?: number }): Promise<void> {
  await put('/folders', input)
}

export async function deleteFolders(ids: number[]): Promise<void> {
  await del(`/folders/${ids.join(',')}?confirm=true`)
}

export async function ensureFolderPaths(paths: string[], folderId = 0): Promise<{ map: Record<string, number>; rootFolderId?: number }> {
  const body = await post<{ result: Record<string, unknown> }>('/folders/ensure-paths', { folderId, paths })
  const result = body.result ?? {}
  const rawMap = result.map
  const map: Record<string, number> = {}
  if (rawMap && typeof rawMap === 'object') {
    for (const [key, value] of Object.entries(rawMap as Record<string, unknown>)) {
      const parsed = Number(value)
      if (Number.isFinite(parsed)) map[key] = parsed
    }
  }
  return { map, rootFolderId: typeof result.rootFolderId === 'number' ? result.rootFolderId : undefined }
}

export async function copyFolder(folderId: number, targetFolderId?: number): Promise<void> {
  await post(`/folders/${folderId}/copy`, targetFolderId === undefined ? {} : { targetFolderId })
}

export async function fetchFiles(input: {
  source: KnowledgeSource
  folderId?: number
  refId?: number
  pageNum?: number
  pageSize?: number
  fileName?: string
}): Promise<{ items: KnowledgeFile[]; total: number }> {
  const query = new URLSearchParams({ source: input.source })
  if (input.folderId !== undefined) query.set('folderId', String(input.folderId))
  if (input.refId !== undefined) query.set('refId', String(input.refId))
  if (input.pageNum !== undefined) query.set('pageNum', String(input.pageNum))
  if (input.pageSize !== undefined) query.set('pageSize', String(input.pageSize))
  if (input.fileName) query.set('fileName', input.fileName)
  const data = await request<{ items: KnowledgeFile[]; total: number }>(`/files?${query.toString()}`)
  return { items: data.items, total: data.total }
}

export async function searchFiles(input: {
  fileName: string
  folderId?: number
  pageNum?: number
  pageSize?: number
}): Promise<{ items: KnowledgeFile[]; total: number }> {
  const query = new URLSearchParams({ fileName: input.fileName })
  if (input.folderId !== undefined) query.set('folderId', String(input.folderId))
  if (input.pageNum !== undefined) query.set('pageNum', String(input.pageNum))
  if (input.pageSize !== undefined) query.set('pageSize', String(input.pageSize))
  const data = await request<{ items: KnowledgeFile[]; total: number }>(`/files/search?${query.toString()}`)
  return { items: data.items, total: data.total }
}

export async function uploadFile(input: {
  file: File
  folderId: number
  shared?: boolean
  onConflict?: 'skip' | 'coexist'
}): Promise<KnowledgeFile> {
  const query = new URLSearchParams({
    folderId: String(input.folderId),
    shared: input.shared === false ? '0' : '1',
  })
  if (input.onConflict) query.set('onConflict', input.onConflict)
  let response: Response
  try {
    response = await fetch(`${BASE}/files/upload?${query.toString()}`, {
      method: 'POST',
      headers: {
        'content-type': input.file.type || 'application/octet-stream',
        'x-file-name': encodeURIComponent(input.file.name),
      },
      body: input.file,
    })
  } catch {
    throw new KnowledgeApiError('无法连接本地插件服务')
  }
  const body = await response.json().catch(() => ({})) as Record<string, unknown>
  if (!response.ok || body.ok === false) {
    const message = typeof body.error === 'string' && body.error ? body.error : `上传失败（HTTP ${response.status}）`
    const code = typeof body.code === 'string' ? body.code : undefined
    throw new KnowledgeApiError(message, response.status, code)
  }
  return body.file as KnowledgeFile
}

export async function fetchFileStatus(fileId: number, source: 'personal' | 'enterprise' = 'personal'): Promise<KnowledgeFile> {
  return (await request<{ file: KnowledgeFile }>(`/files/${fileId}/status?source=${source}`)).file
}

export async function updateFile(input: { fileId: number; fileName?: string; folderId?: number }): Promise<void> {
  await put('/files', input)
}

export async function deleteFiles(ids: number[]): Promise<void> {
  await del(`/files/${ids.join(',')}`)
}

export async function reparseFile(fileId: number): Promise<void> {
  await post(`/files/${fileId}/parse`, {})
}

export async function copyFile(fileId: number, targetFolderId?: number): Promise<void> {
  await post(`/files/${fileId}/copy`, targetFolderId === undefined ? {} : { targetFolderId })
}

export async function fetchChunks(fileId: number, pageNum = 1, pageSize = 20): Promise<{ items: ChunkItem[]; total: number }> {
  const query = new URLSearchParams({ source: 'personal', pageNum: String(pageNum), pageSize: String(pageSize) })
  const data = await request<{ items: ChunkItem[]; total: number }>(`/files/${fileId}/chunks?${query.toString()}`)
  return { items: data.items, total: data.total }
}

export async function fetchFileBlob(input: {
  fileId: number
  source: KnowledgeSource
  refId?: number
  download?: boolean
  fileName?: string
}): Promise<{ blob: Blob; contentType: string; fileName: string }> {
  const query = new URLSearchParams({ source: input.source, download: input.download ? '1' : '0' })
  if (input.refId !== undefined) query.set('refId', String(input.refId))
  if (input.fileName) query.set('fileName', input.fileName)
  let response: Response
  try {
    response = await fetch(`${BASE}/files/${input.fileId}/content?${query.toString()}`, { cache: 'no-store' })
  } catch {
    throw new KnowledgeApiError('无法连接本地插件服务')
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as Record<string, unknown>
    const message = typeof body.error === 'string' && body.error ? body.error : `读取文件失败（HTTP ${response.status}）`
    throw new KnowledgeApiError(message, response.status)
  }
  const disposition = response.headers.get('content-disposition') ?? ''
  const matched = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
  let fileName = input.fileName ?? `file-${input.fileId}`
  if (matched) {
    try { fileName = decodeURIComponent(matched[1] ?? fileName) } catch { /* 使用默认文件名 */ }
  }
  return {
    blob: await response.blob(),
    contentType: response.headers.get('content-type') ?? 'application/octet-stream',
    fileName,
  }
}

export async function createDoc(input: { folderId: number; fileName: string; content: string; shared?: boolean }): Promise<void> {
  await post('/docs', {
    folderId: input.folderId,
    fileName: input.fileName,
    content: input.content,
    shared: input.shared === false ? '0' : '1',
  })
}

export async function updateDoc(fileId: number, input: { fileName?: string; content?: string }): Promise<void> {
  await put(`/docs/${fileId}`, input)
}

export async function fetchDocContent(fileId: number, source: 'personal' | 'enterprise' = 'personal'): Promise<{
  fileId: number
  fileName?: string
  content: string
  versionNo?: number | null
}> {
  return (await request<{ doc: { fileId: number; fileName?: string; content: string; versionNo?: number | null } }>(
    `/docs/${fileId}/content?source=${source}`,
  )).doc
}

export async function fetchShares(pageNum = 1, pageSize = 50): Promise<{ items: MyShare[]; total: number }> {
  const query = new URLSearchParams({ pageNum: String(pageNum), pageSize: String(pageSize) })
  const data = await request<{ items: MyShare[]; total: number }>(`/shares?${query.toString()}`)
  return { items: data.items, total: data.total }
}

export async function createShare(input: {
  targetId: number
  targetType?: '1' | '2'
  password?: string
  expireTime?: string
}): Promise<{ shareId: number; shareCode?: string }> {
  return (await post<{ share: { shareId: number; shareCode?: string } }>('/shares', input)).share
}

export async function updateShare(shareId: number, input: { password?: string; expireTime?: string }): Promise<void> {
  await put(`/shares/${shareId}`, input)
}

export async function deleteShares(ids: number[]): Promise<void> {
  await del(`/shares/${ids.join(',')}`)
}

export async function saveShare(input: { shareCode: string; password?: string; targetFolderId: number }): Promise<void> {
  await post('/shares/save', input)
}

export async function fetchShareRefs(folderId?: number): Promise<ShareRef[]> {
  const query = folderId !== undefined ? `?folderId=${folderId}` : ''
  return (await request<{ items: ShareRef[] }>(`/shares/refs${query}`)).items
}

export async function deleteShareRefs(ids: number[]): Promise<void> {
  await del(`/shares/refs/${ids.join(',')}`)
}

export async function fetchFolderPerms(folderId: number, keyword = ''): Promise<FolderPermRow[]> {
  const query = keyword ? `?keyword=${encodeURIComponent(keyword)}` : ''
  return (await request<{ items: FolderPermRow[] }>(`/folders/${folderId}/perms${query}`)).items
}

export async function grantFolderPerm(
  folderId: number,
  input: { principalName: string; permLevel: number; principalType?: 'USER' | 'GROUP' },
): Promise<void> {
  await post(`/folders/${folderId}/perms`, {
    principalType: input.principalType ?? 'USER',
    principalName: input.principalName,
    permLevel: input.permLevel,
  })
}

export async function updateFolderPerm(folderId: number, input: { principalName: string; permLevel: number }): Promise<void> {
  await put(`/folders/${folderId}/perms`, input)
}

export async function removeFolderPerm(folderId: number, principalName: string): Promise<void> {
  await del(`/folders/${folderId}/perms?principalName=${encodeURIComponent(principalName)}`)
}

export async function searchKnowledge(input: {
  query: string
  scope?: 'all' | 'personal' | 'enterprise'
  folderIds?: number[]
  topK?: number
  scoreThreshold?: number
}): Promise<{ total: number; records: KnowledgeSearchRecord[] }> {
  return post('/search', input)
}
